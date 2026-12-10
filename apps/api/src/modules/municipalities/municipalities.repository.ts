import type { Municipality, MunicipalityBoundary, Page } from '@repo/contracts';
import { Inject, Injectable } from '@nestjs/common';
import {
  likeLiteral,
  SQL,
  type Sql,
} from '../../core/database/database.module.js';
import type { MunicipalitiesQuery } from './municipalities.schema.js';

/** The columns of a Municipality; the boundary is heavy and has its own route. */
export const MUNICIPALITY_COLUMNS = (sql: Sql, alias = 'municipalities') => sql`
  ${sql(alias)}.id, ${sql(alias)}.name, ${sql(alias)}.uf,
  case when ${sql(alias)}.min_lon is null then null
    else json_build_array(${sql(alias)}.min_lon, ${sql(alias)}.min_lat, ${sql(alias)}.max_lon, ${sql(alias)}.max_lat) end as bbox`;

@Injectable()
export class MunicipalitiesRepository {
  constructor(@Inject(SQL) private readonly sql: Sql) {}

  /** Names that contain the search, unaccented ("pocone" finds Poconé) or misspelled ("pecone"); closest first. */
  async search({
    s,
    page,
    pageSize,
  }: MunicipalitiesQuery): Promise<Page<Municipality>> {
    const sql = this.sql;
    // Escaped for LIKE first, then unaccented and lowercased the same way search_name was.
    const term = s
      ? sql`lower(extensions.unaccent(${likeLiteral(s)}))`
      : undefined;
    // Typos too ("pecone" finds Poconé) from 4 letters on: shorter, almost every name looks alike.
    const fuzzy =
      term && s!.trim().length >= 4
        ? sql`or extensions.word_similarity(${term}, search_name) >= 0.4`
        : sql``;
    const where = term
      ? sql`where search_name ilike '%' || ${term} || '%' ${fuzzy}`
      : sql``;
    // Names that start with the search first, then the closest; the id breaks ties.
    const orderBy = term
      ? sql`(search_name like ${term} || '%') desc, extensions.word_similarity(${term}, search_name) desc,
          extensions.similarity(search_name, ${term}) desc, name, id`
      : sql`name, id`;

    const [items, [count]] = await Promise.all([
      sql<Municipality[]>`
        select ${MUNICIPALITY_COLUMNS(sql)} from public.municipalities ${where}
        order by ${orderBy}
        limit ${pageSize} offset ${(page - 1) * pageSize}`,
      sql<
        { total: number }[]
      >`select count(*)::int as total from public.municipalities ${where}`,
    ]);
    return { items, total: count?.total ?? 0, page, pageSize };
  }

  async find(id: number): Promise<Municipality | undefined> {
    const [municipality] = await this.sql<Municipality[]>`
      select ${MUNICIPALITY_COLUMNS(this.sql)} from public.municipalities where id = ${id}`;
    return municipality;
  }

  /** Undefined: no such municipality, or its outline is not loaded yet. */
  async boundary(id: number): Promise<MunicipalityBoundary | undefined> {
    const [row] = await this.sql<{ boundary: MunicipalityBoundary | null }[]>`
      select boundary from public.municipalities where id = ${id}`;
    return row?.boundary ?? undefined;
  }
}
