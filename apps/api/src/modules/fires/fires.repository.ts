import type {
  Fire,
  FirePoint,
  FirePriority,
  FiresPage,
  HotMunicipality,
} from '@repo/contracts';
import { Inject, Injectable } from '@nestjs/common';
import { SQL, type Sql } from '../../core/database/database.module.js';
import {
  type FiresMapQuery,
  type FiresQuery,
  type HotQuery,
  PERIOD_HOURS,
  PRIORITY_RULE,
} from './fires.schema.js';

const MAP_LIMIT = 2000;

/** A ranked row as the contract's Fire. */
const FIRE_COLUMNS = (sql: Sql) => sql`
  id, lat, lon,
  to_json(first_seen) #>> '{}' as "firstSeenAt", to_json(last_seen) #>> '{}' as "lastSeenAt",
  to_char(first_seen at time zone timezone, 'DD/MM/YYYY HH24:MI') as "firstSeenLocal",
  to_char(last_seen at time zone timezone, 'DD/MM/YYYY HH24:MI') as "lastSeenLocal",
  detections, satellite, municipality_id as "municipalityId", municipality, state, biome,
  risk as "fireRisk", days as "daysWithoutRain", precipitation, frp, estimated, risk_date as "riskDataDate",
  json_build_object('fireRisk', risk, 'dryness', dryness, 'persistence', persistence, 'frp', frp_pct) as factors,
  score, priority, distance_km as "distanceKm"`;
const { weights: W, thresholds: T, missing: MISSING } = PRIORITY_RULE;

@Injectable()
export class FiresRepository {
  constructor(@Inject(SQL) private readonly sql: Sql) {}

  /**
   * The fires of a period (one municipality, or all of Brazil), scored. Three cleanups of INPE's data happen here:
   * - Detections of the same spot (to ~100 m, same municipality) are one fire: GOES-19 reports the same pixel every
   *   10 minutes. The latest detection speaks for the group; how often and how recently it was seen is `persistence`.
   * - INPE fills risk and days without rain only the next day: a fire without them takes the median of its
   *   municipality's latest day with data (last 7 days), flagged `estimated` with that day's date. Nothing estimated is
   *   stored, so the real value replaces it on the next ingestion.
   * - A factor still without data counts as a neutral 0.5 (`MISSING`); the factors keep it null, so it shows "sem dado".
   */
  private ranked(
    hours: number,
    municipality?: number,
    near?: { lat: number; lon: number },
    spotOf?: string,
    window?: { from: Date; to: Date },
  ) {
    const sql = this.sql;
    // A fixed window (a month's report) instead of "the last N hours".
    const since = window
      ? sql`f.detected_at >= ${window.from} and f.detected_at < ${window.to}`
      : sql`f.detected_at >= now() - make_interval(hours => ${hours})`;
    const only = municipality
      ? sql`and f.municipality_id = ${municipality}`
      : sql``;
    // One fire: only the detections grouped with this one (same rounded point).
    const spot = spotOf
      ? sql`and (round(f.lat::numeric, 3), round(f.lon::numeric, 3)) =
          (select round(o.lat::numeric, 3), round(o.lon::numeric, 3) from public.fires o where o.id = ${spotOf})`
      : sql``;
    const w = (n: number) => sql`${n}::float8`;
    // Haversine on a 6,371 km sphere: a few hundred fires after the index, so no PostGIS.
    const distance = near
      ? sql`round((6371 * 2 * asin(sqrt(
          power(sin(radians(s.lat - ${near.lat}) / 2), 2)
          + cos(radians(${near.lat})) * cos(radians(s.lat)) * power(sin(radians(s.lon - ${near.lon}) / 2), 2)
        )))::numeric, 1)::float8`
      : sql`null::float8`;
    const latest = (column: string, filter = sql`true`) =>
      sql`(array_agg(${sql(column)} order by f.detected_at desc, f.id) filter (where ${filter}))[1]`;

    return sql`(
      with risk_days as (
        select f.municipality_id, f.fire_risk, f.days_without_rain,
          (f.detected_at at time zone f.timezone)::date as day,
          max((f.detected_at at time zone f.timezone)::date) over (partition by f.municipality_id) as last_day
        from public.fires f
        where f.fire_risk is not null and f.detected_at > now() - interval '7 days' ${only}
      ),
      -- The median of the municipality's latest day with data: one fire's value would stand for all of them.
      latest_risk as (
        select d.municipality_id,
          percentile_cont(0.5) within group (order by d.fire_risk) as fire_risk,
          round(percentile_cont(0.5) within group (order by d.days_without_rain))::int as days_without_rain,
          to_char(d.day, 'DD/MM/YYYY') as risk_date
        from risk_days d
        where d.day = d.last_day
        group by d.municipality_id, d.day
      ),
      groups as (
        select ${latest('id')} as id, ${latest('lat')} as lat, ${latest('lon')} as lon,
          min(f.detected_at) as first_seen, max(f.detected_at) as last_seen, count(*)::int as detections,
          ${latest('timezone')} as timezone, ${latest('satellite')} as satellite, f.municipality_id,
          ${latest('municipality')} as municipality, ${latest('state')} as state,
          ${latest('biome', sql`f.biome is not null`)} as biome,
          ${latest('fire_risk', sql`f.fire_risk is not null`)} as own_risk,
          ${latest('days_without_rain', sql`f.days_without_rain is not null`)} as own_days,
          (array_agg(to_char(f.detected_at at time zone f.timezone, 'DD/MM/YYYY') order by f.detected_at desc)
            filter (where f.fire_risk is not null))[1] as own_risk_date,
          ${latest('precipitation', sql`f.precipitation is not null`)} as precipitation,
          max(f.frp) as frp, max(f.frp_percentile) as frp_pct
        from public.fires f
        where ${since} ${only} ${spot}
        group by f.municipality_id, round(f.lat::numeric, 3), round(f.lon::numeric, 3)
      ),
      factored as (
        select g.*,
          coalesce(g.own_risk, lr.fire_risk) as risk,
          coalesce(g.own_days, lr.days_without_rain) as days,
          (g.own_risk is null and lr.fire_risk is not null) or (g.own_days is null and lr.days_without_rain is not null)
            as estimated,
          case when g.own_risk is not null then g.own_risk_date else lr.risk_date end as risk_date,
          -- least() skips nulls (least(null, 30) is 30): a missing value must stay missing.
          case when coalesce(g.own_days, lr.days_without_rain) is not null
            then round((least(coalesce(g.own_days, lr.days_without_rain), 30) / 30.0)::numeric, 3)::float8
          end as dryness,
          round((0.5 * least(g.detections, 12) / 12.0
            + 0.5 * greatest(0, 1 - extract(epoch from now() - g.last_seen) / 86400))::numeric, 3)::float8 as persistence
        from groups g left join latest_risk lr on lr.municipality_id = g.municipality_id
      ),
      scored as (
        select fa.*, round((
            ${w(W.fireRisk)} * coalesce(fa.risk, ${w(MISSING)}) + ${w(W.dryness)} * coalesce(fa.dryness, ${w(MISSING)})
            + ${w(W.persistence)} * fa.persistence + ${w(W.frp)} * coalesce(fa.frp_pct, ${w(MISSING)})
          )::numeric, 3)::float8 as score
        from factored fa
      )
      select s.*,
        case when s.score >= ${w(T.alta)} then 'alta' when s.score >= ${w(T.media)} then 'media' else 'baixa' end
          as priority,
        ${distance} as distance_km
      from scored s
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
    const ranked = () => this.ranked(PERIOD_HOURS[period], municipality, near);
    // The id last: fires that tie keep one order, so nothing repeats or goes missing between pages.
    const orderBy = {
      priority: sql`score desc, last_seen desc, id`,
      recent: sql`last_seen desc, id`,
      distance: sql`distance_km asc nulls last, score desc, id`,
    }[sort];

    const [items, [summary], [ingestion]] = await Promise.all([
      sql<Fire[]>`
        select ${FIRE_COLUMNS(sql)} from ${ranked()}
        order by ${orderBy}
        limit ${pageSize} offset ${(page - 1) * pageSize}`,
      sql<
        (Record<FirePriority, number> & { total: number; detections: number })[]
      >`
        select count(*) filter (where priority = 'alta')::int as alta,
          count(*) filter (where priority = 'media')::int as media,
          count(*) filter (where priority = 'baixa')::int as baixa,
          count(*)::int as total, coalesce(sum(detections), 0)::int as detections
        from ${ranked()}`,
      sql<{ updatedAt: string | null }[]>`
        select to_json(max(finished_at)) #>> '{}' as "updatedAt" from public.ingestions where status = 'ok'`,
    ]);
    const counts = summary ?? {
      alta: 0,
      media: 0,
      baixa: 0,
      total: 0,
      detections: 0,
    };
    return {
      items,
      total: counts.total,
      page,
      pageSize,
      summary: counts,
      rule: PRIORITY_RULE,
      updatedAt: ingestion?.updatedAt ?? null,
    };
  }

  /**
   * One fire by the id of any of its detections (a dispatch keeps the id it was sent to), grouped over the last 7 days,
   * or since that detection when it is older.
   */
  async find(
    id: string,
    near?: { lat: number; lon: number },
  ): Promise<Fire | undefined> {
    const sql = this.sql;
    const [seen] = await sql<{ municipality_id: number; hours: number }[]>`
      select municipality_id, ceil(extract(epoch from now() - detected_at) / 3600)::int + 1 as hours
      from public.fires where id = ${id}`;
    if (!seen) return undefined;
    const [fire] = await sql<Fire[]>`
      select ${FIRE_COLUMNS(sql)}
      from ${this.ranked(Math.max(PERIOD_HOURS['7d'], seen.hours), seen.municipality_id, near, id)}`;
    return fire;
  }

  /** Every fire of the period for the map, the most urgent first when the cap cuts. */
  async map({ municipality, period }: FiresMapQuery): Promise<FirePoint[]> {
    return this.sql<FirePoint[]>`
      select id, lat, lon, priority, detections from ${this.ranked(PERIOD_HOURS[period], municipality)}
      order by score desc, last_seen desc, id
      limit ${MAP_LIMIT}`;
  }

  /**
   * A month of one municipality, for its report: fires grouped over the whole month, so a spot burning several days is
   * one fire, dated by the day it was first seen. Priorities are today's rule over that month's data.
   */
  async month(municipality: number, from: Date, to: Date) {
    const sql = this.sql;
    const ranked = () =>
      this.ranked(0, municipality, undefined, undefined, { from, to });
    const [byDay, byBiome, [totals]] = await Promise.all([
      sql<{ date: string; fires: number; alta: number; detections: number }[]>`
        select to_char(first_seen at time zone timezone, 'YYYY-MM-DD') as date, count(*)::int as fires,
          count(*) filter (where priority = 'alta')::int as alta, sum(detections)::int as detections
        from ${ranked()} group by 1 order by 1`,
      sql<{ biome: string; fires: number }[]>`
        select coalesce(biome, 'Sem dado') as biome, count(*)::int as fires
        from ${ranked()} group by 1 order by 2 desc, 1`,
      sql<
        (Record<FirePriority, number> & { fires: number; detections: number })[]
      >`
        select count(*)::int as fires, coalesce(sum(detections), 0)::int as detections,
          count(*) filter (where priority = 'alta')::int as alta,
          count(*) filter (where priority = 'media')::int as media,
          count(*) filter (where priority = 'baixa')::int as baixa
        from ${ranked()}`,
    ]);
    return { byDay, byBiome, totals: totals! };
  }

  /** Municipalities with the most alta fires in the period, then the most fires. */
  async hot({ period, limit }: HotQuery): Promise<HotMunicipality[]> {
    return this.sql<HotMunicipality[]>`
      select
        json_build_object('id', mu.id, 'name', mu.name, 'uf', mu.uf, 'bbox',
          case when mu.min_lon is null then null else json_build_array(mu.min_lon, mu.min_lat, mu.max_lon, mu.max_lat) end
        ) as municipality,
        count(*) filter (where ranked.priority = 'alta')::int as alta,
        count(*)::int as total,
        case when bool_or(ranked.priority = 'alta') then 'alta' when bool_or(ranked.priority = 'media') then 'media' else 'baixa' end
          as "maxPriority"
      from ${this.ranked(PERIOD_HOURS[period])}
      join public.municipalities mu on mu.id = ranked.municipality_id
      group by mu.id
      order by alta desc, total desc, mu.id
      limit ${limit}`;
  }
}
