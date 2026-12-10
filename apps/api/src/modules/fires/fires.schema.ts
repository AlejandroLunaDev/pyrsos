import type { FirePeriod, FireSort } from '@repo/contracts';
import { z } from 'zod';

const PERIODS = ['24h', '48h', '7d'] as const satisfies readonly FirePeriod[];
const SORTS = [
  'priority',
  'recent',
  'distance',
] as const satisfies readonly FireSort[];
export const PAGE_SIZE = { default: 20, max: 100 } as const;
export const PERIOD_HOURS: Record<FirePeriod, number> = {
  '24h': 24,
  '48h': 48,
  '7d': 168,
};

/** "lat,lon": where the brigade is (live location or its base). Never stored or logged. */
const near = z
  .string()
  .trim()
  .regex(/^-?\d{1,2}(\.\d+)?,-?\d{1,3}(\.\d+)?$/, 'Expected "lat,lon"')
  .transform((s) => s.split(',').map(Number) as [number, number])
  .refine(
    ([lat, lon]) => Math.abs(lat) <= 90 && Math.abs(lon) <= 180,
    'Out of range',
  )
  .transform(([lat, lon]) => ({ lat, lon }));

/** GET /fires: one municipality's fires of a period, ranked. A bad value is a 400 validation_failed. */
export const firesQuery = z
  .object({
    municipality: z.coerce.number().int().min(1_000_000).max(9_999_999),
    period: z.enum(PERIODS).default('48h'),
    sort: z.enum(SORTS).default('priority'),
    near: near.optional(),
    page: z.coerce.number().int().min(1).max(10_000).default(1),
    pageSize: z.coerce
      .number()
      .int()
      .min(1)
      .max(PAGE_SIZE.max)
      .default(PAGE_SIZE.default),
  })
  .refine((q) => q.sort !== 'distance' || q.near, {
    path: ['near'],
    message: 'sort=distance needs near',
  });
export type FiresQuery = z.infer<typeof firesQuery>;

/** GET /fires/map: the same municipality and period, every point. */
export const firesMapQuery = z.object({
  municipality: firesQuery.shape.municipality,
  period: firesQuery.shape.period,
});
export type FiresMapQuery = z.infer<typeof firesMapQuery>;
