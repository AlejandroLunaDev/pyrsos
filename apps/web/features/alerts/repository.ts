import "server-only";
import type { Alert } from "@repo/contracts";
import { cacheLife, cacheTag } from "next/cache";
import { notFound } from "next/navigation";
import { ApiError, api, publicApi } from "@/shared/api";

export function teamAlerts(teamId: string): Promise<Alert[]> {
  return api<Alert[]>(`/teams/${encodeURIComponent(teamId)}/alerts`);
}

/** The public /aviso page: an alert is frozen when sent, so it is cached for days. */
export async function getAlert(id: string): Promise<Alert> {
  try {
    return await cachedAlert(id);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }
}

async function cachedAlert(id: string): Promise<Alert> {
  "use cache";
  cacheLife("days");
  cacheTag("alerts");
  return publicApi<Alert>(`/alerts/${encodeURIComponent(id)}`);
}
