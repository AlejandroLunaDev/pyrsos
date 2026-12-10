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

  /** Names that contain the search, unaccented ("pocone" finds Poconé); closest first, then by name. */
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
    const where = term
      ? sql`where search_name ilike '%' || ${term} || '%'`
      : sql``;
    const orderBy = term
      ? sql`extensions.similarity(search_name, ${term}) desc, name, id`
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
