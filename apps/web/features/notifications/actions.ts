"use server";

import type { RealtimeTicket } from "@repo/contracts";
import { z } from "zod";
import { readAuthConfig } from "@/features/auth/config";
import { api } from "@/shared/api";

/** A one-use ticket (60 s) and the socket's URL; the browser never sees the session or the API's secret. */
export async function realtimeUrl(): Promise<string> {
  const { ticket } = await api<RealtimeTicket>("/me/realtime-ticket", { method: "POST" });
  return `${readAuthConfig().apiUrl.replace(/^http/, "ws")}/realtime?ticket=${encodeURIComponent(ticket)}`;
}

export async function markRead(id: string): Promise<void> {
  if (!z.uuid().safeParse(id).success) return;
  await api("/me/notifications/read", { method: "POST", body: { ids: [id] } }).catch(() => undefined);
}
