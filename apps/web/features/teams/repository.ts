import "server-only";
import type { Team } from "@repo/contracts";
import { notFound } from "next/navigation";
import { ApiError, mine } from "@/shared/api";

export function myTeams(): Promise<Team[]> {
  return mine<Team[]>("/teams");
}

/** One of my teams; anything else (unknown, malformed, not mine) is the page's 404. */
export async function getTeam(id: string): Promise<Team> {
  try {
    return await mine<Team>(`/teams/${encodeURIComponent(id)}`);
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    throw error;
  }
}
