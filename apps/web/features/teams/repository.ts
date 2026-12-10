import "server-only";
import type { Invite, Team, TeamMember } from "@repo/contracts";
import { notFound } from "next/navigation";
import { ApiError, api, mine } from "@/shared/api";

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

export function teamMembers(teamId: string): Promise<TeamMember[]> {
  return mine<TeamMember[]>(`/teams/${encodeURIComponent(teamId)}/members`);
}

/** Coordinators only; pending invitations. */
export function teamInvites(teamId: string): Promise<Invite[]> {
  return api<Invite[]>(`/teams/${encodeURIComponent(teamId)}/invites`);
}

export const isCoordinator = (team: Team) => team.roles.includes("coordenador");
