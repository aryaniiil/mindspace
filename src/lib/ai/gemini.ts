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

function candidateModels() {
  const fallback = process.env.GEMINI_FALLBACK_MODEL?.trim() || "gemini-3.5-flash-lite";
  return fallback && fallback !== geminiConfig.model ? [geminiConfig.model, fallback] : [geminiConfig.model];
}

function apiUrlFor(model: string, action: string) {
  const url = new URL(
    `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:${action}`,
  );
  url.searchParams.set("key", geminiConfig.apiKey);
  if (action === "streamGenerateContent") url.searchParams.set("alt", "sse");
  return url.toString();
}

const RETRYABLE_STATUS = new Set([408, 429, 500, 502, 503, 504]);

function sleepWithAbort(ms: number, signal?: AbortSignal) {
  return new Promise<void>((resolve, reject) => {
    if (signal?.aborted) return reject(new DOMException("Aborted", "AbortError"));
    const timer = setTimeout(() => {
      signal?.removeEventListener("abort", onAbort);
      resolve();
    }, ms);
    const onAbort = () => {
      clearTimeout(timer);
      reject(new DOMException("Aborted", "AbortError"));
    };
    signal?.addEventListener("abort", onAbort, { once: true });
  });
}

/**
 * POST with exponential-backoff retries for transient failures (429/5xx),
 * then the same across the fallback model. Only throws when every model and
 * retry is exhausted, so callers can report the real failure honestly.
 */
async function postWithRetry(action: string, system: string, turns: Turn[], signal?: AbortSignal) {
  const failures: string[] = [];
  for (const model of candidateModels()) {
    for (let attempt = 0; attempt < 3; attempt += 1) {
      if (signal?.aborted) throw new DOMException("Aborted", "AbortError");
      // Bound each attempt: a hung upstream must never stall the lesson.
      const timeout = AbortSignal.timeout(60_000);
      const combined = signal ? AbortSignal.any([signal, timeout]) : timeout;
      let response: Response;
      try {
        response = await post(apiUrlFor(model, action), system, turns, combined);
      } catch (error) {
        failures.push(`${model}: network error`);
        if (attempt === 2) break;
        await sleepWithAbort(1200 * 2 ** attempt + Math.random() * 500, signal);
        continue;
      }
      if (response.ok) {
        if (model !== geminiConfig.model) console.warn(`[MINDSPACE] Primary model busy — served by fallback ${model}.`);
        return response;
      }
      let detail = "";
      try {
        const payload = (await response.json()) as { error?: { message?: string } };
        detail = payload.error?.message ? ` — ${payload.error.message}` : "";
      } catch {
        // Non-JSON error body; the status line is informative enough.
      }
      failures.push(`${model}: ${response.status} ${response.statusText}${detail}`);
      if (!RETRYABLE_STATUS.has(response.status) || attempt === 2) break;
      await sleepWithAbort(1200 * 2 ** attempt + Math.random() * 500, signal);
    }
  }
  throw new Error(failures[failures.length - 1] ?? "Gemini request failed");
}

async function post(url: string, system: string, turns: Turn[], signal?: AbortSignal) {
  return fetch(url, {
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
  const response = await postWithRetry("streamGenerateContent", system, turns, signal);
  if (!response.body) {
    throw new Error("Gemini request failed (empty response body)");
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
