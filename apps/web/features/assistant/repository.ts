import "server-only";
import type { AssistantMessage, Conversation, Memories } from "@repo/contracts";
import { ApiError, api } from "@/shared/api";

// Per-user and changed by every message: never cached.

export function conversations(): Promise<Conversation[]> {
  return api<Conversation[]>("/assistant/conversations");
}

/** A conversation that is gone or not mine opens as a new one. */
export async function conversationMessages(id: string): Promise<AssistantMessage[] | null> {
  try {
    return await api<AssistantMessage[]>(`/assistant/conversations/${encodeURIComponent(id)}/messages`);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}

export function memories(): Promise<Memories> {
  return api<Memories>("/me/memories");
}
