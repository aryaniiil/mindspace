import "server-only";

import { sleep } from "@/lib/utils";
import type { AdaptiveResponse, Assessment, Block, MemoryProposal } from "@/lib/ai/schemas";
import type { ChatMode, MemoryEntry, Message, ProgressEvent } from "@/lib/types";

const TRACKS = ["Systems Architecture", "Distributed Systems", "Algorithms", "Statistics", "Databases", "Machine Learning"];

function hash(input: string) {
  let value = 0;
  for (let i = 0; i < input.length; i += 1) value = (value * 31 + input.charCodeAt(i)) | 0;
  return Math.abs(value);
}

function cleanTopic(prompt: string) {
  const withoutVerb = prompt
    .replace(
      /^(please\s+)?(can\s+(you|u)\s+|could\s+you\s+)?(explain|teach me about|teach me|tell me about|what is|what are|how does|how do|show me|derive|quiz me on|write code for|code for|give me an overview of|help me understand|walk me through|how|why|what)\s+/i,
      "",
    )
    .replace(/[?.!]+$/, "")
    .replace(/\s+(with|using|including|for example)\s+.+$/i, "")
    .trim();
  return (withoutVerb || prompt || "the topic").slice(0, 80);
}

export function topicKey(topic: string) {
  return topic.toLowerCase().replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "").slice(0, 40) || "topic";
}

function buildBlocks(topic: string, mode: ChatMode, memory: MemoryEntry[]): Block[] {
  const seed = hash(topic);
  const track = TRACKS[seed % TRACKS.length];
  const key = topicKey(topic);
  const shortTopic = topic.length > 58 ? `${topic.slice(0, 55)}…` : topic;

  const lead: Block = {
    type: "text",
    lead: true,
    eyebrow: `MODULE ${String((seed % 9) + 1).padStart(2, "0")} · ${track}`,
    heading: `A working model of ${shortTopic}`,
    body: [
      `Start from the invariant: identify what stays stable in \`${key}\` and what must be recomputed. Naming that boundary turns a vague topic into a model you can reason about.`,
      `The useful way to study \`${shortTopic}\` is to follow one concrete input end to end, measure where work repeats, and then examine the cost of removing that repetition. The trade-off is usually memory or complexity rather than a free win.`,
    ],
  };

  const chart: Block = {
    type: "chart",
    title: `${shortTopic}: cost as input scale grows`,
    subtitle: "Relative cost index measured at five representative input sizes",
    chartType: "line",
    xKey: "scale",
    series: [
      { key: "naive", name: "Naive approach", dashed: true },
      { key: "adaptive", name: "Adaptive approach" },
    ],
    data: [
      { scale: "1×", naive: 8, adaptive: 7 },
      { scale: "2×", naive: 17, adaptive: 9 },
      { scale: "4×", naive: 36, adaptive: 12 },
      { scale: "8×", naive: 71, adaptive: 17 },
      { scale: "16×", naive: 138, adaptive: 26 },
    ],
  };

  const table: Block = {
    type: "table",
    title: "Approaches compared",
    columns: [
      { key: "approach", label: "Approach" },
      { key: "cost", label: "Cost", align: "right" },
      { key: "best", label: "Best for" },
      { key: "risk", label: "Main risk" },
    ],
    rows: [
      { approach: "Direct computation", cost: "O(n²)", best: "Small inputs", risk: "Repeats work" },
      { approach: "Cached state", cost: "O(n)", best: "Streaming inputs", risk: "Memory growth" },
      { approach: "Approximate", cost: "O(n log n)", best: "Large batches", risk: "Loss of precision" },
    ],
  };

  const code: Block = {
    type: "code",
    title: "A minimal model of the idea",
    filename: `${key}.py`,
    language: "python",
    code: `def analyse_${key}(state, budget):
    """Worked skeleton for ${shortTopic}."""
    if budget <= 0:
        raise ValueError("budget must be positive")

    observed = {}
    for step, item in enumerate(state[:budget]):
        observed[item] = observed.get(item, 0) + 1

    # Reuse what we already know instead of recomputing it.
    return {"steps": step + 1, "unique": len(observed)}`,
  };

  const diagram: Block = {
    type: "diagram",
    title: "How the pieces connect",
    code: `flowchart LR\n  A["${shortTopic.replace(/["\[\]]/g, "")}"] --> B[Decompose]\n  B --> C[Reuse state]\n  C --> D[Measure cost]\n  D --> E[Validate]`,
    caption: "Follow one input through the system; the bottleneck appears at the reuse boundary.",
  };

  const mcq: Block = {
    type: "mcq",
    id: `mcq_${key}`,
    question: `Which statement about ${shortTopic} is most accurate?`,
    options: [
      { id: "A", text: "It is a fixed procedure whose cost never changes with input size." },
      { id: "B", text: "It trades repeated computation for stored state, with a cost that grows as the input scales." },
      { id: "C", text: "It only applies when the input is already sorted." },
      { id: "D", text: "It removes the need to reason about trade-offs." },
    ],
    correctId: "B",
    explanation: `The core idea in \`${key}\` is to identify repeated work, reuse prior state, and then account for the memory or complexity cost that reuse introduces.`,
    hint: "Think about what must be kept between steps.",
  };

  const flashcards: Block = {
    type: "flashcards",
    title: "Active Recall Flashcard",
    cards: [
      { front: `What is the central trade-off in ${shortTopic}?`, back: "You exchange redundant computation for retained state. The benefit grows with repetition; the cost grows with the size of the state you keep." },
      { front: `When would you avoid the optimised approach to ${shortTopic}?`, back: "When inputs are small, one-shot, or memory-constrained — the overhead of storing and managing state can outweigh the saved computation." },
      { front: `What measurement best exposes a bottleneck in ${shortTopic}?`, back: "Plot cost against input scale. A curve that bends upward reveals repeated work; a linear curve with rising memory points to a storage bottleneck." },
    ],
  };

  const input: Block = {
    type: "input",
    id: `input_${key}`,
    prompt: `In one sentence, state the main trade-off introduced by ${shortTopic}.`,
    placeholder: "Your answer…",
    expected: "reused state versus memory cost",
    explanation: "A strong answer names both what is saved (repeated computation) and what is paid (memory, complexity, or precision).",
  };

  const weakMemory = memory.find((entry) => entry.category === "weakness" && entry.status === "approved");
  const callout: Block = {
    type: "callout",
    tone: weakMemory ? "warning" : "info",
    title: weakMemory ? "Personalised focus" : "Study note",
    body: weakMemory
      ? `Your memory notes flag \`${weakMemory.key}\` as a weak area — connect it explicitly to ${shortTopic} as you work through the check below.`
      : "Try to answer the concept check before revealing the explanation. Active recall is what turns recognition into mastery.",
  };

  const byMode: Record<ChatMode, Block[]> = {
    explain: [lead, chart, table, code, mcq, flashcards],
    quiz: [lead, mcq, flashcards, input, callout],
    code: [lead, code, table, mcq, callout],
    diagram: [lead, diagram, table, mcq, flashcards],
  };

  const blocks = byMode[mode] ?? byMode.explain;
  return weakMemory && blocks.length < 6 ? [...blocks, callout] : blocks;
}

export function buildDemoResponse(prompt: string, mode: ChatMode, memory: MemoryEntry[]): AdaptiveResponse {
  const topic = cleanTopic(prompt);
  const memoryHints: MemoryProposal[] = [
    {
      category: "topic",
      key: topicKey(topic),
      value: `Explored ${topic}; reviewed the core trade-off and completed a concept check.`,
      importance: 6,
      reason: "A lesson was completed on this topic.",
    },
  ];
  return { topic, module: "Adaptive learning track", blocks: buildBlocks(topic, mode, memory), memoryHints };
}

export async function* streamDemoJson(response: AdaptiveResponse, signal?: AbortSignal): AsyncGenerator<string> {
  const json = JSON.stringify(response);
  await sleep(320);
  for (let index = 0; index < json.length; index += 52) {
    if (signal?.aborted) return;
    yield json.slice(index, index + 52);
    await sleep(14);
  }
}

export function demoConversationSummary(messages: Message[]) {
  const firstAssistant = messages.find((message) => message.role === "assistant");
  const topics = messages
    .filter((message) => message.role === "user")
    .map((message) => message.content.replace(/\s+/g, " ").slice(0, 90))
    .slice(-3);
  const summary = [firstAssistant?.content, ...topics].filter(Boolean).join(" · ");
  return summary.slice(0, 280);
}

export function buildDemoAssessment(input: {
  topic: string;
  transcript: string;
  events: ProgressEvent[];
  memory: MemoryEntry[];
}): Assessment {
  const byTopic = new Map<string, { correct: number; answered: number; scores: number[] }>();
  for (const event of input.events) {
    if (!event.topic) continue;
    const bucket = byTopic.get(event.topic) ?? { correct: 0, answered: 0, scores: [] };
    if (typeof event.correct === "boolean") {
      bucket.answered += 1;
      if (event.correct) bucket.correct += 1;
    }
    if (typeof event.score === "number") bucket.scores.push(event.score);
    byTopic.set(event.topic, bucket);
  }

  const mastery = [...byTopic.entries()]
    .map(([topic, bucket]) => {
      const accuracy = bucket.answered ? bucket.correct / bucket.answered : 0.6;
      const avgScore = bucket.scores.length
        ? bucket.scores.reduce((sum, score) => sum + score, 0) / bucket.scores.length / 100
        : 0.6;
      return { topic, score: Math.max(5, Math.min(100, Math.round((accuracy * 0.65 + avgScore * 0.35) * 100))) };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, 5);

  const strengths = mastery.filter((item) => item.score >= 78).map((item) => `Solid command of ${item.topic} (${item.score}%).`);
  const weaknesses = mastery.filter((item) => item.score < 70).map((item) => `Concept checks on ${item.topic} are below target (${item.score}%).`);
  const nextSteps = weaknesses.length
    ? weaknesses.slice(0, 3).map((item) => `Revisit ${item.split(" on ")[1]?.split(" (")[0] ?? "this topic"} with a worked example, then retake a concept check.`)
    : ["Move to a harder problem set on the same topic to consolidate the result."];

  const allAnswered = input.events.filter((event) => typeof event.correct === "boolean");
  const accuracy = allAnswered.length
    ? Math.round((allAnswered.filter((event) => event.correct).length / allAnswered.length) * 100)
    : 0;

  return {
    headline: `Assessment: ${input.topic}`,
    understanding: input.transcript
      ? `The transcript shows sustained engagement with ${input.topic} across ${Math.max(1, input.transcript.split("\n").length)} turns. Concept-check accuracy is ${accuracy}% across ${allAnswered.length} recorded attempts, so the learner is building a working model but benefits from targeted practice where scores dip.`
      : `There is not enough transcript evidence yet for ${input.topic}. Recorded accuracy is ${accuracy}% across ${allAnswered.length} attempts; start with a short lesson and a concept check.`,
    strengths: strengths.length ? strengths : ["Consistent participation in the learning workspace."],
    weaknesses: weaknesses.length ? weaknesses : ["No clear weak area yet — more assessment data is needed."],
    nextSteps,
    mastery: mastery.length ? mastery : [{ topic: input.topic, score: accuracy || 50 }],
    memoryUpdates: [
      {
        category: "topic",
        key: topicKey(input.topic),
        value: `Studied ${input.topic}; latest concept-check accuracy ${accuracy}%.`,
        importance: 6,
        reason: "Derived from recorded progress events.",
      },
      ...(weaknesses.length
        ? [
            {
              category: "weakness" as const,
              key: `${topicKey(input.topic)}_review`,
              value: `Needs another pass on ${input.topic} before moving on.`,
              importance: 7,
              reason: "Suggested by below-target assessment scores.",
            },
          ]
        : []),
    ],
  };
}
