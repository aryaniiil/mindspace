import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { store } from "@/lib/data";
import { hasGemini } from "@/lib/env";
import { buildChatPrompt, SYSTEM_PROMPT } from "@/lib/ai/prompts";
import { streamGeminiText } from "@/lib/ai/gemini";
import { buildDemoResponse, demoConversationSummary, streamDemoJson } from "@/lib/ai/demo";
import { parseAdaptiveResponse, type AdaptiveResponse } from "@/lib/ai/schemas";
import { createEventStream, eventStreamResponse } from "@/lib/server/sse";
import { extractJson, titleFromPrompt, uid } from "@/lib/utils";
import type { ChatMode, Message } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const BodySchema = z.object({
  conversationId: z.string().max(120).optional(),
  message: z.string().trim().min(1).max(4000),
  mode: z.enum(["explain", "quiz", "code", "diagram"]).default("explain"),
});

function parseModelJson(raw: string): unknown {
  const json = extractJson(raw) ?? raw.trim();
  try {
    return JSON.parse(json);
  } catch {
    const trimmed = json.replace(/,\s*$/, "").trimEnd();
    for (const closing of ["}", "]}", "}]", "}]}"]) {
      try {
        return JSON.parse(trimmed + closing);
      } catch {
        continue;
      }
    }
  }
  throw new Error("The model response was not valid JSON.");
}

function headingOf(response: AdaptiveResponse) {
  const text = response.blocks.find((block) => block.type === "text");
  return text && text.type === "text" && text.heading ? text.heading : response.topic;
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Sign in to continue." }, { status: 401 });

  const body = BodySchema.safeParse(await request.json().catch(() => null));
  if (!body.success) {
    return Response.json({ error: "Invalid request.", details: body.error.issues[0]?.message }, { status: 400 });
  }

  const { message, mode } = body.data;
  const used = await store.countUserPrompts(user.id);
  if (used >= 20) {
    return Response.json({ error: "You've used all 20 prompts in this workspace." }, { status: 429 });
  }

  let conversation = body.data.conversationId
    ? await store.getConversation(user.id, body.data.conversationId)
    : null;
  if (!conversation) {
    conversation = await store.createConversation(user.id, titleFromPrompt(message));
  }

  const [memory, history] = await Promise.all([
    store.listMemory(user.id),
    store.listMessages(user.id, conversation.id),
  ]);

  const userMessage: Message = {
    id: uid(),
    conversationId: conversation.id,
    role: "user",
    content: message,
    blocks: [],
    createdAt: new Date().toISOString(),
  };
  await store.addMessage(user.id, userMessage);

  const prompt = buildChatPrompt({
    prompt: message,
    mode: mode as ChatMode,
    memory,
    summary: conversation.summary,
    recent: history,
  });

  const stream = createEventStream(async (send, signal) => {
    send({
      type: "meta",
      conversationId: conversation!.id,
      title: conversation!.title,
      userMessage,
    });
    send({ type: "status", text: "Reviewing your learning context" });

    let raw = "";
    try {
      if (hasGemini) {
        for await (const delta of streamGeminiText(SYSTEM_PROMPT, [{ role: "user", text: prompt }], signal)) {
          raw += delta;
          send({ type: "delta", text: delta });
        }
      } else {
        const fallback = buildDemoResponse(message, mode as ChatMode, memory);
        for await (const chunk of streamDemoJson(fallback, signal)) {
          raw += chunk;
          send({ type: "delta", text: chunk });
        }
      }
    } catch (error) {
      if (signal.aborted) return;
      send({
        type: "status",
        text: "Recovering with the built-in lesson engine",
      });
      raw = "";
      const fallback = buildDemoResponse(message, mode as ChatMode, memory);
      for await (const chunk of streamDemoJson(fallback, signal)) {
        raw += chunk;
        send({ type: "delta", text: chunk });
      }
      if (error instanceof Error && error.message.includes("API key")) {
        // The deterministic engine already produced a complete response.
      }
    }

    if (signal.aborted) return;
    send({ type: "status", text: "Validating and rendering components" });

    let response: AdaptiveResponse;
    let parsed: ReturnType<typeof parseAdaptiveResponse> = { success: false, errors: [] };
    try {
      parsed = parseAdaptiveResponse(parseModelJson(raw));
    } catch {
      parsed = { success: false, errors: ["Unparseable model output."] };
    }
    if (parsed.success) {
      response = parsed.data;
    } else {
      response = buildDemoResponse(message, mode as ChatMode, memory);
      response.module = "Adaptive response";
    }

    const assistantMessage: Message = {
      id: uid(),
      conversationId: conversation!.id,
      role: "assistant",
      content: headingOf(response),
      blocks: response.blocks,
      createdAt: new Date().toISOString(),
    };
    await store.addMessage(user.id, assistantMessage);

    await store.updateConversation(user.id, conversation!.id, {
      ...(conversation!.title === "New session" ? { title: titleFromPrompt(response.topic || headingOf(response)) } : {}),
      mastery: Math.min(100, conversation!.mastery + 4),
      summary: demoConversationSummary([...history, userMessage, assistantMessage]),
    });

    send({ type: "result", message: assistantMessage, memoryHints: response.memoryHints });
    send({ type: "done" });
  });

  return eventStreamResponse(stream);
}
