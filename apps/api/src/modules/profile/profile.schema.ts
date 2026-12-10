import type { AvatarId } from '@repo/contracts';
import { z } from 'zod';
import { municipalityId } from '../municipalities/municipalities.schema.js';
import { ROLES } from '../teams/teams.schema.js';

export const AVATARS = [1, 2, 3, 4, 5, 6, 7, 8].map(
  (n) => `llama-${n}`,
) as AvatarId[];

/** "+55 (65) 99999-0000" → "+5565999990000": what is stored and shown. */
const phone = z
  .string()
  .transform((s) => s.replace(/[\s().-]/g, ''))
  .pipe(z.string().regex(/^\+?[0-9]{8,15}$/, 'Expected a phone number'));

export const updateProfile = z
  .object({
    name: z.string().trim().min(1).max(60).optional(),
    avatar: z
      .enum(AVATARS as [AvatarId, ...AvatarId[]])
      .nullable()
      .optional(),
    phone: phone.nullable().optional(),
    intent: z.enum(ROLES).nullable().optional(),
    homeMunicipalityId: municipalityId.nullable().optional(),
    onboarded: z.literal(true).optional(),
  })
  .strict()
  .refine((p) => Object.keys(p).length > 0, 'Nothing to change');
export type UpdateProfile = z.infer<typeof updateProfile>;
