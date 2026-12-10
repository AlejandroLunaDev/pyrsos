"use server";

import type { RealtimeTicket } from "@repo/contracts";
import { z } from "zod";
import { readAuthConfig } from "@/features/auth/config";
import { ApiError, api, publicApi } from "@/shared/api";

/** A one-use ticket (60 s) and the socket's URL; the browser never sees the session or the API's secret. */
export async function realtimeUrl(): Promise<string> {
  const { ticket } = await api<RealtimeTicket>("/me/realtime-ticket", { method: "POST" });
  return `${readAuthConfig().apiUrl.replace(/^http/, "ws")}/realtime?ticket=${encodeURIComponent(ticket)}`;
}

export async function markRead(id: string): Promise<void> {
  if (!z.uuid().safeParse(id).success) return;
  await api("/me/notifications/read", { method: "POST", body: { ids: [id] } }).catch(() => undefined);
}

const subscription = z.object({ endpoint: z.url().max(2000), keys: z.object({ p256dh: z.string().min(1).max(200), auth: z.string().min(1).max(100) }) });

/** The API's VAPID public key, or null while the API has no push. */
export async function pushPublicKey(): Promise<string | null> {
  return publicApi<{ publicKey: string }>("/push/public-key")
    .then((r) => r.publicKey)
    .catch(() => null);
}

export async function savePushSubscription(input: unknown): Promise<{ error?: string }> {
  const parsed = subscription.safeParse(input);
  if (!parsed.success) return { error: "Assinatura inválida." };
  try {
    await api("/me/push-subscriptions", { method: "POST", body: parsed.data });
    return {};
  } catch (error) {
    if (error instanceof ApiError) return { error: "Não foi possível ativar agora." };
    throw error;
  }
}
