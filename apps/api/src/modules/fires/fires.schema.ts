import type { FirePeriod, FireSort, PriorityRule } from '@repo/contracts';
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

/**
 * Risk and dryness weigh most; FRP least, and only as a percentile within its satellite. Sent with every list so the
 * screen explains the numbers the API used. Weights sum to 1.
 */
export const PRIORITY_RULE: PriorityRule = {
  weights: { fireRisk: 0.4, dryness: 0.25, persistence: 0.2, frp: 0.15 },
  thresholds: { alta: 0.65, media: 0.4 },
  missing: 0.5,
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

/** GET /fires/hot: where Brazil is burning in the period. */
export const hotQuery = z.object({
  period: firesQuery.shape.period.default('24h'),
  limit: z.coerce.number().int().min(1).max(20).default(8),
});
export type HotQuery = z.infer<typeof hotQuery>;

/** GET /fires/:id: optional distance from where the brigade is. */
export const fireQuery = z.object({ near: near.optional() });
export type FireQuery = z.infer<typeof fireQuery>;
