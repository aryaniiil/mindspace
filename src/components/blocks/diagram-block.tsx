"use client";

import { useEffect, useRef, useState } from "react";
import type { z } from "zod";
import type { BlockSchema } from "@/lib/ai/schemas";
import { useTheme } from "@/components/providers/app-providers";
import { uid } from "@/lib/utils";

type DiagramBlockData = Extract<z.infer<typeof BlockSchema>, { type: "diagram" }>;

/** Defence in depth: Mermaid runs with securityLevel strict, then we strip active content. */
function sanitizeSvg(svg: string) {
  return svg
    .replace(/<script[\s\S]*?<\/script>/gi, "")
    .replace(/<foreignObject[\s\S]*?<\/foreignObject>/gi, "")
    .replace(/\son\w+\s*=\s*(['"]).*?\1/gi, "")
    .replace(/javascript\s*:/gi, "")
    .replace(/@import[^;]*;/gi, "");
}

export function DiagramBlock({ block }: { block: DiagramBlockData }) {
  const { theme } = useTheme();
  const [svg, setSvg] = useState("");
  const [failed, setFailed] = useState(false);
  const renderId = useRef(uid().replace(/[^a-zA-Z0-9_-]/g, ""));

  useEffect(() => {
    let cancelled = false;
    setSvg("");
    setFailed(false);
    void (async () => {
      try {
        const mermaid = (await import("mermaid")).default;
        mermaid.initialize({
          startOnLoad: false,
          securityLevel: "strict",
          theme: theme === "dark" ? "dark" : "default",
          fontFamily: "Inter, sans-serif",
        });
        const result = await mermaid.render(`diagram-${renderId.current}-${Date.now()}`, block.code);
        if (!cancelled) setSvg(sanitizeSvg(result.svg));
      } catch {
        if (!cancelled) setFailed(true);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [block.code, theme]);

  return (
    <section className="flex flex-col gap-3">
      {block.title && (
        <h3 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">{block.title}</h3>
      )}
      <article className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-6">
        {svg ? (
          <div className="mermaid-output" dangerouslySetInnerHTML={{ __html: svg }} />
        ) : failed ? (
          <pre className="overflow-x-auto font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            <code>{block.code}</code>
          </pre>
        ) : (
          <div className="h-32 animate-skeleton-pulse rounded bg-light-surface-container dark:bg-dark-surface-container" />
        )}
      </article>
      {block.caption && (
        <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">{block.caption}</p>
      )}
    </section>
  );
}
