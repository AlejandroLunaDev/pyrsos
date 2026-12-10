"use server";

import type { CreatedInvite, Team } from "@repo/contracts";
import { updateTag } from "next/cache";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { ApiError, MINE, api } from "@/shared/api";
import { createTeamInput, emailInviteInput, inviteRole, inviteToken, type FormState } from "./schema";

const MESSAGES: Record<string, string> = {
  not_team_coordinator: "Só a coordenação da equipe pode fazer isso.",
  team_not_found: "Equipe não encontrada.",
  municipality_not_found: "Município não encontrado.",
  invite_invalid: "Convite inválido ou vencido.",
  invite_not_found: "Convite não encontrado.",
  validation_failed: "Confira os dados.",
};

function message(error: unknown): string {
  if (error instanceof ApiError) return MESSAGES[error.code] ?? "Não foi possível agora. Tente de novo.";
  throw error;
}

export async function createTeam(_: FormState, form: FormData): Promise<FormState> {
  const input = createTeamInput.safeParse({ name: form.get("name"), municipalityId: form.get("municipalityId") });
  if (!input.success) return { error: input.error.issues[0]?.message };
  let team: Team;
  try {
    team = await api<Team>("/teams", { method: "POST", body: input.data });
  } catch (error) {
    return { error: message(error) };
  }
  updateTag(MINE);
  redirect(`/equipes/${team.id}`);
}

/** A link invite: the API answers its token once, so the link is shown right away and never again. */
export async function createLinkInvite(teamId: string, role: string): Promise<{ url?: string; error?: string }> {
  const parsed = inviteRole.safeParse(role);
  if (!parsed.success) return { error: "Papel inválido." };
  try {
    const invite = await api<CreatedInvite>(`/teams/${encodeURIComponent(teamId)}/invites`, { method: "POST", body: { kind: "link", role: parsed.data } });
    const origin = (await headers()).get("origin") ?? "";
    updateTag(MINE);
    return { url: `${origin}/convite/${invite.token}` };
  } catch (error) {
    return { error: message(error) };
  }
}

/** Nothing is sent: the person joins when they sign in with that Google account. */
export async function createEmailInvite(teamId: string, _: FormState, form: FormData): Promise<FormState> {
  const input = emailInviteInput.safeParse({ email: form.get("email"), role: form.get("role") });
  if (!input.success) return { error: input.error.issues[0]?.message };
  try {
    await api(`/teams/${encodeURIComponent(teamId)}/invites`, { method: "POST", body: { kind: "email", ...input.data } });
  } catch (error) {
    return { error: message(error) };
  }
  updateTag(MINE);
  return { ok: `${input.data.email} entra na equipe ao fazer login com esse Google.` };
}

export async function deleteInvite(teamId: string, inviteId: string): Promise<void> {
  await api(`/teams/${encodeURIComponent(teamId)}/invites/${encodeURIComponent(inviteId)}`, { method: "DELETE" });
  updateTag(MINE);
}

export async function acceptInvite(token: string): Promise<FormState> {
  const parsed = inviteToken.safeParse(token);
  if (!parsed.success) return { error: MESSAGES.invite_invalid };
  let team: Team;
  try {
    team = await api<Team>("/invites/accept", { method: "POST", body: { token: parsed.data } });
  } catch (error) {
    return { error: message(error) };
  }
  updateTag(MINE);
  redirect(`/equipes/${team.id}`);
}
