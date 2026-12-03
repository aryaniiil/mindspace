import type { Conversation, ProgressEvent, ProgressSnapshot } from "@/lib/types";

export function topicMastery(events: ProgressEvent[]) {
  const buckets = new Map<string, { weighted: number; weight: number; attempts: number }>();
  for (const event of events) {
    if (!event.topic) continue;
    const bucket = buckets.get(event.topic) ?? { weighted: 0, weight: 0, attempts: 0 };
    if (typeof event.correct === "boolean") {
      bucket.weighted += event.correct ? 100 : 0;
      bucket.weight += 1;
      bucket.attempts += 1;
    }
    if (typeof event.score === "number") {
      bucket.weighted += event.score * 2;
      bucket.weight += 2;
    }
    buckets.set(event.topic, bucket);
  }
  return [...buckets.entries()]
    .map(([topic, bucket]) => ({
      topic,
      score: bucket.weight ? Math.round(bucket.weighted / bucket.weight) : 0,
      attempts: bucket.attempts,
    }))
    .sort((a, b) => b.score - a.score);
}

export function accuracyOf(events: ProgressEvent[]) {
  const answered = events.filter((event) => typeof event.correct === "boolean");
  return {
    answered: answered.length,
    accuracy: answered.length ? Math.round((answered.filter((event) => event.correct).length / answered.length) * 100) : 0,
  };
}

export function streakOf(events: ProgressEvent[]) {
  const days = new Set(events.map((event) => new Date(event.createdAt).toISOString().slice(0, 10)));
  let streak = 0;
  const cursor = new Date();
  for (let i = 0; i < 120; i += 1) {
    const key = cursor.toISOString().slice(0, 10);
    if (!days.has(key)) {
      if (i === 0) {
        cursor.setUTCDate(cursor.getUTCDate() - 1);
        continue;
      }
      break;
    }
    streak += 1;
    cursor.setUTCDate(cursor.getUTCDate() - 1);
  }
  return streak;
}

export function buildSnapshot(
  events: ProgressEvent[],
  conversations: Conversation[],
  memory: ProgressSnapshot["memory"],
  assessments: ProgressSnapshot["assessments"],
): ProgressSnapshot {
  const { accuracy, answered } = accuracyOf(events);
  return {
    events,
    conversations,
    memory,
    assessments,
    topicMastery: topicMastery(events),
    accuracy,
    answered,
    streak: streakOf(events),
  };
}
