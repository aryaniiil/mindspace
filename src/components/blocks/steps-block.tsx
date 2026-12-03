import type { z } from "zod";
import type { BlockSchema } from "@/lib/ai/schemas";
import { InlineText } from "@/components/blocks/inline-text";

type StepsBlockData = Extract<z.infer<typeof BlockSchema>, { type: "steps" }>;

export function StepsBlock({ block }: { block: StepsBlockData }) {
  return (
    <section className="flex flex-col gap-4">
      {block.title && (
        <h3 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">{block.title}</h3>
      )}
      <ol className="flex flex-col gap-3">
        {block.steps.map((step, index) => (
          <li key={index} className="flex gap-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-light-primary-container dark:bg-dark-primary-container font-mono text-mono-sm text-light-on-primary-container dark:text-dark-on-primary-container">
              {index + 1}
            </span>
            <div className="flex flex-col gap-0.5">
              <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">{step.title}</span>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                <InlineText text={step.body} />
              </p>
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
