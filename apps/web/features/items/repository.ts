import "server-only";
import { cacheLife, cacheTag } from "next/cache";
import type { Item, Page } from "@repo/contracts";
import { db, likeLiteral } from "@/shared/db";
import type { ItemsQuery } from "./schema";

/** Every read of items carries this tag; a Server Action that changes items calls updateTag(ITEMS_TAG). */
export const ITEMS_TAG = "items";

/**
 * One page of items. Filters, order and paging all run in Postgres, never in the browser.
 * Full mode: keep this signature and replace the body with a call to the API (`GET /items`), which runs the same SQL.
 */
export async function listItems(query: ItemsQuery): Promise<Page<Item>> {
  "use cache";
  cacheLife("minutes");
  cacheTag(ITEMS_TAG);

  const sql = db();
  const { s, category, minRating, sort, page, pageSize } = query;

  // Filters combine with AND and apply before the page.
  const where = sql`
    where true
    ${s ? sql`and name ilike ${`%${likeLiteral(s)}%`}` : sql``}
    ${category ? sql`and category = ${category}` : sql``}
    ${minRating !== undefined ? sql`and rating >= ${minRating}` : sql``}`;

  // A rating with few votes counts less: 10 from 2 votes never outranks 9 from 2,000 (weighted toward 6 over 50 votes).
  const weighted = sql`(votes * rating + 50 * 6.0) / (votes + 50)`;
  // The id last: rows that tie keep one order, so nothing repeats or goes missing between pages.
  const orderBy = {
    relevance: s ? sql`extensions.similarity(name, ${s}) desc, ${weighted} desc, id` : sql`${weighted} desc, id`,
    rating: sql`${weighted} desc, id`,
    newest: sql`created_at desc, id`,
    name: sql`name, id`,
  }[sort];

  // postgres.js returns numeric as a string and timestamptz as a Date: cast both to the contract's types.
  const [items, [count]] = await Promise.all([
    sql<Item[]>`
      select id, name, category, rating::float8 as rating, votes, to_json(created_at) #>> '{}' as "createdAt"
      from public.items ${where}
      order by ${orderBy}
      limit ${pageSize} offset ${(page - 1) * pageSize}`,
    sql<{ total: number }[]>`select count(*)::int as total from public.items ${where}`,
  ]);

  return { items, total: count?.total ?? 0, page, pageSize };
}
