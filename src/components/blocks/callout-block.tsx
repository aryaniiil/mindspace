import type { z } from "zod";
import type { BlockSchema } from "@/lib/ai/schemas";
import { Icon } from "@/components/ui/icon";
import { InlineText } from "@/components/blocks/inline-text";
import { cn } from "@/lib/utils";

type CalloutBlockData = Extract<z.infer<typeof BlockSchema>, { type: "callout" }>;

export function CalloutBlock({ block }: { block: CalloutBlockData }) {
  const styles = {
    info: {
      wrapper: "border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container",
      icon: "text-light-primary dark:text-dark-primary",
      name: "info",
    },
    success: {
      wrapper: "border-light-success dark:border-dark-success bg-light-success-container/60 dark:bg-dark-success-container",
      icon: "text-light-success dark:text-dark-success",
      name: "check_circle",
    },
    warning: {
      wrapper: "border-light-warning dark:border-dark-warning bg-light-warning-container/60 dark:bg-dark-warning-container",
      icon: "text-light-warning dark:text-dark-warning",
      name: "lightbulb",
    },
  }[block.tone];

  return (
    <section className={cn("flex flex-col gap-1.5 rounded-md border p-4", styles.wrapper)}>
      <div className="flex items-center gap-2">
        <Icon name={styles.name} className={cn("text-[18px]", styles.icon)} />
        <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">{block.title}</span>
      </div>
      <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
        <InlineText text={block.body} />
      </p>
    </section>
  );
}
