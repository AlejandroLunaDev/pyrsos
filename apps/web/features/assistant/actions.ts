"use server";

import type { AssistantReply } from "@repo/contracts";
import { refresh } from "next/cache";
import { z } from "zod";
import { ApiError, api } from "@/shared/api";

const MESSAGES: Record<string, string> = {
  assistant_unavailable: "A Faísca está fora do ar agora. Tente de novo em instantes.",
  conversation_not_found: "Essa conversa não existe mais. Comece outra.",
  team_not_found: "Equipe não encontrada.",
  validation_failed: "Escreva uma pergunta de até 2000 caracteres.",
};

const askInput = z.object({
  message: z.string().trim().min(1).max(2000),
  conversationId: z.uuid().optional(),
  teamId: z.uuid().optional(),
});

/** One question to the llama; the API runs the data tools and may propose a dispatch, never send one. */
export async function ask(input: z.input<typeof askInput>): Promise<{ reply?: AssistantReply; error?: string }> {
  const parsed = askInput.safeParse(input);
  if (!parsed.success) return { error: MESSAGES.validation_failed };
  try {
    return { reply: await api<AssistantReply>("/assistant/messages", { method: "POST", body: parsed.data }) };
  } catch (error) {
    if (!(error instanceof ApiError)) throw error;
    if (error.status === 429) return { error: "Muitas perguntas seguidas. Espere um minuto." };
    return { error: MESSAGES[error.code] ?? "Não consegui responder agora. Tente de novo." };
  }
}

export async function forget(id: string): Promise<void> {
  if (!z.uuid().safeParse(id).success) return;
  try {
    await api(`/me/memories/${encodeURIComponent(id)}`, { method: "DELETE" });
  } catch (error) {
    // Already forgotten: the list below shows the truth.
    if (!(error instanceof ApiError && error.status === 404)) throw error;
  }
  refresh();
}
