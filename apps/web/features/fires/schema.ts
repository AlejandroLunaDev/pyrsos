import type { FirePeriod, FireSort } from "@repo/contracts";
import { z } from "zod";

export const PERIODS = ["24h", "48h", "7d"] as const satisfies readonly FirePeriod[];
export const SORTS = ["priority", "recent", "distance"] as const satisfies readonly FireSort[];

/** The map's URL state: a bad value falls back to the default, never an error page. */
export const mapQuery = z.object({
  period: z.enum(PERIODS).catch("24h"),
  heat: z.enum(["0", "1"]).catch("1"),
});
export type MapQuery = z.infer<typeof mapQuery>;

/** The fire list's URL state. */
export const listQuery = z.object({
  period: mapQuery.shape.period,
  sort: z.enum(SORTS).catch("priority"),
  page: z.coerce.number().int().min(1).max(10_000).catch(1),
});
export type ListQuery = z.infer<typeof listQuery>;
