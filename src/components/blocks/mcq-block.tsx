"use client";

import { useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import type { z } from "zod";
import type { BlockSchema } from "@/lib/ai/schemas";
import { Icon } from "@/components/ui/icon";
import { InlineText } from "@/components/blocks/inline-text";
import { cn } from "@/lib/utils";

type McqBlockData = Extract<z.infer<typeof BlockSchema>, { type: "mcq" }>;

export function McqBlock({ block, topic }: { block: McqBlockData; topic: string }) {
  const [selected, setSelected] = useState<string | null>(null);
  const recorded = useRef(false);
  const correct = selected === block.correctId;

  function select(id: string) {
    setSelected(id);
    if (recorded.current) return;
    recorded.current = true;
    void fetch("/api/progress", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        topic,
        eventType: "mcq",
        correct: id === block.correctId,
        score: id === block.correctId ? 100 : 40,
        metadata: { question: block.question.slice(0, 90) },
      }),
    }).catch(() => {});
  }

  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Icon name="quiz" className="text-[18px] text-light-primary dark:text-dark-primary" />
          <h3 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">Concept Check</h3>
        </div>
        <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
          {selected === null ? "Select an answer" : correct ? "Verified" : "Review explanation"}
        </span>
      </div>

      <p className="font-body text-body-lg text-light-on-surface dark:text-dark-on-surface">
        <InlineText text={block.question} />
      </p>

      <div className="grid grid-cols-1 gap-2.5" role="radiogroup" aria-label="Concept check options">
        {block.options.map((option) => {
          const isSelected = selected === option.id;
          const isCorrect = isSelected && correct;
          const isWrong = isSelected && !correct;
          return (
            <div
              key={option.id}
              role="radio"
              aria-checked={isSelected}
              tabIndex={0}
              onClick={() => select(option.id)}
              onKeyDown={(event) => {
                if (event.key === "Enter" || event.key === " ") {
                  event.preventDefault();
                  select(option.id);
                }
              }}
              className={cn(
                "flex cursor-pointer items-start gap-3 rounded-md border p-4 transition-colors duration-state-change ease-state-change focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent",
                isCorrect
                  ? "border-light-success dark:border-dark-success bg-light-success-container/60 dark:bg-dark-success-container"
                  : isWrong
                    ? "border-light-error dark:border-dark-error bg-light-error-container/60 dark:bg-dark-error-container"
                    : "border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low hover:border-light-primary dark:hover:border-dark-primary",
              )}
            >
              <span className="shrink-0 rounded-sm bg-light-surface-container dark:bg-dark-surface-container px-1.5 py-0.5 font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {option.id}
              </span>
              <span className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface">{option.text}</span>
            </div>
          );
        })}
      </div>

      <AnimatePresence initial={false}>
        {selected !== null && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2, ease: "easeOut" }}
            className="overflow-hidden"
          >
            <div className="flex flex-col gap-1.5 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container p-4">
              <div className="flex items-center gap-2">
                <Icon
                  name={correct ? "check_circle" : "error"}
                  className={cn(
                    "text-[18px]",
                    correct ? "text-light-success dark:text-dark-success" : "text-light-error dark:text-dark-error",
                  )}
                />
                <span
                  className={cn(
                    "font-title text-title-md",
                    correct ? "text-light-success dark:text-dark-success" : "text-light-error dark:text-dark-error",
                  )}
                >
                  {correct ? "Correct" : `Not quite — ${block.correctId} is correct`}
                </span>
              </div>
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                <InlineText text={block.explanation} />
              </p>
              {block.hint && selected !== block.correctId && (
                <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  Hint: {block.hint}
                </p>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}
