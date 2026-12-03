"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Icon } from "@/components/ui/icon";
import { useToast } from "@/components/providers/app-providers";
import { formatDate } from "@/lib/utils";
import type { Conversation, ProgressSnapshot } from "@/lib/types";

const axis = {
  tick: { fill: "var(--ms-outline)", fontSize: 11, fontFamily: "Source Code Pro, monospace" },
  axisLine: false,
  tickLine: false,
};

function StatCard({ label, value, hint, icon }: { label: string; value: string; hint: string; icon: string }) {
  return (
    <div className="flex flex-col gap-2 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-4">
      <div className="flex items-center gap-2">
        <Icon name={icon} className="text-[17px] text-light-primary dark:text-dark-primary" />
        <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">{label}</span>
      </div>
      <span className="font-mono text-headline-md tabular-nums text-light-on-surface dark:text-dark-on-surface">{value}</span>
      <span className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">{hint}</span>
    </div>
  );
}

export function ProgressDashboard({ snapshot }: { snapshot: ProgressSnapshot }) {
  const router = useRouter();
  const { toast } = useToast();
  const [starting, setStarting] = useState(false);

  const average = snapshot.topicMastery.length
    ? Math.round(snapshot.topicMastery.reduce((sum, item) => sum + item.score, 0) / snapshot.topicMastery.length)
    : 0;
  const weak = snapshot.topicMastery.filter((item) => item.score < 70).slice(0, 4);
  const trend = snapshot.events
    .filter((event) => typeof event.score === "number")
    .slice(-20)
    .map((event, index) => ({
      step: index + 1,
      date: formatDate(event.createdAt),
      topic: event.topic,
      score: event.score as number,
    }));

  async function practice(topic: string) {
    if (starting) return;
    setStarting(true);
    try {
      const response = await fetch("/api/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: `Practice: ${topic}` }),
      });
      const data = (await response.json()) as { conversation: Conversation };
      router.push(`/chat/${data.conversation.id}?q=${encodeURIComponent(`Quiz me on ${topic} and explain what I keep getting wrong`)}`);
      router.refresh();
    } catch {
      toast("Could not start a practice session.", "error");
      setStarting(false);
    }
  }

  return (
    <main className="mx-auto flex w-full max-w-[980px] flex-1 flex-col gap-10 px-6 py-10">
      <section className="flex flex-col gap-3">
        <span className="font-mono text-mono-sm text-light-primary dark:text-dark-primary">LEARNING PROGRESS</span>
        <h2 className="font-headline text-headline-lg text-light-on-surface dark:text-dark-on-surface">Your learning, measured</h2>
        <p className="max-w-[620px] font-body text-body-lg text-light-on-surface-variant dark:text-dark-on-surface-variant">
          Mastery, accuracy and the topics that need another pass — drawn from every concept check and flashcard you have completed.
        </p>
      </section>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Avg. mastery" value={`${average}%`} hint="Across all topics" icon="monitoring" />
        <StatCard label="Accuracy" value={`${snapshot.accuracy}%`} hint={`${snapshot.answered} answers`} icon="task_alt" />
        <StatCard label="Assessments" value={`${snapshot.assessments.length}`} hint="Summaries generated" icon="summarize" />
        <StatCard label="Study streak" value={`${snapshot.streak}d`} hint="Consecutive days" icon="local_fire_department" />
      </div>

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <section className="flex flex-col gap-4 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-5">
          <div className="flex flex-col gap-1">
            <h3 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">Mastery trend</h3>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Recent assessment scores</p>
          </div>
          <div className="h-[220px]">
            {trend.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trend} margin={{ top: 8, right: 8, left: -22, bottom: 0 }}>
                  <defs>
                    <linearGradient id="progressGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--ms-primary)" stopOpacity={0.34} />
                      <stop offset="100%" stopColor="var(--ms-primary)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--ms-grid)" vertical={false} />
                  <XAxis dataKey="step" {...axis} />
                  <YAxis domain={[0, 100]} {...axis} />
                  <Tooltip
                    contentStyle={{ background: "var(--ms-surface)", border: "1px solid var(--ms-grid)", borderRadius: 8, fontSize: 12 }}
                  />
                  <Area type="monotone" dataKey="score" name="Score" stroke="var(--ms-primary)" strokeWidth={2} fill="url(#progressGradient)" />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                No scores recorded yet.
              </div>
            )}
          </div>
        </section>

        <section className="flex flex-col gap-4 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-5">
          <div className="flex flex-col gap-1">
            <h3 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">Topic mastery</h3>
            <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Strongest to weakest</p>
          </div>
          <div className="h-[220px]">
            {snapshot.topicMastery.length ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={snapshot.topicMastery.slice(0, 8)} layout="vertical" margin={{ top: 4, right: 16, left: 48, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--ms-grid)" horizontal={false} />
                  <XAxis type="number" domain={[0, 100]} {...axis} />
                  <YAxis type="category" dataKey="topic" width={120} {...axis} tick={{ fill: "var(--ms-outline)", fontSize: 10 }} />
                  <Tooltip cursor={{ fill: "var(--ms-grid)", opacity: 0.3 }} contentStyle={{ background: "var(--ms-surface)", border: "1px solid var(--ms-grid)", borderRadius: 8, fontSize: 12 }} />
                  <Bar dataKey="score" name="Mastery" fill="var(--ms-primary)" radius={[0, 3, 3, 0]} />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="flex h-full items-center justify-center font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                No topics tracked yet.
              </div>
            )}
          </div>
        </section>
      </div>

      <section className="flex flex-col gap-4">
        <div className="flex items-center justify-between gap-2">
          <h3 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">Weak areas</h3>
          <Link href="/summary" className="font-label text-label-md text-light-primary dark:text-dark-primary hover:opacity-80">
            Generate assessment →
          </Link>
        </div>
        {weak.length ? (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {weak.map((item) => (
              <div
                key={item.topic}
                className="flex items-center justify-between gap-3 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low px-4 py-3"
              >
                <div className="flex min-w-0 flex-col gap-1">
                  <span className="truncate font-title text-title-md text-light-on-surface dark:text-dark-on-surface">{item.topic}</span>
                  <span className="font-mono text-mono-sm text-light-warning dark:text-dark-warning">
                    {item.score}% · {item.attempts} attempts
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => void practice(item.topic)}
                  disabled={starting}
                  className="shrink-0 rounded bg-light-surface-container dark:bg-dark-surface-container px-2.5 py-1.5 font-label text-label-md text-light-on-surface dark:text-dark-on-surface hover:border-light-primary dark:hover:border-dark-primary disabled:opacity-60"
                >
                  Practice
                </button>
              </div>
            ))}
          </div>
        ) : (
          <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
            No weak areas detected yet. Keep taking concept checks to build a clearer picture.
          </p>
        )}
      </section>

      <section className="flex flex-col gap-3">
        <h3 className="font-headline text-headline-sm text-light-on-surface dark:text-dark-on-surface">Recent activity</h3>
        <div className="overflow-x-auto rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low">
          <table className="w-full min-w-[520px] border-collapse text-left">
            <thead>
              <tr className="border-b border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container">
                <th className="px-4 py-2.5 font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">Topic</th>
                <th className="px-4 py-2.5 font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">Event</th>
                <th className="px-4 py-2.5 font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">Result</th>
                <th className="px-4 py-2.5 font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">When</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-light-outline-variant dark:divide-dark-outline-variant">
              {snapshot.events.slice(-12).reverse().map((event) => (
                <tr key={event.id}>
                  <td className="px-4 py-3 font-body text-body-md text-light-on-surface dark:text-dark-on-surface">{event.topic}</td>
                  <td className="px-4 py-3 font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {event.eventType.replace("_", " ")}
                  </td>
                  <td className="px-4 py-3 font-mono text-mono-sm">
                    {typeof event.correct === "boolean" ? (
                      <span className={event.correct ? "text-light-success dark:text-dark-success" : "text-light-error dark:text-dark-error"}>
                        {event.correct ? "Correct" : "Review"}
                      </span>
                    ) : (
                      <span className="text-light-on-surface-variant dark:text-dark-on-surface-variant">{event.score ?? "—"}%</span>
                    )}
                  </td>
                  <td className="px-4 py-3 font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    {formatDate(event.createdAt)}
                  </td>
                </tr>
              ))}
              {!snapshot.events.length && (
                <tr>
                  <td colSpan={4} className="px-4 py-8 text-center font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                    No activity recorded yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}
