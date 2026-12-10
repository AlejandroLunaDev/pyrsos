import { z } from "zod";
import type { ItemSort } from "@repo/contracts";

const SORTS = ["relevance", "rating", "newest", "name"] as const satisfies readonly ItemSort[];
export const PAGE_SIZE = { default: 20, max: 100 } as const;

// A URL can repeat a key (?s=a&s=b): the first value counts.
const first = (v: unknown) => (Array.isArray(v) ? v[0] : v);
const text = (max: number) =>
  z.preprocess(first, z.string().trim().max(max).optional()).transform((v) => v || undefined).catch(undefined);

/**
 * The list's state, read from the URL (searchParams). A bad or missing value falls back to its default instead of
 * failing the page: a hand-edited link still shows a list.
 */
export const itemsQuery = z.object({
  s: text(100),
  category: text(50),
  minRating: z.preprocess(first, z.coerce.number().min(0).max(10).optional()).catch(undefined),
  sort: z.preprocess(first, z.enum(SORTS)).catch("relevance"),
  page: z.preprocess(first, z.coerce.number().int().min(1).max(10_000)).catch(1),
  pageSize: z.preprocess(first, z.coerce.number().int().min(1).max(PAGE_SIZE.max)).catch(PAGE_SIZE.default),
});

export type ItemsQuery = z.infer<typeof itemsQuery>;

/** The URL of the list with some of its state changed; defaults stay out of the URL. */
export function itemsHref(query: ItemsQuery, patch: Partial<ItemsQuery>): string {
  const next = { ...query, ...patch };
  const params = new URLSearchParams();
  if (next.s) params.set("s", next.s);
  if (next.category) params.set("category", next.category);
  if (next.minRating !== undefined) params.set("minRating", String(next.minRating));
  if (next.sort !== "relevance") params.set("sort", next.sort);
  if (next.page > 1) params.set("page", String(next.page));
  if (next.pageSize !== PAGE_SIZE.default) params.set("pageSize", String(next.pageSize));
  const qs = params.toString();
  return qs ? `/items?${qs}` : "/items";
}
