import { z } from "zod";
import { stripMarkup } from "@/lib/utils";

/* -------------------------------------------------------------------------- */
/* Component registry schemas — the only shapes the renderer will ever see.    */
/* -------------------------------------------------------------------------- */

const TextBlockSchema = z.object({
  type: z.literal("text"),
  eyebrow: z.string().max(120).optional(),
  heading: z.string().max(200).optional(),
  body: z
    .union([z.string(), z.array(z.string().max(2000))])
    .transform((value) => (Array.isArray(value) ? value : [value]))
    .default([]),
  lead: z.boolean().optional().default(false),
});

const ChartBlockSchema = z.object({
  type: z.literal("chart"),
  title: z.string().max(200).default("Chart"),
  subtitle: z.string().max(240).optional(),
  chartType: z.enum(["line", "bar", "area"]).default("line"),
  xKey: z.string().max(40).default("label"),
  series: z
    .array(
      z.object({
        key: z.string().max(40),
        name: z.string().max(80),
        color: z.string().max(24).optional(),
        dashed: z.boolean().optional(),
      }),
    )
    .default([]),
  data: z.array(z.record(z.union([z.string(), z.number()]))).default([]),
});

const TableBlockSchema = z.object({
  type: z.literal("table"),
  title: z.string().max(200).optional(),
  caption: z.string().max(240).optional(),
  columns: z
    .array(z.object({ key: z.string().max(40), label: z.string().max(80), align: z.enum(["left", "right"]).optional() }))
    .default([]),
  rows: z.array(z.record(z.string().max(500))).default([]),
});

const CodeBlockSchema = z.object({
  type: z.literal("code"),
  title: z.string().max(200).optional(),
  filename: z.string().max(120).default("snippet.txt"),
  language: z.string().max(30).default("text"),
  code: z.string().max(6000).default(""),
});

const DiagramBlockSchema = z.object({
  type: z.literal("diagram"),
  title: z.string().max(200).optional(),
  code: z.string().max(3000).default(""),
  caption: z.string().max(240).optional(),
});

const McqBlockSchema = z.object({
  type: z.literal("mcq"),
  id: z.string().max(60).optional(),
  question: z.string().max(900).default(""),
  options: z.array(z.object({ id: z.string().max(8).default(""), text: z.string().max(500) })).min(2).max(6),
  correctId: z.string().max(8),
  explanation: z.string().max(1200).default(""),
  hint: z.string().max(300).optional(),
});

const FlashcardsBlockSchema = z.object({
  type: z.literal("flashcards"),
  title: z.string().max(200).optional(),
  cards: z
    .array(z.object({ front: z.string().max(600), back: z.string().max(1200) }))
    .min(1)
    .max(12),
});

const InputBlockSchema = z.object({
  type: z.literal("input"),
  id: z.string().max(60).optional(),
  prompt: z.string().max(900).default(""),
  placeholder: z.string().max(200).optional(),
  expected: z.string().max(600).optional(),
  explanation: z.string().max(1200).default(""),
});

const CalloutBlockSchema = z.object({
  type: z.literal("callout"),
  tone: z.enum(["info", "success", "warning"]).default("info"),
  title: z.string().max(200).default("Note"),
  body: z.string().max(1200).default(""),
});

const StepsBlockSchema = z.object({
  type: z.literal("steps"),
  title: z.string().max(200).optional(),
  steps: z
    .array(z.object({ title: z.string().max(200), body: z.string().max(900) }))
    .max(12)
    .default([]),
});

export const BlockSchema = z.discriminatedUnion("type", [
  TextBlockSchema,
  ChartBlockSchema,
  TableBlockSchema,
  CodeBlockSchema,
  DiagramBlockSchema,
  McqBlockSchema,
  FlashcardsBlockSchema,
  InputBlockSchema,
  CalloutBlockSchema,
  StepsBlockSchema,
]);

export const MemoryCategorySchema = z.enum(["preference", "strength", "weakness", "topic", "goal"]);

export const MemoryProposalSchema = z.object({
  category: MemoryCategorySchema,
  key: z.string().max(120),
  value: z.string().max(500),
  importance: z.number().int().min(1).max(10).default(5),
  reason: z.string().max(300).optional(),
});

export const AdaptiveResponseSchema = z.object({
  topic: z.string().max(160).default("New topic"),
  module: z.string().max(100).optional(),
  blocks: z.array(BlockSchema).min(1).max(14),
  memoryHints: z.array(MemoryProposalSchema).max(6).default([]),
});

export const AssessmentSchema = z.object({
  headline: z.string().max(200).default("Learning assessment"),
  understanding: z.string().max(1600).default(""),
  strengths: z.array(z.string().max(300)).max(8).default([]),
  weaknesses: z.array(z.string().max(300)).max(8).default([]),
  nextSteps: z.array(z.string().max(300)).max(8).default([]),
  mastery: z.array(z.object({ topic: z.string().max(120), score: z.number().min(0).max(100) })).max(10).default([]),
  memoryUpdates: z.array(MemoryProposalSchema).max(6).default([]),
});

export type Block = z.infer<typeof BlockSchema>;
export type MemoryProposal = z.infer<typeof MemoryProposalSchema>;
export type AdaptiveResponse = z.infer<typeof AdaptiveResponseSchema>;
export type Assessment = z.infer<typeof AssessmentSchema>;

/* -------------------------------------------------------------------------- */
/* Sanitisation: nothing rendered may carry markup or executable content.      */
/* -------------------------------------------------------------------------- */

const LANGUAGES = new Set([
  "text", "python", "javascript", "typescript", "jsx", "tsx", "bash", "shell", "sql", "json",
  "go", "rust", "java", "cpp", "c", "html", "css", "yaml", "markdown", "diff",
]);

const safe = (value: string, max = 2000) => stripMarkup(value, max);
const letters = "ABCDEFG";

function sanitizeBlock(block: Block): Block | null {
  switch (block.type) {
    case "text": {
      const body = block.body.map((part) => safe(part)).filter(Boolean).slice(0, 8);
      const heading = block.heading ? safe(block.heading, 200) : undefined;
      if (!body.length && !heading) return null;
      return { ...block, eyebrow: block.eyebrow ? safe(block.eyebrow, 120) : undefined, heading, body, lead: !!block.lead };
    }
    case "chart": {
      const series = block.series
        .filter((item) => item.key && item.name)
        .slice(0, 4)
        .map((item) => ({
          key: item.key,
          name: safe(item.name, 80),
          color: /^#[0-9a-fA-F]{3,8}$/.test(item.color ?? "") ? item.color : undefined,
          dashed: !!item.dashed,
        }));
      const data = block.data.slice(0, 40).map((row) => {
        const next: Record<string, string | number> = {};
        for (const [key, value] of Object.entries(row)) {
          if (typeof value === "number" && Number.isFinite(value)) next[key] = value;
          else if (typeof value === "string") next[key] = safe(value, 60);
        }
        return next;
      });
      if (!series.length || !data.length) return null;
      return {
        ...block,
        title: safe(block.title, 200),
        subtitle: block.subtitle ? safe(block.subtitle, 240) : undefined,
        xKey: block.xKey,
        series,
        data,
      };
    }
    case "table": {
      const columns = block.columns.filter((col) => col.key && col.label).slice(0, 6);
      if (!columns.length) return null;
      const keys = new Set(columns.map((col) => col.key));
      const rows = block.rows.slice(0, 20).map((row) => {
        const next: Record<string, string> = {};
        for (const key of keys) next[key] = safe(row[key] ?? "—", 500);
        return next;
      });
      return {
        ...block,
        title: block.title ? safe(block.title, 200) : undefined,
        caption: block.caption ? safe(block.caption, 240) : undefined,
        columns,
        rows,
      };
    }
    case "code": {
      // Code is escaped by Shiki before injection — never strip its angle brackets.
      const code = block.code.replace(/<\/script/gi, "< /script").slice(0, 6000);
      return {
        ...block,
        title: block.title ? safe(block.title, 200) : undefined,
        filename: safe(block.filename, 120) || "snippet.txt",
        language: LANGUAGES.has(block.language) ? block.language : "text",
        code,
      };
    }
    case "diagram": {
      const code = block.code
        .replace(/<script[\s\S]*?<\/script>/gi, "")
        .replace(/<[^>]*>/g, "")
        .replace(/javascript\s*:/gi, "")
        .slice(0, 3000);
      if (!code.trim()) return null;
      return {
        ...block,
        title: block.title ? safe(block.title, 200) : undefined,
        code,
        caption: block.caption ? safe(block.caption, 240) : undefined,
      };
    }
    case "mcq": {
      const options = block.options.slice(0, 6).map((option, index) => ({
        id: letters[index] ?? `opt${index}`,
        text: safe(option.text, 500),
      }));
      if (options.length < 2) return null;
      const correctId = options.some((option) => option.id === block.correctId)
        ? block.correctId
        : options[0].id;
      return {
        ...block,
        id: block.id ? safe(block.id, 60) : undefined,
        question: safe(block.question, 900),
        options,
        correctId,
        explanation: safe(block.explanation, 1200),
        hint: block.hint ? safe(block.hint, 300) : undefined,
      };
    }
    case "flashcards": {
      const cards = block.cards.slice(0, 12).map((card) => ({
        front: safe(card.front, 600),
        back: safe(card.back, 1200),
      }));
      if (!cards.length) return null;
      return { ...block, title: block.title ? safe(block.title, 200) : undefined, cards };
    }
    case "input":
      return {
        ...block,
        id: block.id ? safe(block.id, 60) : undefined,
        prompt: safe(block.prompt, 900),
        placeholder: block.placeholder ? safe(block.placeholder, 200) : undefined,
        expected: block.expected ? safe(block.expected, 600) : undefined,
        explanation: safe(block.explanation, 1200),
      };
    case "callout":
      return { ...block, title: safe(block.title, 200), body: safe(block.body, 1200) };
    case "steps": {
      const steps = block.steps
        .slice(0, 12)
        .map((step) => ({ title: safe(step.title, 200), body: safe(step.body, 900) }));
      if (!steps.length) return null;
      return { ...block, title: block.title ? safe(block.title, 200) : undefined, steps };
    }
  }
}

function sanitizeProposal(proposal: MemoryProposal): MemoryProposal {
  return {
    ...proposal,
    key: safe(proposal.key, 120),
    value: safe(proposal.value, 500),
    reason: proposal.reason ? safe(proposal.reason, 300) : undefined,
  };
}

export function parseAdaptiveResponse(raw: unknown):
  | { success: true; data: AdaptiveResponse }
  | { success: false; errors: string[] } {
  const parsed = AdaptiveResponseSchema.safeParse(raw);
  if (!parsed.success) {
    return { success: false, errors: parsed.error.issues.slice(0, 6).map((issue) => `${issue.path.join(".")}: ${issue.message}`) };
  }
  const blocks = parsed.data.blocks.map(sanitizeBlock).filter((block): block is Block => block !== null);
  if (!blocks.length) return { success: false, errors: ["No renderable blocks were generated."] };
  return {
    success: true,
    data: {
      ...parsed.data,
      topic: safe(parsed.data.topic, 160) || "New topic",
      module: parsed.data.module ? safe(parsed.data.module, 100) : undefined,
      blocks,
      memoryHints: parsed.data.memoryHints.slice(0, 6).map(sanitizeProposal),
    },
  };
}

export function parseAssessment(raw: unknown):
  | { success: true; data: Assessment }
  | { success: false; errors: string[] } {
  const parsed = AssessmentSchema.safeParse(raw);
  if (!parsed.success) {
    return { success: false, errors: parsed.error.issues.slice(0, 6).map((issue) => `${issue.path.join(".")}: ${issue.message}`) };
  }
  const data = parsed.data;
  return {
    success: true,
    data: {
      ...data,
      headline: safe(data.headline, 200),
      understanding: safe(data.understanding, 1600),
      strengths: data.strengths.map((item) => safe(item, 300)).filter(Boolean),
      weaknesses: data.weaknesses.map((item) => safe(item, 300)).filter(Boolean),
      nextSteps: data.nextSteps.map((item) => safe(item, 300)).filter(Boolean),
      memoryUpdates: data.memoryUpdates.slice(0, 6).map(sanitizeProposal),
    },
  };
}
