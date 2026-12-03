import type { z } from "zod";
import type { BlockSchema } from "@/lib/ai/schemas";
import { InlineText } from "@/components/blocks/inline-text";

export function TextBlock({ block }: { block: Extract<z.infer<typeof BlockSchema>, { type: "text" }> }) {
  if (block.lead) {
    return (
      <section className="flex flex-col gap-3">
        {block.eyebrow && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="whitespace-nowrap font-mono text-mono-sm text-light-primary dark:text-dark-primary">
              {block.eyebrow}
            </span>
          </div>
        )}
        {block.heading && (
          <h2 className="text-balance font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
            {block.heading}
          </h2>
        )}
        {block.body.map((paragraph, index) => (
          <p key={index} className="text-pretty font-body text-body-lg text-light-on-surface-variant dark:text-dark-on-surface-variant">
            <InlineText text={paragraph} />
          </p>
        ))}
      </section>
    );
  }

  return (
    <section className="flex flex-col gap-3">
      {block.heading && (
        <h3 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">{block.heading}</h3>
      )}
      {block.body.map((paragraph, index) => (
        <p key={index} className="text-pretty font-body text-body-lg text-light-on-surface-variant dark:text-dark-on-surface-variant">
          <InlineText text={paragraph} />
        </p>
      ))}
    </section>
  );
}
