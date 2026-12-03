import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import type { DataStore } from "@/lib/data/store";
import type { Block } from "@/lib/ai/schemas";
import type {
  AssessmentRecord,
  Conversation,
  MemoryEntry,
  Message,
  ProgressEvent,
} from "@/lib/types";

type Row = Record<string, unknown>;

async function getDb(): Promise<SupabaseClient> {
  return (createAdminClient() ?? (await createClient())) as SupabaseClient;
}

function conversation(row: Row): Conversation {
  return {
    id: row.id as string,
    title: row.title as string,
    module: (row.module as string | null) ?? undefined,
    mastery: Number(row.mastery ?? 0),
    summary: (row.summary as string | null) ?? undefined,
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
  };
}

function message(row: Row): Message {
  return {
    id: row.id as string,
    conversationId: row.conversation_id as string,
    role: row.role as Message["role"],
    content: (row.content as string) ?? "",
    blocks: ((row.blocks as Block[] | null) ?? []) as Block[],
    createdAt: row.created_at as string,
  };
}

function memory(row: Row): MemoryEntry {
  return {
    id: row.id as string,
    userId: row.user_id as string,
    category: row.category as MemoryEntry["category"],
    key: row.key as string,
    value: row.value as string,
    importance: Number(row.importance ?? 5),
    status: row.status as MemoryEntry["status"],
    source: (row.source as string | null) ?? undefined,
    createdAt: row.created_at as string,
    updatedAt: row.updated_at as string,
    reason: (row.reason as string | null) ?? undefined,
  };
}

function progress(row: Row): ProgressEvent {
  return {
    id: row.id as string,
    userId: row.user_id as string,
    topic: row.topic as string,
    eventType: row.event_type as ProgressEvent["eventType"],
    correct: row.correct === null || row.correct === undefined ? undefined : Boolean(row.correct),
    score: row.score === null || row.score === undefined ? undefined : Number(row.score),
    metadata: (row.metadata as ProgressEvent["metadata"]) ?? undefined,
    createdAt: row.created_at as string,
  };
}

function assessment(row: Row): AssessmentRecord {
  return {
    id: row.id as string,
    userId: row.user_id as string,
    conversationId: (row.conversation_id as string | null) ?? undefined,
    headline: row.headline as string,
    understanding: row.understanding as string,
    strengths: (row.strengths as string[]) ?? [],
    weaknesses: (row.weaknesses as string[]) ?? [],
    nextSteps: (row.next_steps as string[]) ?? [],
    mastery: (row.mastery as AssessmentRecord["mastery"]) ?? [],
    proposedUpdates: (row.proposed_updates as AssessmentRecord["proposedUpdates"]) ?? [],
    createdAt: row.created_at as string,
  };
}

export const supabaseStore: DataStore = {
  async listConversations(userId) {
    const db = await getDb();
    const { data, error } = await db
      .from("conversations")
      .select("*")
      .eq("user_id", userId)
      .order("updated_at", { ascending: false });
    if (error) throw error;
    return (data ?? []).map((row) => conversation(row as Row));
  },
  async getConversation(userId, id) {
    const db = await getDb();
    const { data, error } = await db
      .from("conversations")
      .select("*")
      .eq("user_id", userId)
      .eq("id", id)
      .maybeSingle();
    if (error) throw error;
    return data ? conversation(data as Row) : null;
  },
  async createConversation(userId, title, module) {
    const db = await getDb();
    const { data, error } = await db
      .from("conversations")
      .insert({ user_id: userId, title, module: module ?? null })
      .select("*")
      .single();
    if (error) throw error;
    return conversation(data as Row);
  },
  async updateConversation(userId, id, patch) {
    const db = await getDb();
    const { data, error } = await db
      .from("conversations")
      .update({ ...patch, updated_at: new Date().toISOString() })
      .eq("user_id", userId)
      .eq("id", id)
      .select("*")
      .maybeSingle();
    if (error) throw error;
    return data ? conversation(data as Row) : null;
  },
  async deleteConversation(userId, id) {
    const db = await getDb();
    const { error } = await db.from("conversations").delete().eq("user_id", userId).eq("id", id);
    if (error) throw error;
  },
  async listMessages(userId, conversationId) {
    const db = await getDb();
    const { data, error } = await db
      .from("messages")
      .select("*")
      .eq("user_id", userId)
      .eq("conversation_id", conversationId)
      .order("created_at", { ascending: true });
    if (error) throw error;
    return (data ?? []).map((row) => message(row as Row));
  },
  async addMessage(userId, entry) {
    const db = await getDb();
    const { data, error } = await db
      .from("messages")
      .insert({
        id: entry.id,
        user_id: userId,
        conversation_id: entry.conversationId,
        role: entry.role,
        content: entry.content,
        blocks: entry.blocks,
      })
      .select("*")
      .single();
    if (error) throw error;
    return message(data as Row);
  },
  async countUserPrompts(userId) {
    const db = await getDb();
    const { count, error } = await db
      .from("messages")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .eq("role", "user");
    if (error) throw error;
    return count ?? 0;
  },
  async listMemory(userId) {
    const db = await getDb();
    const { data, error } = await db
      .from("user_memory")
      .select("*")
      .eq("user_id", userId)
      .order("importance", { ascending: false });
    if (error) throw error;
    return (data ?? []).map((row) => memory(row as Row));
  },
  async saveMemory(userId, entries) {
    const db = await getDb();
    if (!entries.length) return [];
    const rows = entries.map((entry) => ({
      id: entry.id,
      user_id: userId,
      category: entry.category,
      key: entry.key,
      value: entry.value,
      importance: entry.importance,
      status: entry.status,
      source: entry.source ?? "assessment",
      reason: entry.reason ?? null,
      updated_at: new Date().toISOString(),
    }));
    const { data, error } = await db
      .from("user_memory")
      .upsert(rows, { onConflict: "user_id,key" })
      .select("*");
    if (error) throw error;
    return (data ?? []).map((row) => memory(row as Row));
  },
  async deleteMemory(userId, ids) {
    const db = await getDb();
    if (!ids.length) return;
    const { error } = await db.from("user_memory").delete().eq("user_id", userId).in("id", ids);
    if (error) throw error;
  },
  async addProgress(userId, event) {
    const db = await getDb();
    const { data, error } = await db
      .from("learning_progress")
      .insert({
        id: event.id,
        user_id: userId,
        topic: event.topic,
        event_type: event.eventType,
        correct: event.correct ?? null,
        score: event.score ?? null,
        metadata: event.metadata ?? {},
      })
      .select("*")
      .single();
    if (error) throw error;
    return progress(data as Row);
  },
  async listProgress(userId) {
    const db = await getDb();
    const { data, error } = await db
      .from("learning_progress")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: true });
    if (error) throw error;
    return (data ?? []).map((row) => progress(row as Row));
  },
  async addAssessment(userId, record) {
    const db = await getDb();
    const { data, error } = await db
      .from("assessments")
      .insert({
        id: record.id,
        user_id: userId,
        conversation_id: record.conversationId ?? null,
        headline: record.headline,
        understanding: record.understanding,
        strengths: record.strengths,
        weaknesses: record.weaknesses,
        next_steps: record.nextSteps,
        mastery: record.mastery,
        proposed_updates: record.proposedUpdates,
      })
      .select("*")
      .single();
    if (error) throw error;
    return assessment(data as Row);
  },
  async listAssessments(userId) {
    const db = await getDb();
    const { data, error } = await db
      .from("assessments")
      .select("*")
      .eq("user_id", userId)
      .order("created_at", { ascending: false });
    if (error) throw error;
    return (data ?? []).map((row) => assessment(row as Row));
  },
};
