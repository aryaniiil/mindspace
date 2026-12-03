import type { Block, MemoryProposal } from "@/lib/ai/schemas";

export type ChatMode = "explain" | "quiz" | "code" | "diagram";

export interface User {
  id: string;
  email: string;
  name: string;
  avatarUrl?: string;
}

export interface Conversation {
  id: string;
  title: string;
  module?: string;
  mastery: number;
  summary?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Message {
  id: string;
  conversationId: string;
  role: "user" | "assistant";
  content: string;
  blocks: Block[];
  createdAt: string;
}

export type MemoryCategory = MemoryProposal["category"];
export type MemoryStatus = "proposed" | "approved" | "rejected";

export interface MemoryEntry extends MemoryProposal {
  id: string;
  userId: string;
  status: MemoryStatus;
  source?: string;
  createdAt: string;
  updatedAt: string;
}

export type ProgressEventType = "mcq" | "flashcard" | "topic_complete" | "lesson_view";

export interface ProgressEvent {
  id: string;
  userId: string;
  topic: string;
  eventType: ProgressEventType;
  correct?: boolean;
  score?: number;
  metadata?: Record<string, string | number | boolean>;
  createdAt: string;
}

export interface AssessmentRecord {
  id: string;
  userId: string;
  conversationId?: string;
  headline: string;
  understanding: string;
  strengths: string[];
  weaknesses: string[];
  nextSteps: string[];
  mastery: { topic: string; score: number }[];
  proposedUpdates: MemoryProposal[];
  createdAt: string;
}

export interface ProgressSnapshot {
  events: ProgressEvent[];
  conversations: Conversation[];
  memory: MemoryEntry[];
  assessments: AssessmentRecord[];
  topicMastery: { topic: string; score: number; attempts: number }[];
  accuracy: number;
  answered: number;
  streak: number;
}

export type StreamEvent =
  | { type: "meta"; conversationId: string; title: string; userMessage: Message }
  | { type: "delta"; text: string }
  | { type: "status"; text: string }
  | { type: "result"; message: Message; memoryHints: MemoryProposal[] }
  | { type: "error"; message: string }
  | { type: "done" };
