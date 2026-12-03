"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import type { z } from "zod";
import type { BlockSchema } from "@/lib/ai/schemas";
import { Icon } from "@/components/ui/icon";

type FlashcardsBlockData = Extract<z.infer<typeof BlockSchema>, { type: "flashcards" }>;

export function FlashcardsBlock({ block, topic }: { block: FlashcardsBlockData; topic: string }) {
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const card = block.cards[index % block.cards.length];

  function record(correct: boolean) {
    void fetch("/api/progress", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        topic,
        eventType: "flashcard",
        correct,
        score: correct ? 100 : 40,
        metadata: { card: index + 1, total: block.cards.length },
      }),
    }).catch(() => {});
    setRevealed(false);
    setIndex((current) => (current + 1) % block.cards.length);
  }

  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Icon name="style" className="text-[18px] text-light-primary dark:text-dark-primary" />
          <h3 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
            {block.title ?? "Active Recall Flashcard"}
          </h3>
        </div>
        <span className="font-mono text-mono-sm tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant">
          Card {index + 1} of {block.cards.length}
        </span>
      </div>

      <AnimatePresence mode="wait">
        <motion.article
          key={index}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.18 }}
          className="flex flex-col gap-5 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-6"
        >
          <div className="flex flex-col gap-2">
            <span className="font-label text-label-sm uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Prompt
            </span>
            <p className="font-title text-title-lg text-light-on-surface dark:text-dark-on-surface">{card.front}</p>
          </div>

          <AnimatePresence initial={false}>
            {revealed && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: "auto" }}
                exit={{ opacity: 0, height: 0 }}
                className="overflow-hidden"
              >
                <div className="flex flex-col gap-2 border-t border-light-outline-variant dark:border-dark-outline-variant pt-4">
                  <span className="font-label text-label-sm uppercase tracking-wider text-light-primary dark:text-dark-primary">
                    Answer
                  </span>
                  <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {card.back}
                  </p>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-light-outline-variant dark:border-dark-outline-variant pt-2">
            <button
              type="button"
              onClick={() => setRevealed((value) => !value)}
              className="inline-flex items-center gap-1.5 rounded bg-light-surface-container-low dark:bg-dark-surface-container px-3 py-1.5 text-light-on-surface dark:text-dark-on-surface border border-light-outline-variant dark:border-dark-outline-variant hover:border-light-primary dark:hover:border-dark-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent transition-colors duration-state-change"
            >
              <Icon name="flip" className="text-[16px]" />
              <span className="font-label text-label-md">{revealed ? "Hide answer" : "Reveal answer"}</span>
            </button>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => record(false)}
                className="rounded px-3 py-1.5 text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container-low dark:hover:bg-dark-surface-container transition-colors duration-state-change"
              >
                <span className="font-label text-label-md">Needs review</span>
              </button>
              <button
                type="button"
                onClick={() => record(true)}
                className="rounded bg-light-success-container dark:bg-dark-success-container px-3 py-1.5 text-light-on-success-container dark:text-dark-on-success-container hover:opacity-90 transition-opacity duration-state-change"
              >
                <span className="font-label text-label-md">Mark mastered</span>
              </button>
            </div>
          </footer>
        </motion.article>
      </AnimatePresence>
    </section>
  );
}
