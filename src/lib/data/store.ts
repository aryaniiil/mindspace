import type {
  AssessmentRecord,
  Conversation,
  MemoryEntry,
  Message,
  ProgressEvent,
} from "@/lib/types";

export interface DataStore {
  listConversations(userId: string): Promise<Conversation[]>;
  getConversation(userId: string, id: string): Promise<Conversation | null>;
  createConversation(userId: string, title: string, module?: string): Promise<Conversation>;
  updateConversation(
    userId: string,
    id: string,
    patch: Partial<Pick<Conversation, "title" | "module" | "mastery" | "summary">>,
  ): Promise<Conversation | null>;
  deleteConversation(userId: string, id: string): Promise<void>;
  listMessages(userId: string, conversationId: string): Promise<Message[]>;
  addMessage(userId: string, message: Message): Promise<Message>;
  countUserPrompts(userId: string): Promise<number>;
  listMemory(userId: string): Promise<MemoryEntry[]>;
  saveMemory(userId: string, entries: MemoryEntry[]): Promise<MemoryEntry[]>;
  deleteMemory(userId: string, ids: string[]): Promise<void>;
  addProgress(userId: string, event: ProgressEvent): Promise<ProgressEvent>;
  listProgress(userId: string): Promise<ProgressEvent[]>;
  addAssessment(userId: string, record: AssessmentRecord): Promise<AssessmentRecord>;
  listAssessments(userId: string): Promise<AssessmentRecord[]>;
}
