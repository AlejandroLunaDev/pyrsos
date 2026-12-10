import { Inject, Injectable } from '@nestjs/common';
import { one, SQL, type Sql } from '../../core/database/database.module.js';
import type { FireRow } from './ingest.schema.js';

export type FileResult = {
  file: string;
  status: 'ok' | 'missing' | 'failed';
  rows: number;
  inserted: number;
  updated: number;
  skipped: number;
  error?: string;
};

const BATCH = 1000;
const COLUMNS = [
  'id',
  'lat',
  'lon',
  'detected_at',
  'timezone',
  'satellite',
  'municipality_id',
  'municipality',
  'state',
  'biome',
  'days_without_rain',
  'precipitation',
  'fire_risk',
  'frp',
] as const;

@Injectable()
export class IngestRepository {
  constructor(@Inject(SQL) private readonly sql: Sql) {}

  /** Upserts by INPE's id, so loading a file twice changes nothing. Returns how many rows were new. */
  async upsertFires(
    rows: FireRow[],
  ): Promise<{ inserted: number; updated: number }> {
    let inserted = 0;
    for (let i = 0; i < rows.length; i += BATCH) {
      const batch = rows.slice(i, i + BATCH);
      // xmax = 0 only on a row this statement inserted (not on one it updated).
      const [count] = await this.sql<{ inserted: number }[]>`
        with upserted as (
          insert into public.fires ${this.sql(batch, ...COLUMNS)}
          on conflict (id) do update set
            lat = excluded.lat, lon = excluded.lon, detected_at = excluded.detected_at, timezone = excluded.timezone,
            satellite = excluded.satellite, municipality_id = excluded.municipality_id,
            municipality = excluded.municipality, state = excluded.state, biome = excluded.biome,
            days_without_rain = excluded.days_without_rain, precipitation = excluded.precipitation,
            fire_risk = excluded.fire_risk, frp = excluded.frp, ingested_at = now()
          returning (xmax = 0) as is_new
        )
        select count(*) filter (where is_new)::int as inserted from upserted`;
      inserted += count?.inserted ?? 0;
    }
    return { inserted, updated: rows.length - inserted };
  }

  async recordIngestion(result: FileResult): Promise<void> {
    const {
      file,
      status,
      rows,
      inserted,
      updated,
      skipped,
      error = null,
    } = result;
    await this.sql`
      insert into public.ingestions (file, status, rows, inserted, updated, skipped, error)
      values (${file}, ${status}, ${rows}, ${inserted}, ${updated}, ${skipped}, ${error})`;
  }

  async countMunicipalities(): Promise<number> {
    return one(
      await this.sql<
        { total: number }[]
      >`select count(*)::int as total from public.municipalities`,
    ).total;
  }

  async countMissingBounds(): Promise<number> {
    return one(
      await this.sql<{ total: number }[]>`
      select count(*)::int as total from public.municipalities where boundary is null`,
    ).total;
  }

  /** Each municipality's bbox and outline, from IBGE's mesh; a code the table does not have is ignored. */
  async saveBounds(
    list: {
      id: number;
      bbox: [number, number, number, number];
      boundary: unknown;
    }[],
  ): Promise<number> {
    const rows = list.map(
      ({ id, bbox: [min_lon, min_lat, max_lon, max_lat], boundary }) => ({
        id,
        min_lon,
        min_lat,
        max_lon,
        max_lat,
        boundary,
      }),
    );
    const updated = await this.sql`
      update public.municipalities m
      set min_lon = b.min_lon, min_lat = b.min_lat, max_lon = b.max_lon, max_lat = b.max_lat, boundary = b.boundary
      from jsonb_to_recordset(${this.sql.json(rows as never)}) as b(
        id integer, min_lon float8, min_lat float8, max_lon float8, max_lat float8, boundary jsonb)
      where m.id = b.id
      returning m.id`;
    return updated.length;
  }

  /** IBGE's list; the unaccented lowercase name is what the search matches ("pocone" finds Poconé). */
  async insertMunicipalities(
    list: { id: number; name: string; uf: string }[],
  ): Promise<number> {
    const rows = await this.sql`
      insert into public.municipalities (id, name, uf, search_name)
      select id, name, uf, lower(extensions.unaccent(name))
      from jsonb_to_recordset(${this.sql.json(list)}) as m(id integer, name text, uf text)
      on conflict (id) do nothing
      returning id`;
    return rows.length;
  }

  /** Each fire's FRP rank within its satellite over the last 7 days: GOES-19 and NOAA FRPs are not comparable. */
  async refreshFrpPercentiles(): Promise<void> {
    await this.sql`
      update public.fires f set frp_percentile = p.pct
      from (
        select id, percent_rank() over (partition by satellite order by frp)::real as pct
        from public.fires where frp is not null and detected_at > now() - interval '7 days'
      ) p
      where f.id = p.id and f.frp_percentile is distinct from p.pct`;
  }
}
