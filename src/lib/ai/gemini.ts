import "server-only";

import { geminiConfig, hasGemini } from "@/lib/env";

type Turn = { role: "user" | "model"; text: string };

function requestBody(system: string, turns: Turn[]) {
  return {
    systemInstruction: { parts: [{ text: system }] },
    contents: turns.map((turn) => ({ role: turn.role, parts: [{ text: turn.text }] })),
    generationConfig: {
      temperature: 0.65,
      maxOutputTokens: 8192,
      responseMimeType: "application/json",
    },
    safetySettings: [
      { category: "HARM_CATEGORY_HARASSMENT", threshold: "BLOCK_ONLY_HIGH" },
      { category: "HARM_CATEGORY_HATE_SPEECH", threshold: "BLOCK_ONLY_HIGH" },
    ],
  };
}

function apiUrl(action: string) {
  const url = new URL(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(geminiConfig.model)}:${action}`,
  );
  url.searchParams.set("key", geminiConfig.apiKey);
  if (action === "streamGenerateContent") url.searchParams.set("alt", "sse");
  return url.toString();
}

async function post(action: string, system: string, turns: Turn[], signal?: AbortSignal) {
  return fetch(apiUrl(action), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(requestBody(system, turns)),
    signal,
    cache: "no-store",
  });
}

function readError(payload: Record<string, unknown>) {
  const error = payload.error as { message?: string } | undefined;
  if (error?.message) return error.message;
  const feedback = payload.promptFeedback as { blockReason?: string } | undefined;
  if (feedback?.blockReason) return `Gemini blocked the request (${feedback.blockReason}).`;
  return null;
}

/** Streams text deltas from Gemini's SSE endpoint. No WebSockets involved. */
export async function* streamGeminiText(system: string, turns: Turn[], signal?: AbortSignal): AsyncGenerator<string> {
  if (!hasGemini) throw new Error("GEMINI_API_KEY is not configured");
  const response = await post("streamGenerateContent", system, turns, signal);
  if (!response.ok || !response.body) {
    throw new Error(`Gemini request failed (${response.status} ${response.statusText})`);
  }

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    let newline = buffer.indexOf("\n");
    while (newline !== -1) {
      const line = buffer.slice(0, newline).trim();
      buffer = buffer.slice(newline + 1);
      newline = buffer.indexOf("\n");

      if (!line.startsWith("data:")) continue;
      const payloadText = line.slice(5).trim();
      if (!payloadText || payloadText === "[DONE]") continue;

      let payload: Record<string, unknown>;
      try {
        payload = JSON.parse(payloadText) as Record<string, unknown>;
      } catch {
        continue;
      }

      const error = readError(payload);
      if (error) throw new Error(error);

      const candidates = payload.candidates as Array<{ content?: { parts?: Array<{ text?: string }> } }> | undefined;
      for (const part of candidates?.[0]?.content?.parts ?? []) {
        if (typeof part.text === "string" && part.text) yield part.text;
      }
    }
  }
}

export async function generateGeminiText(system: string, turns: Turn[], signal?: AbortSignal) {
  let text = "";
  for await (const delta of streamGeminiText(system, turns, signal)) text += delta;
  return text;
}
