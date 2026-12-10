import type { TeamRole } from '@repo/contracts';
import { z } from 'zod';

export const ROLES = [
  'coordenador',
  'brigadista',
] as const satisfies readonly TeamRole[];
export const INVITE_DAYS = 14;

/** A path id that cannot be a uuid is the resource's 404, never a database error. */
export const uuid = z.uuid();

const name = z.string().trim().min(1).max(80);
const municipalityId = z.number().int().min(1_000_000).max(9_999_999);
export const createTeam = z.object({ name, municipalityId }).strict();
export type CreateTeam = z.infer<typeof createTeam>;
export const updateTeam = z
  .object({ name: name.optional(), municipalityId: municipalityId.optional() })
  .strict()
  .refine(
    (t) => t.name !== undefined || t.municipalityId !== undefined,
    'Nothing to change',
  );
export type UpdateTeam = z.infer<typeof updateTeam>;

export const updateMember = z
  .object({ roles: z.array(z.enum(ROLES)).min(1).max(2) })
  .strict();

/** Emails compare as Google gives them: trimmed and lowercase. */
export const normalizeEmail = (email: string) => email.trim().toLowerCase();

export const createInvite = z.discriminatedUnion('kind', [
  z
    .object({
      kind: z.literal('link'),
      role: z.enum(ROLES),
      maxUses: z.number().int().min(1).max(100).optional(),
    })
    .strict(),
  z
    .object({
      kind: z.literal('email'),
      role: z.enum(ROLES),
      email: z.email().max(254).transform(normalizeEmail),
    })
    .strict(),
]);
export type CreateInvite = z.infer<typeof createInvite>;

export const acceptInvite = z
  .object({ token: z.string().min(20).max(200) })
  .strict();
