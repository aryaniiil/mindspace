"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { BlockRenderer } from "@/components/blocks/block-renderer";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { Icon } from "@/components/ui/icon";
import { useToast } from "@/components/providers/app-providers";
import { cn, liveProse } from "@/lib/utils";
import type { ChatMode, Conversation, Message, StreamEvent } from "@/lib/types";

const MODES: { id: ChatMode; label: string }[] = [
  { id: "explain", label: "Explain" },
  { id: "quiz", label: "Quiz" },
  { id: "code", label: "Code" },
];

export function ChatWorkspace({
  conversation,
  initialMessages,
  suggestedPrompt,
  remainingPrompts,
}: {
  conversation: Conversation;
  initialMessages: Message[];
  suggestedPrompt?: string;
  remainingPrompts: number;
}) {
  const router = useRouter();
  const { toast } = useToast();
  const [messages, setMessages] = useState<Message[]>(initialMessages);
  const [input, setInput] = useState("");
  const [mode, setMode] = useState<ChatMode>("explain");
  const [composing, setComposing] = useState(false);
  const [statusText, setStatusText] = useState("");
  const [liveText, setLiveText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [hasMemoryHints, setHasMemoryHints] = useState(false);
  const [remaining, setRemaining] = useState(remainingPrompts);
  const abortRef = useRef<AbortController | null>(null);
  const autoloaded = useRef(false);
  const bottomRef = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    // Only scroll when a new message arrives — scrolling on every streamed token is janky.
    bottomRef.current?.scrollIntoView({ behavior: "auto", block: "end" });
  }, [messages.length]);

  const send = useCallback(
    async (override?: string) => {
      const text = (override ?? input).trim();
      if (!text || composing) return;
      if (remaining <= 0) {
        setError("You've used all 20 prompts in this workspace.");
        return;
      }

      setInput("");
      setError(null);
      setComposing(true);
      setLiveText("");
      setStatusText("Reading your learning context");
      const controller = new AbortController();
      abortRef.current = controller;

      try {
        const response = await fetch("/api/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ conversationId: conversation.id, message: text, mode }),
          signal: controller.signal,
        });
        if (!response.ok || !response.body) {
          const payload = (await response.json().catch(() => ({}))) as { error?: string };
          throw new Error(payload.error ?? "Could not reach the learning engine.");
        }

        const reader = response.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";
        let raw = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          let boundary = buffer.indexOf("\n\n");
          while (boundary !== -1) {
            const block = buffer.slice(0, boundary);
            buffer = buffer.slice(boundary + 2);
            boundary = buffer.indexOf("\n\n");

            const eventName = block.split("\n").find((line) => line.startsWith("event:"))?.slice(6).trim();
            const dataLine = block.split("\n").find((line) => line.startsWith("data:"))?.slice(5).trim();
            if (!eventName || !dataLine) continue;

            let payload: StreamEvent;
            try {
              payload = JSON.parse(dataLine) as StreamEvent;
            } catch {
              continue;
            }

            switch (payload.type) {
              case "meta":
                setRemaining((current) => Math.max(0, current - 1));
                setMessages((current) =>
                  current.some((message) => message.id === payload.userMessage.id)
                    ? current
                    : [...current, payload.userMessage],
                );
                break;
              case "delta":
                raw += payload.text;
                setLiveText(liveProse(raw));
                break;
              case "status":
                setStatusText(payload.text);
                break;
              case "result":
                setMessages((current) => [...current, payload.message]);
                setLiveText("");
                if (payload.memoryHints.length) setHasMemoryHints(true);
                // Refresh after the store write so the sidebar/header show the final title and mastery.
                setTimeout(() => router.refresh(), 120);
                break;
              case "error":
                setError(payload.message);
                break;
              case "done":
                break;
            }
          }
        }
      } catch (caught) {
        if (!controller.signal.aborted) {
          setError(caught instanceof Error ? caught.message : "Something went wrong.");
        }
      } finally {
        if (abortRef.current === controller) abortRef.current = null;
        setComposing(false);
        setLiveText("");
      }
    },
    [composing, input, mode, conversation.id, router, remaining],
  );

  useEffect(() => {
    if (suggestedPrompt && !autoloaded.current && messages.length === 0) {
      autoloaded.current = true;
      void send(suggestedPrompt);
    }
  }, [suggestedPrompt, messages.length, send]);

  async function attachFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > 200_000) {
      toast("File is too large — use something under 200 KB.", "error");
      return;
    }
    const text = await file.text();
    setInput((current) => `${current}${current ? "\n\n" : ""}${text.slice(0, 2000)}`);
    toast(`${file.name} added to the composer.`, "success");
    event.target.value = "";
  }

  const topic = conversation.title;

  return (
    <>
    <main className="mx-auto flex w-full max-w-[740px] flex-1 flex-col gap-10 px-6 pt-10 pb-52">
      {!messages.length && !composing && (
        <section className="flex flex-col gap-5">
          <span className="font-mono text-mono-sm text-light-primary dark:text-dark-primary">NEW SESSION</span>
          <h2 className="font-headline text-headline-lg text-balance text-light-on-surface dark:text-dark-on-surface">
            What do you want to understand?
          </h2>
          <p className="font-body text-body-lg text-light-on-surface-variant dark:text-dark-on-surface-variant">
            Enter a topic, ask a question, or request a specific format. MINDSPACE picks the components that explain it best —
            charts, tables, code, diagrams and concept checks.
          </p>
          <div className="flex flex-wrap gap-2">
            {["How does HTTP/3 reduce latency?", "Explain Bayesian priors", "Quiz me on cache coherence"].map((prompt) => (
              <button
                key={prompt}
                type="button"
                onClick={() => void send(prompt)}
                className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low px-3 py-2 font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant hover:border-light-primary dark:hover:border-dark-primary transition-colors duration-state-change"
              >
                {prompt}
              </button>
            ))}
          </div>
        </section>
      )}

      {messages.map((message, index) =>
        message.role === "user" ? (
          <motion.section
            key={message.id}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.2 }}
            className="flex flex-col gap-2"
          >
            <div className="flex items-center gap-2">
              <span className="flex h-5 w-5 items-center justify-center rounded-sm bg-light-surface-container dark:bg-dark-surface-container">
                <Icon name="person" className="text-[13px] text-light-on-surface-variant dark:text-dark-on-surface-variant" />
              </span>
              <span className="font-label text-label-sm uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Your prompt
              </span>
            </div>
            <p className="font-body text-body-lg text-light-on-surface dark:text-dark-on-surface">{message.content}</p>
          </motion.section>
        ) : (
          <div key={message.id} className="flex flex-col gap-10">
            <BlockRenderer blocks={message.blocks} topic={topic} />
            {index === messages.length - 1 && hasMemoryHints && (
              <Link
                href={`/summary?c=${conversation.id}`}
                className="flex items-center gap-2 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container px-3.5 py-2.5 font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant hover:border-light-primary dark:hover:border-dark-primary transition-colors"
              >
                <Icon name="psychology" className="text-[17px] text-light-primary dark:text-dark-primary" />
                New memory suggested — review it in your learning summary
                <Icon name="arrow_forward" className="ml-auto text-[16px]" />
              </Link>
            )}
          </div>
        ),
      )}

      <AnimatePresence>
        {composing && (
          <motion.section
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className="flex flex-col gap-4"
          >
            <div className="flex items-center gap-2">
              <span className="flex h-5 w-5 items-center justify-center rounded-sm bg-light-primary-container dark:bg-dark-primary-container">
                <Icon name="auto_awesome" className="text-[13px] text-light-primary dark:text-dark-primary" />
              </span>
              <span className="font-label text-label-sm uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant">
                MINDSPACE
              </span>
            </div>
            <div className="flex flex-col gap-3 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-5">
              <div className="flex items-center gap-2">
                <Icon name="progress_activity" className="animate-spin text-[17px] text-light-primary dark:text-dark-primary" />
                <span className="font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                  {statusText || "Composing your lesson"}
                </span>
              </div>
              <div className="h-1 overflow-hidden rounded-full bg-light-surface-container dark:bg-dark-surface-container">
                <motion.div
                  className="h-full rounded-full bg-light-primary dark:bg-dark-primary"
                  initial={{ width: "8%" }}
                  animate={{ width: liveText ? "72%" : "36%" }}
                  transition={{ duration: 0.8, ease: "easeOut" }}
                />
              </div>
              {liveText ? (
                <p className="stream-caret text-pretty font-body text-body-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  {liveText}
                </p>
              ) : (
                <div className="flex flex-col gap-2">
                  <div className="h-3 w-4/5 animate-skeleton-pulse rounded bg-light-surface-container dark:bg-dark-surface-container" />
                  <div className="h-3 w-3/5 animate-skeleton-pulse rounded bg-light-surface-container dark:bg-dark-surface-container" />
                </div>
              )}
            </div>
          </motion.section>
        )}
      </AnimatePresence>

      {error && (
        <div className="flex items-start gap-2 rounded-md border border-light-error dark:border-dark-error bg-light-error-container dark:bg-dark-error-container p-4">
          <Icon name="error" className="mt-0.5 text-[18px] text-light-error dark:text-dark-error" />
          <div className="flex flex-col gap-1">
            <span className="font-title text-title-md text-light-on-error-container dark:text-dark-on-error-container">
              Couldn&apos;t complete that response
            </span>
            <span className="font-body text-body-sm text-light-on-error-container dark:text-dark-on-error-container">{error}</span>
          </div>
          <button
            type="button"
            onClick={() => setError(null)}
            aria-label="Dismiss error"
            className="ml-auto rounded p-1 text-light-on-error-container dark:text-dark-on-error-container hover:opacity-70"
          >
            <Icon name="close" className="text-[16px]" />
          </button>
        </div>
      )}

      <div ref={bottomRef} />

    </main>

    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 bg-gradient-to-t from-light-background via-light-background/90 to-transparent px-6 pb-6 pt-8 dark:from-dark-background dark:via-dark-background/90 lg:left-[250px]">
      <div className="mx-auto max-w-[740px] pointer-events-auto">
          <div className="flex flex-col gap-2.5 rounded-xl border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest/85 dark:bg-dark-surface-container-low/85 p-3 shadow-sm backdrop-blur-md">
            <Textarea
              rows={2}
              value={input}
              onChange={(event) => setInput(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === "Enter" && (event.metaKey || event.ctrlKey)) {
                  event.preventDefault();
                  void send();
                }
              }}
              disabled={remaining <= 0}
              placeholder={remaining <= 0 ? "Prompt limit reached — 20 of 20 used." : "Ask a follow-up, request a derivation, or test your understanding..."}
              aria-label="Learning workspace prompt"
            />
            <div className="flex items-center justify-between gap-2 border-t border-light-outline-variant dark:border-dark-outline-variant pt-1">
              <div className="flex items-center gap-1">
                <input ref={fileRef} type="file" accept=".txt,.md,.json,.py,.ts,.js,.csv" className="hidden" onChange={attachFile} />
                <button
                  type="button"
                  onClick={() => fileRef.current?.click()}
                  aria-label="Attach document or code"
                  className="inline-flex h-8 w-8 items-center justify-center rounded text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container hover:text-light-on-surface dark:hover:text-dark-on-surface"
                >
                  <Icon name="attach_file" className="text-[18px]" />
                </button>
                <div className="mx-1 h-4 w-px bg-light-outline-variant dark:bg-dark-outline-variant" aria-hidden="true" />
                {MODES.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setMode(item.id)}
                    aria-pressed={mode === item.id}
                    className={cn(
                      "h-8 rounded px-2.5 font-label text-label-md whitespace-nowrap transition-colors duration-state-change",
                      mode === item.id
                        ? "bg-light-surface-container dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface"
                        : "text-light-on-surface-variant dark:text-dark-on-surface-variant hover:text-light-on-surface dark:hover:text-dark-on-surface",
                    )}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
              <div className="flex shrink-0 items-center gap-2">
                <span className="hidden font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant sm:inline">
                  {remaining}/20 left
                </span>
                <Button size="sm" onClick={() => void send()} disabled={!input.trim() || composing || remaining <= 0} aria-label="Send prompt">
                  <span className="font-label text-label-md">{composing ? "Sending" : remaining <= 0 ? "Limit reached" : "Send"}</span>
                  <Icon name="arrow_upward" className="text-[16px]" />
                </Button>
              </div>
            </div>
        </div>
      </div>
      </div>
    </>
  );
}
