import "server-only";

import { demoMode } from "@/lib/env";
import { demoStore } from "@/lib/data/demo-store";
import { localStore } from "@/lib/data/local-store";
import { supabaseStore } from "@/lib/data/supabase-store";
import type { DataStore } from "@/lib/data/store";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";

let resolved: DataStore | null = null;

async function resolveStore(): Promise<DataStore> {
  if (resolved) return resolved;
  if (demoMode) {
    resolved = demoStore;
    return resolved;
  }

  try {
    const db = createAdminClient() ?? (await createClient());
    const { error } = await db.from("conversations").select("id").limit(1);
    const code = (error as { code?: string } | null)?.code;
    if (code !== "PGRST205") {
      resolved = supabaseStore;
      return resolved;
    }
  } catch {
    resolved = supabaseStore;
    return resolved;
  }

  console.warn(
    "[MINDSPACE] Supabase tables are missing — using the local file store. " +
      "Run supabase/migrations/0001_init.sql and restart the server to persist data in Supabase.",
  );
  resolved = localStore;
  return resolved;
}

/**
 * Runs a store operation, healing automatically if the Supabase schema is
 * (temporarily) unavailable: the cached decision is dropped and the call is
 * retried against the freshly resolved backend.
 */
async function withStore<T>(fn: (store: DataStore) => Promise<T>): Promise<T> {
  try {
    return await fn(await resolveStore());
  } catch (error) {
    const code = (error as { code?: string } | null)?.code;
    if (code === "PGRST205" || code === "PGRST206") {
      resolved = null;
      console.warn("[MINDSPACE] Supabase schema unavailable mid-request — retrying with fallback store.");
      return fn(await resolveStore());
    }
    throw error;
  }
}

/**
 * Async-resolving facade: the right store is chosen based on whether the
 * Supabase schema has been applied. All callers use the same synchronous API.
 */
export const store: DataStore = {
  listConversations: (...args) => withStore((store) => store.listConversations(...args)),
  getConversation: (...args) => withStore((store) => store.getConversation(...args)),
  createConversation: (...args) => withStore((store) => store.createConversation(...args)),
  updateConversation: (...args) => withStore((store) => store.updateConversation(...args)),
  deleteConversation: (...args) => withStore((store) => store.deleteConversation(...args)),
  listMessages: (...args) => withStore((store) => store.listMessages(...args)),
  addMessage: (...args) => withStore((store) => store.addMessage(...args)),
  countUserPrompts: (...args) => withStore((store) => store.countUserPrompts(...args)),
  listMemory: (...args) => withStore((store) => store.listMemory(...args)),
  saveMemory: (...args) => withStore((store) => store.saveMemory(...args)),
  deleteMemory: (...args) => withStore((store) => store.deleteMemory(...args)),
  addProgress: (...args) => withStore((store) => store.addProgress(...args)),
  listProgress: (...args) => withStore((store) => store.listProgress(...args)),
  addAssessment: (...args) => withStore((store) => store.addAssessment(...args)),
  listAssessments: (...args) => withStore((store) => store.listAssessments(...args)),
};

export type { DataStore };
