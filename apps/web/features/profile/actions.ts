"use server";

import type { UpdateProfileRequest } from "@repo/contracts";
import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { clearSession } from "@/features/auth/session";
import { ApiError, MINE, api } from "@/shared/api";
import { updateProfile } from "./repository";
import { baseInput, profileInput, type FormState } from "./schema";

const MESSAGES: Record<string, string> = {
  last_coordinator: "Você é o único coordenador de uma equipe com mais gente. Dê esse papel a outra pessoa antes.",
  municipality_not_found: "Município não encontrado.",
  base_limit: "Você já tem 10 bases. Remova uma antes.",
  base_not_found: "Base não encontrada.",
  validation_failed: "Confira os dados.",
};

function message(error: unknown): string {
  if (error instanceof ApiError) return MESSAGES[error.code] ?? "Não foi possível agora. Tente de novo.";
  throw error;
}

export async function saveProfile(_: FormState, form: FormData): Promise<FormState> {
  const input = profileInput.safeParse(Object.fromEntries(["name", "avatar", "phone", "intent"].map((k) => [k, form.get(k) ?? ""])));
  if (!input.success) return { error: input.error.issues[0]?.message };
  try {
    await updateProfile(input.data as UpdateProfileRequest);
  } catch (error) {
    return { error: message(error) };
  }
  updateTag(MINE);
  return { ok: "Salvo." };
}

export async function setHomeMunicipality(id: number): Promise<void> {
  await updateProfile({ homeMunicipalityId: id });
  updateTag(MINE);
  redirect("/me");
}

export async function addBase(_: FormState, form: FormData): Promise<FormState> {
  const input = baseInput.safeParse({ name: form.get("name"), lat: form.get("lat"), lon: form.get("lon") });
  if (!input.success) return { error: form.get("lat") ? input.error.issues[0]?.message : "Toque em “Usar minha posição” primeiro." };
  try {
    await api("/me/bases", { method: "POST", body: input.data });
  } catch (error) {
    return { error: message(error) };
  }
  updateTag(MINE);
  return { ok: "Base salva." };
}

export async function removeBase(id: string): Promise<void> {
  await api(`/me/bases/${encodeURIComponent(id)}`, { method: "DELETE" });
  updateTag(MINE);
}

/** Leave a team (DELETE my own membership). */
export async function leaveTeam(teamId: string, userId: string): Promise<FormState> {
  try {
    await api(`/teams/${encodeURIComponent(teamId)}/members/${encodeURIComponent(userId)}`, { method: "DELETE" });
  } catch (error) {
    return { error: message(error) };
  }
  updateTag(MINE);
  return {};
}

export async function signOutEverywhere(): Promise<void> {
  await api("/auth/logout-all", { method: "POST" });
  await clearSession();
  updateTag(MINE);
  redirect("/");
}

/** The account, its data and the teams where it was alone go; the session dies with it. */
export async function deleteAccount(): Promise<FormState> {
  try {
    await api("/me", { method: "DELETE" });
  } catch (error) {
    return { error: message(error) };
  }
  await clearSession();
  updateTag(MINE);
  redirect("/");
}
