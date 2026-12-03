import "server-only";

import { DEMO_USER } from "@/lib/auth";
import { seedConversations, seedMemory, seedMessages, seedProgress } from "@/lib/ai/seed";
import type { DataStore } from "@/lib/data/store";
import type {
  AssessmentRecord,
  Conversation,
  MemoryEntry,
  Message,
  ProgressEvent,
} from "@/lib/types";

interface DemoState {
  conversations: Map<string, Conversation>;
  messages: Map<string, Message[]>;
  memory: MemoryEntry[];
  progress: ProgressEvent[];
  assessments: AssessmentRecord[];
}

const globalForDemo = globalThis as unknown as { __mindspaceDemo?: DemoState };

function state(): DemoState {
  if (!globalForDemo.__mindspaceDemo) {
    globalForDemo.__mindspaceDemo = {
      conversations: new Map(seedConversations().map((conversation) => [conversation.id, conversation])),
      messages: new Map(Object.entries(seedMessages())),
      memory: seedMemory(),
      progress: seedProgress(),
      assessments: [],
    };
  }
  return globalForDemo.__mindspaceDemo;
}

const clone = <T,>(value: T): T => structuredClone(value);

export const demoStore: DataStore = {
  async listConversations() {
    return clone([...state().conversations.values()].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)));
  },
  async getConversation(_userId, id) {
    const found = state().conversations.get(id);
    return found ? clone(found) : null;
  },
  async createConversation(_userId, title, module) {
    const now = new Date().toISOString();
    const conversation = {
      id: `conv_${crypto.randomUUID()}`,
      title,
      module,
      mastery: 0,
      createdAt: now,
      updatedAt: now,
    };
    state().conversations.set(conversation.id, conversation);
    state().messages.set(conversation.id, []);
    return clone(conversation);
  },
  async updateConversation(_userId, id, patch) {
    const current = state().conversations.get(id);
    if (!current) return null;
    const updated = { ...current, ...patch, updatedAt: new Date().toISOString() };
    state().conversations.set(id, updated);
    return clone(updated);
  },
  async deleteConversation(_userId, id) {
    state().conversations.delete(id);
    state().messages.delete(id);
  },
  async listMessages(_userId, conversationId) {
    return clone(state().messages.get(conversationId) ?? []);
  },
  async addMessage(_userId, message) {
    const messages = state().messages.get(message.conversationId) ?? [];
    messages.push(message);
    state().messages.set(message.conversationId, messages);
    return clone(message);
  },
  async countUserPrompts() {
    return [...state().messages.values()]
      .flat()
      .filter((message) => message.role === "user").length;
  },
  async listMemory() {
    return clone(state().memory);
  },
  async saveMemory(_userId, entries) {
    const saved: typeof entries = [];
    for (const entry of entries) {
      const index = state().memory.findIndex((item) => item.id === entry.id || item.key === entry.key);
      if (index >= 0) state().memory[index] = entry;
      else state().memory.push(entry);
      saved.push(entry);
    }
    return clone(saved);
  },
  async deleteMemory(_userId, ids) {
    state().memory = state().memory.filter((item) => !ids.includes(item.id));
  },
  async addProgress(_userId, event) {
    state().progress.push(event);
    return clone(event);
  },
  async listProgress() {
    return clone(state().progress);
  },
  async addAssessment(_userId, record) {
    state().assessments.unshift(record);
    return clone(record);
  },
  async listAssessments() {
    return clone(state().assessments);
  },
};

export { DEMO_USER };
