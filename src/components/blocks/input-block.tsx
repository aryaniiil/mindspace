"use client";

import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import type { z } from "zod";
import type { BlockSchema } from "@/lib/ai/schemas";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";

type InputBlockData = Extract<z.infer<typeof BlockSchema>, { type: "input" }>;

export function InputBlock({ block, topic }: { block: InputBlockData; topic: string }) {
  const [value, setValue] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const keywords = (block.expected ?? "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((word) => word.length > 3);
  const correct =
    keywords.length === 0 ||
    keywords.some((word) => value.toLowerCase().includes(word));

  function submit() {
    if (!value.trim() || submitted) return;
    setSubmitted(true);
    void fetch("/api/progress", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        topic,
        eventType: "mcq",
        correct,
        score: correct ? 100 : 50,
        metadata: { source: "free-response input" },
      }),
    }).catch(() => {});
  }

  return (
    <section className="flex flex-col gap-4">
      <div className="flex items-center gap-2">
        <Icon name="edit_note" className="text-[18px] text-light-primary dark:text-dark-primary" />
        <h3 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">Your turn</h3>
      </div>
      <p className="font-body text-body-lg text-light-on-surface dark:text-dark-on-surface">{block.prompt}</p>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input
          value={value}
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter") submit();
          }}
          disabled={submitted}
          placeholder={block.placeholder ?? "Your answer…"}
          className="min-w-0 flex-1 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low px-3.5 py-2 font-body text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant dark:placeholder:text-dark-on-surface-variant focus:outline-none focus:ring-2 focus:ring-accent disabled:opacity-60"
        />
        <Button onClick={submit} disabled={submitted || !value.trim()} size="sm">
          Check answer
        </Button>
      </div>
      <AnimatePresence>
        {submitted && (
          <motion.p
            initial={{ opacity: 0, y: 4 }}
            animate={{ opacity: 1, y: 0 }}
            className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant"
          >
            <span className={correct ? "text-light-success dark:text-dark-success" : "text-light-warning dark:text-dark-warning"}>
              {correct ? "Good reasoning. " : "Worth revisiting. "}
            </span>
            {block.explanation}
          </motion.p>
        )}
      </AnimatePresence>
    </section>
  );
}
