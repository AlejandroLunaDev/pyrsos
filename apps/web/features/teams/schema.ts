import { z } from "zod";

export const ROLES = ["brigadista", "coordenador"] as const;

export const createTeamInput = z.object({
  name: z.string().trim().min(1, "Dê um nome à equipe.").max(80),
  municipalityId: z.coerce.number().int().min(1_000_000, "Escolha o município.").max(9_999_999),
});

export const inviteRole = z.enum(ROLES);

export const emailInviteInput = z.object({
  email: z.email("E-mail inválido.").max(254),
  role: inviteRole,
});

/** The token of an invite link, as the API issues it. */
export const inviteToken = z.string().min(20).max(200);

/** What a form action answers when it does not redirect. */
export type FormState = { error?: string; ok?: string } | undefined;
