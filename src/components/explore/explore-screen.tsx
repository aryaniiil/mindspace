"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "framer-motion";
import { Icon } from "@/components/ui/icon";
import { useToast } from "@/components/providers/app-providers";
import { titleFromPrompt } from "@/lib/utils";
import type { Conversation } from "@/lib/types";

const collections = [
  {
    icon: "hub",
    title: "Systems Architecture",
    description: "Memory hierarchies, caching, attention internals and the cost of moving data.",
    prompts: ["Why does KV caching change transformer inference?", "Explain CPU cache coherence with a diagram"],
  },
  {
    icon: "account_tree",
    title: "Distributed Systems",
    description: "Consensus, replication and the trade-offs behind correctness guarantees.",
    prompts: ["How does Raft guarantee leader completeness?", "Compare Paxos and Raft safety rules"],
  },
  {
    icon: "query_stats",
    title: "Statistics & Probability",
    description: "Build intuition for uncertainty with worked examples and interactive checks.",
    prompts: ["Explain Bayesian updating with priors", "When does the central limit theorem fail?"],
  },
  {
    icon: "database",
    title: "Databases",
    description: "Indexes, page layouts, transactions and the shape of query execution.",
    prompts: ["Walk me through a B-tree page split", "How do write-ahead logs guarantee durability?"],
  },
  {
    icon: "code",
    title: "Algorithms & Code",
    description: "Derivations, implementations and complexity curves you can inspect.",
    prompts: ["Show me Dijkstra's algorithm in Python", "Why is binary search O(log n)?"],
  },
];

export function ExploreScreen() {
  const router = useRouter();
  const { toast } = useToast();
  const [loading, setLoading] = useState<string | null>(null);

  async function start(prompt: string) {
    if (loading) return;
    setLoading(prompt);
    try {
      const response = await fetch("/api/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: titleFromPrompt(prompt) }),
      });
      if (!response.ok) throw new Error("Could not start a session.");
      const data = (await response.json()) as { conversation: Conversation };
      router.push(`/chat/${data.conversation.id}?q=${encodeURIComponent(prompt)}`);
      router.refresh();
    } catch (error) {
      toast(error instanceof Error ? error.message : "Could not start a session.", "error");
      setLoading(null);
    }
  }

  return (
    <main className="mx-auto flex w-full max-w-[980px] flex-1 flex-col gap-8 px-6 py-10">
      <section className="flex flex-col gap-3">
        <span className="font-mono text-mono-sm text-light-primary dark:text-dark-primary">EXPLORE</span>
        <h2 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
          Pick a direction, or bring your own topic
        </h2>
        <p className="max-w-[620px] font-body text-body-lg text-light-on-surface-variant dark:text-dark-on-surface-variant">
          Every session adapts: MINDSPACE chooses charts, diagrams, tables, code and concept checks based on what the concept
          needs. Start from a suggested prompt below or type anything in the composer.
        </p>
      </section>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {collections.map((collection, index) => (
          <motion.article
            key={collection.title}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.22, delay: index * 0.04 }}
            className="flex flex-col gap-4 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-5"
          >
            <div className="flex items-center gap-2.5">
              <span className="flex h-8 w-8 items-center justify-center rounded bg-light-primary-container dark:bg-dark-primary-container">
                <Icon name={collection.icon} className="text-[18px] text-light-primary dark:text-dark-primary" />
              </span>
              <h3 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">
                {collection.title}
              </h3>
            </div>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              {collection.description}
            </p>
            <div className="mt-auto flex flex-col gap-2 border-t border-light-outline-variant dark:border-dark-outline-variant pt-3">
              {collection.prompts.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => void start(prompt)}
                  disabled={loading !== null}
                  className="flex items-center justify-between gap-2 rounded px-2 py-1.5 text-left font-body text-body-sm text-light-on-surface dark:text-dark-on-surface hover:bg-light-surface-container dark:hover:bg-dark-surface-container disabled:opacity-60"
                >
                  <span className="truncate">{prompt}</span>
                  <Icon
                    name={loading === prompt ? "progress_activity" : "arrow_forward"}
                    className={loading === prompt ? "animate-spin shrink-0 text-[16px]" : "shrink-0 text-[16px] text-light-primary dark:text-dark-primary"}
                  />
                </button>
              ))}
            </div>
          </motion.article>
        ))}
      </div>
    </main>
  );
}
