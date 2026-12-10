"use server";

import type { AvatarId } from "@repo/contracts";
import { updateTag } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { updateProfile } from "@/features/profile/repository";
import { MINE } from "@/shared/api";
import { AVATARS } from "@/shared/ui/avatar";

const intent = z.enum(["coordenador", "brigadista"]);
const team = z.uuid().optional();

/** Step 1: the path only; roles stay per team. */
export async function chooseIntent(form: FormData): Promise<void> {
  const chosen = intent.parse(form.get("intent"));
  await updateProfile({ intent: chosen });
  updateTag(MINE);
  redirect(chosen === "coordenador" ? "/bem-vindo/equipe" : "/bem-vindo/convite");
}

/** "Agora não": done with the onboarding, straight to the map. */
export async function skipOnboarding(): Promise<void> {
  await updateProfile({ onboarded: true });
  updateTag(MINE);
  redirect("/");
}

/** Email invites are claimed when my teams are read: read them again, fresh. */
export async function recheckInvites(): Promise<void> {
  updateTag(MINE);
  redirect("/bem-vindo/convite");
}

const profile = z.object({ name: z.string().trim().min(1).max(60), avatar: z.enum(AVATARS as [AvatarId, ...AvatarId[]]).nullable() });

/** Step 3: name and avatar ("" = the Google photo). */
export async function saveOnboardingProfile(teamId: string | undefined, form: FormData): Promise<void> {
  const parsed = profile.safeParse({ name: form.get("name"), avatar: form.get("avatar") || null });
  if (parsed.success) {
    await updateProfile(parsed.data);
    updateTag(MINE);
  }
  redirect(`/bem-vindo/pronto${team.parse(teamId) ? `?equipe=${teamId}` : ""}`);
}

/** Step 4: the onboarding is done; the team's map, or the home page without a team. */
export async function finishOnboarding(teamId: string | undefined): Promise<void> {
  await updateProfile({ onboarded: true });
  updateTag(MINE);
  redirect(team.parse(teamId) ? `/equipes/${teamId}` : "/");
}
