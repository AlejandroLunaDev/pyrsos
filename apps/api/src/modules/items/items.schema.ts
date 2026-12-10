import type { ItemSort } from '@repo/contracts';
import { z } from 'zod';

const SORTS = ['relevance', 'rating', 'newest', 'name'] as const satisfies readonly ItemSort[];
export const PAGE_SIZE = { default: 20, max: 100 } as const;

const text = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => v || undefined);

/** GET /items: search, filters, order and page. A bad value is a 400 validation_failed. */
export const itemsQuery = z.object({
  s: text(100),
  category: text(50),
  minRating: z.coerce.number().min(0).max(10).optional(),
  sort: z.enum(SORTS).default('relevance'),
  page: z.coerce.number().int().min(1).max(10_000).default(1),
  pageSize: z.coerce.number().int().min(1).max(PAGE_SIZE.max).default(PAGE_SIZE.default),
});
export type ItemsQuery = z.infer<typeof itemsQuery>;

export const itemId = z.coerce.number().int().positive().max(2_147_483_647);
