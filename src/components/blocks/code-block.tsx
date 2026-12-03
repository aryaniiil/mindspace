"use client";

import { useEffect, useState } from "react";
import type { z } from "zod";
import type { BlockSchema } from "@/lib/ai/schemas";
import { Icon } from "@/components/ui/icon";

type CodeBlockData = Extract<z.infer<typeof BlockSchema>, { type: "code" }>;

export function CodeBlock({ block }: { block: CodeBlockData }) {
  const [html, setHtml] = useState("");
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setHtml("");
    void import("shiki")
      .then(async ({ codeToHtml }) => {
        const render = (lang: string) =>
          codeToHtml(block.code, {
            lang,
            themes: { light: "github-light", dark: "github-dark" },
            defaultColor: false,
          });
        let highlighted: string;
        try {
          highlighted = await render(block.language);
        } catch {
          highlighted = await render("text");
        }
        if (!cancelled) setHtml(highlighted);
      })
      .catch(() => {
        // Plain <pre> fallback below keeps the code readable if highlighting fails.
      });
    return () => {
      cancelled = true;
    };
  }, [block.code, block.language]);

  async function copy() {
    try {
      await navigator.clipboard.writeText(block.code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  }

  return (
    <section className="flex flex-col gap-3">
      {block.title && (
        <h3 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">{block.title}</h3>
      )}
      <div className="overflow-hidden rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-lowest">
        <div className="flex items-center justify-between border-b border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container px-4 py-2">
          <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            {block.filename}
          </span>
          <button
            type="button"
            onClick={copy}
            className="inline-flex items-center gap-1.5 rounded px-2 py-1 text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container hover:text-light-on-surface dark:hover:text-dark-on-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <Icon name={copied ? "check" : "content_copy"} className="text-[15px]" />
            <span className="font-label text-label-sm">{copied ? "Copied" : "Copy"}</span>
          </button>
        </div>
        {html ? (
          // Shiki escapes all input before producing markup; no model text is injected directly.
          <div
            className="overflow-x-auto p-4 font-mono text-mono-md leading-relaxed"
            dangerouslySetInnerHTML={{ __html: html }}
          />
        ) : (
          <pre className="overflow-x-auto p-4 font-mono text-mono-md leading-relaxed text-light-on-surface dark:text-dark-on-surface">
            <code>{block.code}</code>
          </pre>
        )}
      </div>
    </section>
  );
}
