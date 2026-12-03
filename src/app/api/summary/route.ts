import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { store } from "@/lib/data";
import { hasGemini } from "@/lib/env";
import { generateGeminiText } from "@/lib/ai/gemini";
import { buildDemoAssessment } from "@/lib/ai/demo";
import { buildSummaryPrompt, SUMMARY_SYSTEM_PROMPT } from "@/lib/ai/prompts";
import { parseAssessment, type Assessment } from "@/lib/ai/schemas";
import { extractJson, uid } from "@/lib/utils";
import type { AssessmentRecord } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const BodySchema = z.object({ conversationId: z.string().max(120).optional() });

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Sign in to continue." }, { status: 401 });

  const body = BodySchema.safeParse(await request.json().catch(() => ({})));
  if (!body.success) return Response.json({ error: "Invalid request." }, { status: 400 });

  const conversations = await store.listConversations(user.id);
  const targetId = body.data.conversationId ?? conversations[0]?.id;
  const messages = targetId ? await store.listMessages(user.id, targetId) : [];
  const [events, memory] = await Promise.all([store.listProgress(user.id), store.listMemory(user.id)]);

  const topic =
    conversations.find((conversation) => conversation.id === targetId)?.title ??
    messages.find((message) => message.role === "user")?.content.slice(0, 80) ??
    "Your learning";

  const transcript = messages
    .slice(-30)
    .map((message) => `${message.role === "user" ? "Learner" : "MINDSPACE"}: ${message.content.slice(0, 700)}`)
    .join("\n");

  const progressText = events
    .slice(-60)
    .map(
      (event) =>
        `${event.createdAt.slice(0, 10)} | ${event.topic} | ${event.eventType} | correct=${event.correct ?? "n/a"} | score=${event.score ?? "n/a"}`,
    )
    .join("\n");

  const memoryText = memory
    .filter((entry) => entry.status === "approved")
    .map((entry) => `- [${entry.category}] ${entry.key}: ${entry.value}`)
    .join("\n");

  let assessment: Assessment | null = null;
  if (hasGemini) {
    {
      // One initial attempt plus one format-repair attempt. A keyed failure is
      // reported honestly — the template assessment is only for keyless mode.
      let lastError = "The model returned an unusable assessment.";
      for (let attempt = 0; attempt < 2; attempt += 1) {
        const prompt =
          attempt === 0
            ? buildSummaryPrompt({ topic, transcript, progress: progressText, memory: memoryText })
            : `Your previous reply was not valid JSON (${lastError}). Reply with ONLY the corrected JSON object — no fences, no commentary.\n\n${buildSummaryPrompt({ topic, transcript, progress: progressText, memory: memoryText })}`;
        try {
          const raw = await generateGeminiText(SUMMARY_SYSTEM_PROMPT, [{ role: "user", text: prompt }]);
          const json = extractJson(raw) ?? raw;
          const parsed = parseAssessment(JSON.parse(json));
          if (parsed.success) {
            assessment = parsed.data;
            break;
          }
          lastError = parsed.errors[0] ?? "Invalid assessment";
        } catch (error) {
          lastError = error instanceof Error ? error.message : "Assessment generation failed.";
        }
      }
      if (!assessment) {
        return Response.json(
          { error: `Could not generate the assessment: ${lastError} Please try again.` },
          { status: 502 },
        );
      }
    }
  } else {
    assessment = buildDemoAssessment({ topic, transcript, events, memory });
  }

  const record: AssessmentRecord = {
    id: uid(),
    userId: user.id,
    conversationId: targetId,
    ...assessment,
    proposedUpdates: assessment.memoryUpdates,
    createdAt: new Date().toISOString(),
  };
  await store.addAssessment(user.id, record);

  return Response.json({ assessment: record });
}
