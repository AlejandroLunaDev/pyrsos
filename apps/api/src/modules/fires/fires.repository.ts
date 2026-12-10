import type { Fire, FirePoint, FirePriority, FiresPage } from '@repo/contracts';
import { Inject, Injectable } from '@nestjs/common';
import { SQL, type Sql } from '../../core/database/database.module.js';
import {
  type FiresMapQuery,
  type FiresQuery,
  PERIOD_HOURS,
} from './fires.schema.js';

const MAP_LIMIT = 2000;

@Injectable()
export class FiresRepository {
  constructor(@Inject(SQL) private readonly sql: Sql) {}

  /**
   * One municipality's fires of the period, each with its score and priority (the rule is in Fire's doc comment).
   * INPE fills fire risk and days without rain only the next day: a fire without them borrows the municipality's
   * latest known values of the last 7 days and is flagged `estimated`. A real value replaces the estimate on the next
   * ingestion, with nothing to clean up, because nothing estimated is stored.
   */
  private ranked(
    municipality: number,
    hours: number,
    near?: { lat: number; lon: number },
  ) {
    const sql = this.sql;
    // Haversine on a 6,371 km sphere: a few hundred rows after the index, so no PostGIS.
    const distance = near
      ? sql`round((6371 * 2 * asin(sqrt(
          power(sin(radians(f.lat - ${near.lat}) / 2), 2)
          + cos(radians(${near.lat})) * cos(radians(f.lat)) * power(sin(radians(f.lon - ${near.lon}) / 2), 2)
        )))::numeric, 1)::float8`
      : sql`null::float8`;
    const latest = (column: 'fire_risk' | 'days_without_rain') => sql`(
      select e.${sql(column)} from public.fires e
      where e.municipality_id = ${municipality} and e.${sql(column)} is not null and e.detected_at > now() - interval '7 days'
      order by e.detected_at desc limit 1)`;

    // Thresholds compare real with real (0.7::real): a stored 0.7 is 0.69999999 as a double and would miss ">= 0.7".
    return sql`(
      select f.*, v.risk, v.days, v.estimated, s.score,
        case when s.score >= 5 then 'alta' when s.score >= 3 then 'media' else 'baixa' end as priority,
        ${distance} as distance_km
      from public.fires f
      cross join (select ${latest('fire_risk')} as risk, ${latest('days_without_rain')} as days) est
      cross join lateral (select
        coalesce(f.fire_risk, est.risk) as risk,
        coalesce(f.days_without_rain, est.days) as days,
        (f.fire_risk is null and est.risk is not null) or (f.days_without_rain is null and est.days is not null) as estimated
      ) v
      cross join lateral (select
          (case when v.risk >= 0.7::real then 2 when v.risk >= 0.4::real then 1 else 0 end)
        + (case when v.days >= 10 then 2 when v.days >= 4 then 1 else 0 end)
        + (case when f.frp >= 50 then 2 when f.frp >= 10 then 1 else 0 end)
        + (case when f.detected_at >= now() - interval '6 hours' then 1 else 0 end) as score
      ) s
      where f.municipality_id = ${municipality} and f.detected_at >= now() - make_interval(hours => ${hours})
    ) ranked`;
  }

  /** One page, ordered in Postgres; the summary counts the whole period. */
  async list({
    municipality,
    period,
    sort,
    near,
    page,
    pageSize,
  }: FiresQuery): Promise<FiresPage> {
    const sql = this.sql;
    const ranked = () => this.ranked(municipality, PERIOD_HOURS[period], near);
    // The id last: rows that tie keep one order, so nothing repeats or goes missing between pages.
    const orderBy = {
      priority: sql`score desc, detected_at desc, id`,
      recent: sql`detected_at desc, id`,
      distance: sql`distance_km asc nulls last, score desc, id`,
    }[sort];

    const [items, [summary], [ingestion]] = await Promise.all([
      sql<Fire[]>`
        select id, lat, lon, to_json(detected_at) #>> '{}' as "detectedAt",
          to_char(detected_at at time zone timezone, 'DD/MM/YYYY HH24:MI') as "localTime",
          satellite, municipality_id as "municipalityId", municipality, state, biome,
          risk as "fireRisk", days as "daysWithoutRain", precipitation, frp, estimated, score, priority,
          distance_km as "distanceKm"
        from ${ranked()}
        order by ${orderBy}
        limit ${pageSize} offset ${(page - 1) * pageSize}`,
      sql<(Record<FirePriority, number> & { total: number })[]>`
        select count(*) filter (where priority = 'alta')::int as alta,
          count(*) filter (where priority = 'media')::int as media,
          count(*) filter (where priority = 'baixa')::int as baixa,
          count(*)::int as total
        from ${ranked()}`,
      sql<{ updatedAt: string | null }[]>`
        select to_json(max(finished_at)) #>> '{}' as "updatedAt" from public.ingestions where status = 'ok'`,
    ]);
    const counts = summary ?? { alta: 0, media: 0, baixa: 0, total: 0 };
    return {
      items,
      total: counts.total,
      page,
      pageSize,
      summary: counts,
      updatedAt: ingestion?.updatedAt ?? null,
    };
  }

  /** Every fire of the period for the map, the most urgent first when the cap cuts. */
  async map({ municipality, period }: FiresMapQuery): Promise<FirePoint[]> {
    return this.sql<FirePoint[]>`
      select id, lat, lon, priority from ${this.ranked(municipality, PERIOD_HOURS[period])}
      order by score desc, detected_at desc, id
      limit ${MAP_LIMIT}`;
  }
}
