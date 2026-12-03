import "server-only";

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import type { DataStore } from "@/lib/data/store";
import type {
  AssessmentRecord,
  Conversation,
  MemoryEntry,
  Message,
  ProgressEvent,
} from "@/lib/types";

interface LocalState {
  conversations: Record<string, Conversation>;
  owners: Record<string, string>;
  messages: Record<string, Message[]>;
  memory: Record<string, MemoryEntry[]>;
  progress: Record<string, ProgressEvent[]>;
  assessments: Record<string, AssessmentRecord[]>;
}

const directory = path.join(process.cwd(), ".data");
const file = path.join(directory, "mindspace-store.json");
const empty = (): LocalState => ({
  conversations: {},
  owners: {},
  messages: {},
  memory: {},
  progress: {},
  assessments: {},
});

const globalForLocal = globalThis as unknown as { __mindspaceLocal?: LocalState; __mindspaceLocalWrite?: Promise<void> };

async function load(): Promise<LocalState> {
  if (globalForLocal.__mindspaceLocal) return globalForLocal.__mindspaceLocal;
  try {
    globalForLocal.__mindspaceLocal = JSON.parse(await readFile(file, "utf8")) as LocalState;
  } catch {
    globalForLocal.__mindspaceLocal = empty();
  }
  globalForLocal.__mindspaceLocal.owners ??= {};
  return globalForLocal.__mindspaceLocal;
}

async function persist() {
  const snapshot = JSON.stringify(globalForLocal.__mindspaceLocal ?? empty());
  const write = (async () => {
    await mkdir(directory, { recursive: true });
    await writeFile(file, snapshot, "utf8");
  })();
  globalForLocal.__mindspaceLocalWrite = (globalForLocal.__mindspaceLocalWrite ?? Promise.resolve()).then(() => write);
  await globalForLocal.__mindspaceLocalWrite;
}

const clone = <T,>(value: T): T => structuredClone(value);
const list = <T,>(items: T[]): T[] => clone(items);

export const localStore: DataStore = {
  async listConversations(userId) {
    const state = await load();
    return list(
      Object.values(state.conversations)
        .filter((conversation) => state.owners[conversation.id] === userId)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    );
  },
  async getConversation(userId, id) {
    const state = await load();
    const found = state.conversations[id];
    return found && state.owners[id] === userId ? clone(found) : null;
  },
  async createConversation(userId, title, module) {
    const state = await load();
    const now = new Date().toISOString();
    const conversation: Conversation = {
      id: `conv_${crypto.randomUUID()}`,
      title,
      module,
      mastery: 0,
      createdAt: now,
      updatedAt: now,
    };
    state.conversations[conversation.id] = conversation;
    state.owners[conversation.id] = userId;
    state.messages[userId] ??= [];
    await persist();
    return clone(conversation);
  },
  async updateConversation(userId, id, patch) {
    const state = await load();
    const current = state.conversations[id];
    if (!current || state.owners[id] !== userId) return null;
    const updated = { ...current, ...patch, updatedAt: new Date().toISOString() };
    state.conversations[id] = updated;
    await persist();
    return clone(updated);
  },
  async deleteConversation(userId, id) {
    const state = await load();
    if (state.owners[id] !== userId) return;
    delete state.conversations[id];
    delete state.owners[id];
    for (const [owner, messages] of Object.entries(state.messages)) {
      state.messages[owner] = messages.filter((message) => message.conversationId !== id);
    }
    await persist();
  },
  async listMessages(userId, conversationId) {
    const state = await load();
    return list((state.messages[userId] ?? []).filter((message) => message.conversationId === conversationId));
  },
  async addMessage(userId, message) {
    const state = await load();
    state.messages[userId] ??= [];
    state.messages[userId].push(message);
    await persist();
    return clone(message);
  },
  async countUserPrompts(userId) {
    const state = await load();
    return (state.messages[userId] ?? []).filter((message) => message.role === "user").length;
  },
  async listMemory(userId) {
    return list((await load()).memory[userId] ?? []);
  },
  async saveMemory(userId, entries) {
    const state = await load();
    const current = state.memory[userId] ?? [];
    for (const entry of entries) {
      const index = current.findIndex((item) => item.id === entry.id || item.key === entry.key);
      if (index >= 0) current[index] = entry;
      else current.push(entry);
    }
    state.memory[userId] = current;
    await persist();
    return clone(entries);
  },
  async deleteMemory(userId, ids) {
    const state = await load();
    state.memory[userId] = (state.memory[userId] ?? []).filter((item) => !ids.includes(item.id));
    await persist();
  },
  async addProgress(userId, event) {
    const state = await load();
    state.progress[userId] ??= [];
    state.progress[userId].push(event);
    await persist();
    return clone(event);
  },
  async listProgress(userId) {
    return list((await load()).progress[userId] ?? []);
  },
  async addAssessment(userId, record) {
    const state = await load();
    state.assessments[userId] = [record, ...(state.assessments[userId] ?? [])];
    await persist();
    return clone(record);
  },
  async listAssessments(userId) {
    return list((await load()).assessments[userId] ?? []);
  },
};
