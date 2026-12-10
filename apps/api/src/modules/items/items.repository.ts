import type { Item, Page } from '@repo/contracts';
import { Inject, Injectable } from '@nestjs/common';
import { likeLiteral, SQL, type Sql } from '../../core/database/database.module.js';
import type { ItemsQuery } from './items.schema.js';

// postgres.js returns numeric as a string and timestamptz as a Date: cast both to the contract's types.
const COLUMNS = (sql: Sql) =>
  sql`id, name, category, rating::float8 as rating, votes, to_json(created_at) #>> '{}' as "createdAt"`;

@Injectable()
export class ItemsRepository {
  constructor(@Inject(SQL) private readonly sql: Sql) {}

  /** One page of items. Filters, order and paging all run in Postgres. */
  async list({ s, category, minRating, sort, page, pageSize }: ItemsQuery): Promise<Page<Item>> {
    const sql = this.sql;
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

    const [items, [count]] = await Promise.all([
      sql<Item[]>`
        select ${COLUMNS(sql)} from public.items ${where}
        order by ${orderBy}
        limit ${pageSize} offset ${(page - 1) * pageSize}`,
      sql<{ total: number }[]>`select count(*)::int as total from public.items ${where}`,
    ]);
    return { items, total: count?.total ?? 0, page, pageSize };
  }

  /** The item, or undefined when there is none. */
  async find(id: number): Promise<Item | undefined> {
    const [item] = await this.sql<Item[]>`select ${COLUMNS(this.sql)} from public.items where id = ${id}`;
    return item;
  }
}
