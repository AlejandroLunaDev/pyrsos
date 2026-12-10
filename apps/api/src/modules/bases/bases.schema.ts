import { z } from 'zod';

export const MAX_BASES = 10;

const fields = {
  name: z.string().trim().min(1).max(60),
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
};

export const createBase = z.object(fields).strict();
export type CreateBase = z.infer<typeof createBase>;

export const updateBase = z
  .object(fields)
  .partial()
  .strict()
  .refine((b) => Object.keys(b).length > 0, 'Nothing to change');
export type UpdateBase = z.infer<typeof updateBase>;
