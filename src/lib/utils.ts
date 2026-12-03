import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

/**
 * tailwind-merge only knows the default theme, so our custom `text-*` font
 * sizes (e.g. `text-label-lg`) were misclassified as text colors and silently
 * dropped the real color class. Register them explicitly so `cn()` keeps both.
 */
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      "font-size": [
        {
          text: [
            "headline-lg",
            "headline-md",
            "headline-sm",
            "title-lg",
            "title-md",
            "body-lg",
            "body-md",
            "body-sm",
            "label-lg",
            "label-md",
            "label-sm",
            "mono-md",
            "mono-sm",
          ],
        },
      ],
      "font-family": [{ font: ["headline", "title", "body", "label", "mono"] }],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

/**
 * Bare UUID v4 — the database primary keys are `uuid` columns, so prefixed
 * strings like `msg_…` are rejected by Postgres. Never add a prefix here;
 * prefixes live only in local/demo seed data that never reaches Supabase.
 */
export function uid() {
  try {
    return globalThis.crypto.randomUUID();
  } catch {
    const hex = () =>
      Math.floor(Math.random() * 0xffffffff)
        .toString(16)
        .padStart(8, "0");
    const a = hex();
    return `${a.slice(0, 8)}-${a.slice(0, 4)}-4${a.slice(1, 4)}-8${a.slice(1, 4)}-${a}${hex().slice(0, 4)}`.slice(0, 36);
  }
}

export function stripMarkup(input: string, maxLength = 4000) {
  return input
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<style[\s\S]*?<\/style>/gi, "")
    .replace(/<[^>]*>/g, "")
    .replace(/javascript\s*:/gi, "")
    .replace(/on\w+\s*=/gi, "")
    .slice(0, maxLength)
    .trim();
}

/** Extracts the first complete JSON object from a model response. */
export function extractJson(text: string): string | null {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const source = fenced ? fenced[1] : text;
  const start = source.indexOf("{");
  const end = source.lastIndexOf("}");
  if (start === -1 || end <= start) return null;
  return source.slice(start, end + 1);
}

export function formatDate(value: string | Date, withTime = false) {
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    ...(withTime ? { hour: "numeric", minute: "2-digit" } : {}),
  }).format(date);
}

export function relativeTime(value: string | Date) {
  const date = typeof value === "string" ? new Date(value) : value;
  const diff = Date.now() - date.getTime();
  const mins = Math.round(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.round(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days}d ago`;
  return formatDate(date);
}

export function sleep(ms: number) {
  return new Promise<void>((resolve) => setTimeout(resolve, ms));
}

/** Splits a plain string into safe inline segments (no HTML is produced). */
export type InlineSegment =
  | { kind: "text"; value: string }
  | { kind: "code"; value: string }
  | { kind: "strong"; value: string };

export function parseInline(text: string): InlineSegment[] {
  const segments: InlineSegment[] = [];
  const pattern = /(`[^`]+`|\*\*[^*]+\*\*)/g;
  let last = 0;
  for (const match of text.matchAll(pattern)) {
    const index = match.index ?? 0;
    if (index > last) segments.push({ kind: "text", value: text.slice(last, index) });
    const token = match[0];
    if (token.startsWith("`")) segments.push({ kind: "code", value: token.slice(1, -1) });
    else segments.push({ kind: "strong", value: token.slice(2, -2) });
    last = index + token.length;
  }
  if (last < text.length) segments.push({ kind: "text", value: text.slice(last) });
  return segments;
}

export function titleFromPrompt(prompt: string) {
  const cleaned = prompt.replace(/\s+/g, " ").trim();
  if (cleaned.length <= 42) return cleaned || "New session";
  return `${cleaned.slice(0, 42).trimEnd()}…`;
}

/** Live extraction of readable prose from a partially streamed JSON response. */
export function liveProse(buffer: string, limit = 420) {
  const values: string[] = [];
  const patterns = [/"(?:body|content|question|prompt|explanation|front)":\s*"((?:\\.|[^"\\])*)"/g];
  for (const pattern of patterns) {
    for (const match of buffer.matchAll(pattern)) {
      const value = match[1]
        .replace(/\\n/g, " ")
        .replace(/\\"/g, '"')
        .replace(/\\./g, "")
        .replace(/<[^>]*>/g, "");
      if (value.length > 3) values.push(value);
    }
  }
  return values.slice(-3).join(" ").slice(0, limit);
}
