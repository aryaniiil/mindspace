"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { AnimatePresence, motion } from "framer-motion";
import { Icon } from "@/components/ui/icon";
import { Button } from "@/components/ui/button";
import { useTheme, useToast } from "@/components/providers/app-providers";
import { clientDemoMode } from "@/lib/env";
import { createClient } from "@/lib/supabase/client";
import { cn } from "@/lib/utils";
import type { Conversation, User } from "@/lib/types";

const navItems = [
  { href: "/chat", label: "Home", icon: "home" },
  { href: "/explore", label: "Explore", icon: "explore" },
  { href: "/progress", label: "My Progress", icon: "monitoring" },
];

function initials(name: string) {
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export function AppShell({
  user,
  conversations,
  remainingPrompts,
  children,
}: {
  user: User;
  conversations: Conversation[];
  remainingPrompts: number;
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const { toast } = useToast();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [creating, setCreating] = useState(false);

  const activeId = pathname.startsWith("/chat/") ? pathname.split("/")[2] : null;
  const activeConversation = conversations.find((conversation) => conversation.id === activeId);
  const pageLabel =
    pathname.startsWith("/progress")
      ? "Progress"
      : pathname.startsWith("/summary")
        ? "Learning summary"
        : pathname.startsWith("/explore")
          ? "Explore"
          : "Workspace";

  useEffect(() => {
    setSidebarOpen(false);
    setSettingsOpen(false);
  }, [pathname]);

  async function newSession() {
    if (creating) return;
    setCreating(true);
    try {
      const response = await fetch("/api/conversations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: "New session" }),
      });
      if (!response.ok) throw new Error("Could not create a session.");
      const data = (await response.json()) as { conversation: Conversation };
      router.push(`/chat/${data.conversation.id}`);
      router.refresh();
    } catch (error) {
      toast(error instanceof Error ? error.message : "Could not create a session.", "error");
    } finally {
      setCreating(false);
    }
  }

  async function signOut() {
    if (clientDemoMode) {
      toast("Demo workspace — no account to sign out from.", "info");
      return;
    }
    await createClient().auth.signOut();
    router.push("/login");
    router.refresh();
  }

  return (
    <div className="relative flex min-h-screen w-full">
      <div
        id="sidebar-backdrop"
        onClick={() => setSidebarOpen(false)}
        className={cn(
          "fixed inset-0 z-30 bg-light-background/80 dark:bg-dark-background/80 backdrop-blur-sm transition-opacity duration-surface-enter lg:hidden",
          sidebarOpen ? "opacity-100" : "pointer-events-none opacity-0",
        )}
        aria-hidden={!sidebarOpen}
      />

      <aside
        id="app-sidebar"
        className={cn(
          "fixed lg:sticky top-0 left-0 z-40 flex h-screen w-[250px] shrink-0 self-start flex-col justify-between border-r border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-low dark:bg-dark-surface-container-low transition-transform duration-surface-enter ease-surface-enter",
          sidebarOpen ? "translate-x-0" : "-translate-x-full lg:translate-x-0",
        )}
      >
        <div className="flex flex-col gap-4 p-4">
          <div className="flex items-center justify-between gap-2 px-1">
            <Link
              href="/chat"
              className="flex items-center gap-2.5 rounded focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <svg width="20" height="20" viewBox="0 0 20 20" fill="none" aria-hidden="true" className="shrink-0 text-light-primary dark:text-dark-primary">
                <rect x="2" y="2" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.6" />
                <rect x="11" y="2" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.6" strokeOpacity="0.45" />
                <rect x="2" y="11" width="7" height="7" rx="1.5" stroke="currentColor" strokeWidth="1.6" strokeOpacity="0.45" />
                <rect x="11" y="11" width="7" height="7" rx="1.5" fill="currentColor" />
              </svg>
              <span className="font-headline text-title-lg tracking-tight text-light-on-surface dark:text-dark-on-surface">MINDSPACE</span>
            </Link>
            <button
              type="button"
              onClick={() => setSidebarOpen(false)}
              aria-label="Collapse sidebar"
              className="inline-flex h-8 w-8 items-center justify-center rounded text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container lg:hidden"
            >
              <Icon name="close" className="text-[18px]" />
            </button>
          </div>

          <button
            type="button"
            onClick={newSession}
            disabled={creating}
            className="flex w-full items-center justify-between gap-2 rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container px-3 py-2 text-light-on-surface dark:text-dark-on-surface hover:border-light-primary dark:hover:border-dark-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent transition-colors duration-state-change disabled:opacity-60"
          >
            <span className="flex min-w-0 items-center gap-2">
              <Icon name={creating ? "progress_activity" : "add"} className="shrink-0 text-[18px] text-light-primary dark:text-dark-primary" />
              <span className="whitespace-nowrap font-label text-label-lg">New session</span>
            </span>
            <span className="shrink-0 font-mono text-mono-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">N</span>
          </button>

          <nav aria-label="Primary navigation" className="flex flex-col gap-1 pt-1">
            {navItems.map((item) => {
              const active =
                item.href === "/chat"
                  ? pathname.startsWith("/chat")
                  : pathname.startsWith(item.href);
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={cn(
                    "flex items-center gap-2.5 rounded px-2.5 py-1.5 transition-colors duration-state-change",
                    active
                      ? "bg-light-surface-container dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface"
                      : "text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container hover:text-light-on-surface dark:hover:text-dark-on-surface",
                  )}
                >
                  <Icon name={item.icon} className="text-[18px]" />
                  <span className="font-label text-label-lg">{item.label}</span>
                </Link>
              );
            })}
          </nav>

          <div className="my-1 border-t border-light-outline-variant dark:border-dark-outline-variant" />

          <div className="flex flex-col gap-1.5">
            <div className="px-2.5">
              <span className="font-label text-label-sm uppercase tracking-wider text-light-on-surface-variant dark:text-dark-on-surface-variant">
                Recent sessions
              </span>
            </div>
            <ul role="list" className="flex flex-col gap-0.5">
              {conversations.slice(0, 6).map((conversation) => {
                const active = conversation.id === activeId;
                return (
                  <li key={conversation.id}>
                    <Link
                      href={`/chat/${conversation.id}`}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex items-center justify-between gap-2 rounded px-2.5 py-1.5 transition-colors duration-state-change",
                        active
                          ? "border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container dark:bg-dark-surface-container-high text-light-on-surface dark:text-dark-on-surface"
                          : "text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container",
                      )}
                    >
                      <span className="truncate font-body text-body-sm">{conversation.title}</span>
                      {active ? (
                        <span
                          role="status"
                          aria-label="Active session"
                          className="inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-light-primary dark:bg-dark-primary"
                        />
                      ) : (
                        <span className="shrink-0 font-mono text-mono-sm tabular-nums text-light-on-surface-variant dark:text-dark-on-surface-variant">
                          {conversation.mastery}%
                        </span>
                      )}
                    </Link>
                  </li>
                );
              })}
              {!conversations.length && (
                <li className="px-2.5 py-2 font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                  No sessions yet.
                </li>
              )}
            </ul>
          </div>
        </div>

        <div className="relative flex items-center justify-between gap-2 border-t border-light-outline-variant dark:border-dark-outline-variant p-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-high dark:bg-dark-surface-container-high">
              <span className="font-label text-label-md">{initials(user.name)}</span>
            </div>
            <div className="flex min-w-0 flex-col">
              <span className="truncate font-label text-label-md">{user.name}</span>
              <span className="truncate font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">
                {clientDemoMode ? "Demo Workspace" : "Pro Workspace"}
              </span>
            </div>
          </div>
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              onClick={toggleTheme}
              aria-label="Switch color theme"
              title="Toggle light/dark theme"
              className="inline-flex h-8 w-8 items-center justify-center rounded text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <Icon name={theme === "dark" ? "light_mode" : "dark_mode"} className="text-[18px]" />
            </button>
            <button
              type="button"
              onClick={() => setSettingsOpen((open) => !open)}
              aria-label="Workspace settings"
              aria-expanded={settingsOpen}
              className="inline-flex h-8 w-8 items-center justify-center rounded text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <Icon name="settings" className="text-[18px]" />
            </button>
          </div>

          <AnimatePresence>
            {settingsOpen && (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: 6 }}
                className="absolute bottom-14 right-3 z-50 w-44 rounded-md border border-light-outline-variant dark:border-dark-outline-variant bg-light-surface-container-lowest dark:bg-dark-surface-container-high p-1 shadow-lg"
              >
                <button
                  type="button"
                  onClick={signOut}
                  className="flex w-full items-center gap-2 rounded px-2.5 py-2 text-left font-label text-label-md text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container"
                >
                  <Icon name="logout" className="text-[17px]" />
                  Sign out
                </button>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 flex items-center justify-between gap-4 border-b border-light-outline-variant dark:border-dark-outline-variant bg-light-background/80 dark:bg-dark-background/80 px-6 py-3 backdrop-blur-md lg:px-10">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              aria-label="Open sidebar"
              className="inline-flex h-8 w-8 items-center justify-center rounded text-light-on-surface-variant dark:text-dark-on-surface-variant hover:bg-light-surface-container dark:hover:bg-dark-surface-container lg:hidden"
            >
              <Icon name="menu" className="text-[18px]" />
            </button>
            <div className="flex min-w-0 items-center gap-2">
              <span className="hidden whitespace-nowrap font-body text-body-sm text-light-on-surface-variant dark:text-dark-on-surface-variant sm:inline">
                {activeConversation?.module ?? "Learning"}
              </span>
              <span className="hidden text-light-outline dark:text-dark-outline sm:inline" aria-hidden="true">
                /
              </span>
              <h1 className="truncate font-title text-title-md text-light-on-surface dark:text-dark-on-surface">
                {activeConversation?.title ?? pageLabel}
              </h1>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-3">
            <div className="hidden h-8 items-center gap-2 rounded bg-light-surface-container-low dark:bg-dark-surface-container-low px-2.5 sm:flex">
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Mastery</span>
              <span role="status" className="font-mono text-mono-sm tabular-nums text-light-primary dark:text-dark-primary">
                {activeConversation?.mastery ?? 0}%
              </span>
            </div>
            <div className="hidden h-8 items-center gap-2 rounded bg-light-surface-container-low dark:bg-dark-surface-container-low px-2.5 md:flex">
              <span className="font-label text-label-sm text-light-on-surface-variant dark:text-dark-on-surface-variant">Prompts</span>
              <span role="status" className="font-mono text-mono-sm tabular-nums text-light-on-surface dark:text-dark-on-surface">
                {remainingPrompts}/20
              </span>
            </div>
            <Button asChild size="sm">
              <Link href={activeId ? `/summary?c=${activeId}` : "/summary"}>
                <Icon name="summarize" className="text-[16px]" />
                <span className="hidden sm:inline">Generate summary</span>
                <span className="sm:hidden">Summary</span>
              </Link>
            </Button>
          </div>
        </header>

        {children}
      </div>
    </div>
  );
}
