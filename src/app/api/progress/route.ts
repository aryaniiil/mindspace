import { z } from "zod";
import { getCurrentUser } from "@/lib/auth";
import { store } from "@/lib/data";
import { buildSnapshot, topicMastery } from "@/lib/progress";
import { uid } from "@/lib/utils";
import type { ProgressEvent } from "@/lib/types";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const EventSchema = z.object({
  topic: z.string().trim().min(1).max(120),
  eventType: z.enum(["mcq", "flashcard", "topic_complete", "lesson_view"]),
  correct: z.boolean().optional(),
  score: z.number().min(0).max(100).optional(),
  metadata: z.record(z.union([z.string(), z.number(), z.boolean()])).optional(),
});

export async function GET() {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Sign in to continue." }, { status: 401 });

  const [events, conversations, memory, assessments] = await Promise.all([
    store.listProgress(user.id),
    store.listConversations(user.id),
    store.listMemory(user.id),
    store.listAssessments(user.id),
  ]);

  return Response.json(buildSnapshot(events, conversations, memory, assessments));
}

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return Response.json({ error: "Sign in to continue." }, { status: 401 });

  const body = EventSchema.safeParse(await request.json().catch(() => null));
  if (!body.success) {
    return Response.json({ error: "Invalid learning event.", details: body.error.issues[0]?.message }, { status: 400 });
  }

  const event: ProgressEvent = {
    id: uid(),
    userId: user.id,
    ...body.data,
    createdAt: new Date().toISOString(),
  };
  await store.addProgress(user.id, event);
  const events = await store.listProgress(user.id);

  return Response.json({
    ok: true,
    event,
    mastery: topicMastery(events).find((item) => item.topic === event.topic) ?? null,
  });
}
