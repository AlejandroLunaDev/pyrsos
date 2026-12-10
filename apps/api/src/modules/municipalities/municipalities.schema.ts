import { z } from 'zod';

export const PAGE_SIZE = { default: 10, max: 50 } as const;

/** GET /municipalities: a name to search (accents and case ignored) and a page. A bad value is a 400. */
export const municipalitiesQuery = z.object({
  s: z
    .string()
    .trim()
    .max(100)
    .optional()
    .transform((v) => v || undefined),
  page: z.coerce.number().int().min(1).max(1_000).default(1),
  pageSize: z.coerce
    .number()
    .int()
    .min(1)
    .max(PAGE_SIZE.max)
    .default(PAGE_SIZE.default),
});
export type MunicipalitiesQuery = z.infer<typeof municipalitiesQuery>;

export const municipalityId = z.coerce
  .number()
  .int()
  .min(1_000_000)
  .max(9_999_999);
