"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Icon } from "@/components/ui/icon";
import { useToast } from "@/components/providers/app-providers";

export function AuthForm() {
  const router = useRouter();
  const { toast } = useToast();
  const inputRef = useRef<HTMLInputElement>(null);
  const [loading, setLoading] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    // Read the live DOM value (not React state) so autofill always works.
    const clean = (inputRef.current?.value ?? "").trim();
    if (!clean) {
      toast("Enter your name to continue.", "error");
      inputRef.current?.focus();
      return;
    }
    setLoading(true);
    try {
      const response = await fetch("/api/auth/name", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: clean }),
      });
      const payload = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) throw new Error(payload.error ?? "Could not start your session.");
      router.push("/chat");
      router.refresh();
    } catch (error) {
      toast(error instanceof Error ? error.message : "Could not start your session.", "error");
      setLoading(false);
    }
  }

  return (
    <div className="flex w-full max-w-[380px] flex-col gap-6 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-low p-7">
      <div className="flex flex-col gap-2">
        <h1 className="font-headline text-headline-md text-light-on-surface dark:text-dark-on-surface">
          Enter your name to begin
        </h1>
        <p className="font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
          No email or password needed. Your workspace, memory and progress are created automatically.
        </p>
      </div>

      <form onSubmit={submit} className="flex flex-col gap-3">
        <label className="flex flex-col gap-1.5">
          <span className="font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant">
            What should we call you?
          </span>
          <input
            ref={inputRef}
            defaultValue=""
            maxLength={40}
            autoFocus
            placeholder="Your name"
            className="rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-background dark:bg-dark-background px-3 py-2 font-body text-body-md text-light-on-surface dark:text-dark-on-surface placeholder:text-light-on-surface-variant dark:placeholder:text-dark-on-surface-variant focus:outline-none focus:ring-2 focus:ring-accent"
          />
        </label>
        <Button type="submit" disabled={loading} className="mt-2 w-full">
          <Icon name={loading ? "progress_activity" : "arrow_forward"} className={loading ? "animate-spin text-[17px]" : "text-[17px]"} />
          {loading ? "Starting workspace…" : "Continue"}
        </Button>
      </form>
    </div>
  );
}
