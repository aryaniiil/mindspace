"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { Skeleton } from "@/components/ui/card";
import { useToast } from "@/components/providers/app-providers";
import type { AssessmentRecord } from "@/lib/types";
import type { MemoryProposal } from "@/lib/ai/schemas";

export function SummaryScreen({ conversationId, autoGenerate }: { conversationId?: string; autoGenerate: boolean }) {
  const { toast } = useToast();
  const [assessment, setAssessment] = useState<AssessmentRecord | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [proposals, setProposals] = useState<MemoryProposal[]>([]);
  const [deciding, setDeciding] = useState<number | null>(null);
  const started = autoGenerate;
  const generated = useRef(false);

  const generate = useCallback(async () => {
    if (loading) return;
    generated.current = true;
    setLoading(true);
    setError(null);
    try {
      const response = await fetch("/api/summary", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(conversationId ? { conversationId } : {}),
      });
      if (!response.ok) throw new Error("Could not generate the assessment.");
      const data = (await response.json()) as { assessment: AssessmentRecord };
      setAssessment(data.assessment);
      setProposals(data.assessment.proposedUpdates ?? []);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not generate the assessment.");
    } finally {
      setLoading(false);
    }
  }, [conversationId, loading]);

  useEffect(() => {
    if (started && !assessment && !loading && !generated.current) void generate();
  }, [started, assessment, loading, generate]);

  async function decide(index: number, action: "approve" | "reject") {
    const proposal = proposals[index];
    if (!proposal || !proposal.key.trim() || !proposal.value.trim()) {
      toast("A memory update needs both a key and a value.", "error");
      return;
    }
    setDeciding(index);
    try {
      const response = await fetch("/api/memory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, proposals: [{ ...proposal, key: proposal.key.trim(), value: proposal.value.trim() }] }),
      });
      if (!response.ok) throw new Error("Could not update memory.");
      setProposals((current) => current.filter((_, itemIndex) => itemIndex !== index));
      toast(action === "approve" ? "Memory update approved and saved." : "Memory update rejected.", "success");
    } catch (caught) {
      toast(caught instanceof Error ? caught.message : "Could not update memory.", "error");
    } finally {
      setDeciding(null);
    }
  }

  return (
    <main className="mx-auto flex w-full max-w-[820px] flex-1 flex-col gap-8 px-6 py-10">
      <section className="flex flex-col gap-3">
        <span className="font-mono text-mono-sm text-light-primary dark:text-dark-primary">LEARNING SUMMARY</span>
        <h2 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">
          What you understand, and what comes next
        </h2>
        <p className="max-w-[620px] font-body text-body-lg text-light-on-surface-variant dark:text-dark-on-surface-variant">
          MINDSPACE reviews your conversation, quiz answers and progress, then proposes memory updates you can review before they are saved.
        </p>
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <Button onClick={() => void generate()} disabled={loading}>
            <Icon name={loading ? "progress_activity" : "summarize"} className={loading ? "animate-spin text-[17px]" : "text-[17px]"} />
            {assessment ? "Regenerate assessment" : "Generate assessment"}
          </Button>
          <span className="font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Based on {conversationId ? "this session" : "all sessions"}
          </span>
        </div>
      </section>

      {error && (
        <div className="flex items-start gap-2 rounded-md border border-light-error dark:border-dark-error bg-light-error-container dark:bg-dark-error-container p-4">
          <Icon name="error" className="mt-0.5 text-[18px] text-light-error dark:text-dark-error" />
          <span className="font-body text-body-sm text-light-on-error-container dark:text-dark-on-error-container">{error}</span>
        </div>
      )}

      {loading && (
        <div className="flex flex-col gap-4">
          <Skeleton className="h-24 w-full" />
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Skeleton className="h-40" />
            <Skeleton className="h-40" />
          </div>
          <Skeleton className="h-56 w-full" />
        </div>
      )}

      {!loading && !assessment && !error && (
        <div className="flex flex-col items-start gap-3 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-8">
          <span className="flex h-10 w-10 items-center justify-center rounded bg-light-primary-container dark:bg-dark-primary-container">
            <Icon name="summarize" className="text-[20px] text-light-primary dark:text-dark-primary" />
          </span>
          <p className="font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            No assessment yet. Generate one to see strengths, weak areas, recommended next steps and proposed memory changes.
          </p>
        </div>
      )}

      {assessment && !loading && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="flex flex-col gap-8">
          <section className="flex flex-col gap-3 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-6">
            <h3 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">{assessment.headline}</h3>
            <p className="font-body text-body-lg text-light-on-surface-variant dark:text-dark-on-surface-variant">{assessment.understanding}</p>
          </section>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <ListCard
              title="Strengths"
              icon="trending_up"
              tone="success"
              items={assessment.strengths}
            />
            <ListCard title="Weaknesses" icon="trending_down" tone="warning" items={assessment.weaknesses} />
          </div>

          <section className="flex flex-col gap-3">
            <h3 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">Recommended next steps</h3>
            <ol className="flex flex-col gap-2">
              {assessment.nextSteps.map((step, index) => (
                <li
                  key={index}
                  className="flex items-start gap-3 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low px-4 py-3"
                >
                  <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-light-primary-container dark:bg-dark-primary-container font-mono text-mono-sm text-light-on-primary-container dark:text-dark-on-primary-container">
                    {index + 1}
                  </span>
                  <span className="font-body text-body-md text-light-on-surface dark:text-dark-on-surface">{step}</span>
                </li>
              ))}
            </ol>
          </section>

          {assessment.mastery.length > 0 && (
            <section className="flex flex-col gap-3">
              <h3 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">Topic mastery</h3>
              <div className="flex flex-col gap-3 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-5">
                {assessment.mastery.map((item) => (
                  <div key={item.topic} className="flex flex-col gap-1.5">
                    <div className="flex items-center justify-between gap-3">
                      <span className="font-body text-body-sm text-light-on-surface dark:text-dark-on-surface">{item.topic}</span>
                      <span className="font-mono text-mono-sm tabular-nums text-light-primary dark:text-dark-primary">{item.score}%</span>
                    </div>
                    <div className="h-1.5 overflow-hidden rounded-full bg-light-surface-container dark:bg-dark-surface-container">
                      <div className="h-full rounded-full bg-light-primary dark:bg-dark-primary" style={{ width: `${item.score}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          <section className="flex flex-col gap-3">
            <div className="flex items-center gap-2">
              <Icon name="psychology" className="text-[18px] text-light-primary dark:text-dark-primary" />
              <h3 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">Proposed memory updates</h3>
            </div>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
              Edit anything you disagree with. Nothing is saved until you approve it.
            </p>
            {proposals.length ? (
              <div className="flex flex-col gap-3">
                {proposals.map((proposal, index) => (
                  <div
                    key={index}
                    className="flex flex-col gap-3 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-4"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-sm bg-light-primary-container dark:bg-dark-primary-container px-1.5 py-0.5 font-label text-label-sm text-light-on-primary-container dark:text-dark-on-primary-container">
                        {proposal.category}
                      </span>
                      {proposal.reason && (
                        <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          {proposal.reason}
                        </span>
                      )}
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-[1fr_2fr_auto]">
                      <input
                        value={proposal.key}
                        onChange={(event) =>
                          setProposals((current) => current.map((item, i) => (i === index ? { ...item, key: event.target.value } : item)))
                        }
                        aria-label="Memory key"
                        className="min-w-0 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-background px-3 py-2 font-mono text-mono-sm focus:outline-none focus:ring-2 focus:ring-accent"
                      />
                      <input
                        value={proposal.value}
                        onChange={(event) =>
                          setProposals((current) => current.map((item, i) => (i === index ? { ...item, value: event.target.value } : item)))
                        }
                        aria-label="Memory value"
                        className="min-w-0 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-background px-3 py-2 font-body text-body-md focus:outline-none focus:ring-2 focus:ring-accent"
                      />
                      <input
                        type="number"
                        min={1}
                        max={10}
                        value={proposal.importance}
                        onChange={(event) =>
                          setProposals((current) =>
                            current.map((item, i) =>
                              i === index ? { ...item, importance: Math.max(1, Math.min(10, Number(event.target.value) || 1)) } : item,
                            ),
                          )
                        }
                        aria-label="Importance"
                        className="w-20 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-background px-2 py-2 font-mono text-mono-sm focus:outline-none focus:ring-2 focus:ring-accent"
                      />
                    </div>
                    <div className="flex items-center gap-2 border-t border-light-outline-variant dark:border-dark-outline-variant pt-3">
                      <Button size="sm" variant="success" onClick={() => void decide(index, "approve")} disabled={deciding !== null}>
                        <Icon name="check" className="text-[15px]" /> Approve
                      </Button>
                      <Button size="sm" variant="ghost" onClick={() => void decide(index, "reject")} disabled={deciding !== null}>
                        Reject
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                All proposed updates have been reviewed.
              </p>
            )}
          </section>
        </motion.div>
      )}
    </main>
  );
}

function ListCard({
  title,
  icon,
  tone,
  items,
}: {
  title: string;
  icon: string;
  tone: "success" | "warning";
  items: string[];
}) {
  return (
    <section className="flex flex-col gap-3 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-5">
      <div className="flex items-center gap-2">
        <Icon
          name={icon}
          className={`text-[18px] ${tone === "success" ? "text-light-success dark:text-dark-success" : "text-light-warning dark:text-dark-warning"}`}
        />
        <h3 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">{title}</h3>
      </div>
      <ul className="flex flex-col gap-2">
        {items.map((item, index) => (
          <li key={index} className="flex items-start gap-2 font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            <span className="mt-1.5 h-1 w-1 shrink-0 rounded-full bg-current" />
            {item}
          </li>
        ))}
      </ul>
    </section>
  );
}
