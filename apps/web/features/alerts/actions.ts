"use server";

import type { Alert } from "@repo/contracts";
import { headers } from "next/headers";
import { z } from "zod";
import { ApiError, api } from "@/shared/api";
import { whatsappLink } from "./share";

const input = z.object({ baseId: z.uuid().optional(), period: z.enum(["24h", "48h", "7d"]) });

/** Any member: freeze the team municipality's urgent fires now, and answer the WhatsApp text with the page's link. */
export async function createAlert(teamId: string, form: FormData): Promise<{ share?: string; error?: string }> {
  const parsed = input.safeParse({ baseId: form.get("baseId") || undefined, period: form.get("period") });
  if (!parsed.success) return { error: "Confira os dados." };
  try {
    const alert = await api<Alert>(`/teams/${encodeURIComponent(teamId)}/alerts`, { method: "POST", body: parsed.data });
    const origin = (await headers()).get("origin") ?? "";
    return { share: whatsappLink(alert, origin) };
  } catch (error) {
    if (error instanceof ApiError) return { error: error.code === "base_not_found" ? "Base não encontrada." : "Não foi possível gerar o aviso agora." };
    throw error;
  }
}
