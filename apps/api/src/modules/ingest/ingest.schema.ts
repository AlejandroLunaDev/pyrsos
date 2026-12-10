import { z } from 'zod';

/** The INPE daily CSV's columns, in order. Another header means INPE changed the format: the file is refused. */
export const INPE_COLUMNS = [
  'id',
  'lat',
  'lon',
  'data_hora_gmt',
  'satelite',
  'municipio',
  'estado',
  'pais',
  'municipio_id',
  'estado_id',
  'pais_id',
  'numero_dias_sem_chuva',
  'precipitacao',
  'risco_fogo',
  'bioma',
  'frp',
] as const;

/** A fire as stored: GMT read as an instant, INPE's "no data" values (-999, blanks) as null. */
export type FireRow = {
  id: string;
  lat: number;
  lon: number;
  detected_at: Date;
  timezone: string;
  satellite: string;
  municipality_id: number;
  municipality: string;
  state: string;
  biome: string | null;
  days_without_rain: number | null;
  precipitation: number | null;
  fire_risk: number | null;
  frp: number | null;
};

const text = z.string().trim().min(1).max(200);
const number = z.string().trim().min(1).pipe(z.coerce.number()).pipe(z.number().finite());
/** INPE writes -999 (or leaves a blank) when it has no value: that is "sem dado", not a number. */
const optional = (valid: (n: number) => boolean) =>
  z
    .string()
    .trim()
    .transform((s) => (s === '' ? null : Number(s)))
    .transform((n) => (n !== null && Number.isFinite(n) && valid(n) ? n : null));

const row = z.object({
  id: text.max(64),
  lat: number.pipe(z.number().min(-90).max(90)),
  lon: number.pipe(z.number().min(-180).max(180)),
  // "2026-12-08 21:30:00" in GMT.
  data_hora_gmt: z
    .string()
    .trim()
    .regex(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/)
    .transform((s) => new Date(`${s.replace(' ', 'T')}Z`))
    .refine((d) => !Number.isNaN(d.getTime())),
  satelite: text,
  municipio: text,
  estado: text,
  municipio_id: number.pipe(z.number().int().min(1_000_000).max(9_999_999)),
  numero_dias_sem_chuva: optional((n) => Number.isInteger(n) && n >= 0),
  precipitacao: optional((n) => n >= 0),
  risco_fogo: optional((n) => n >= 0 && n <= 1),
  bioma: z
    .string()
    .trim()
    .max(100)
    .transform((s) => s || null),
  frp: optional((n) => n >= 0),
});

// IBGE state codes (the first two digits of municipio_id) whose clocks are not Brasília's (UTC-3).
const STATE_TIMEZONES: Record<number, string> = {
  11: 'America/Porto_Velho', // RO, UTC-4
  12: 'America/Rio_Branco', // AC, UTC-5
  13: 'America/Manaus', // AM, UTC-4; shortcut: western AM (Eirunepé, ...) is UTC-5, upgrade with a per-municipality list
  14: 'America/Boa_Vista', // RR, UTC-4
  50: 'America/Campo_Grande', // MS, UTC-4
  51: 'America/Cuiaba', // MT, UTC-4
};
const FERNANDO_DE_NORONHA = 2605459;

/** The IANA time zone of a municipality, from its IBGE code. */
export function timezoneOf(municipalityId: number): string {
  if (municipalityId === FERNANDO_DE_NORONHA) return 'America/Noronha';
  return STATE_TIMEZONES[Math.floor(municipalityId / 100_000)] ?? 'America/Sao_Paulo';
}

/** The rows of an INPE daily CSV. A malformed line is skipped and counted, never fatal; a different header throws. */
export function parseInpeCsv(csv: string): { rows: FireRow[]; skipped: number } {
  const lines = csv.split(/\r?\n/).filter((line) => line.trim() !== '');
  const header = lines.shift()?.replace(/^﻿/, '').split(',').map((h) => h.trim());
  if (header?.join(',') !== INPE_COLUMNS.join(',')) throw new Error(`Unexpected INPE header: ${header?.join(',')}`);

  const rows: FireRow[] = [];
  let skipped = 0;
  for (const line of lines) {
    // shortcut: no quoted fields in INPE's CSV today (every line has 16 commas-separated values); use a CSV parser if that changes.
    const values = line.split(',');
    const parsed =
      values.length === INPE_COLUMNS.length
        ? row.safeParse(Object.fromEntries(INPE_COLUMNS.map((column, i) => [column, values[i]])))
        : undefined;
    if (!parsed?.success) {
      skipped++;
      continue;
    }
    const r = parsed.data;
    rows.push({
      id: r.id,
      lat: r.lat,
      lon: r.lon,
      detected_at: r.data_hora_gmt,
      timezone: timezoneOf(r.municipio_id),
      satellite: r.satelite,
      municipality_id: r.municipio_id,
      municipality: r.municipio,
      state: r.estado,
      biome: r.bioma,
      days_without_rain: r.numero_dias_sem_chuva,
      precipitation: r.precipitacao,
      fire_risk: r.risco_fogo,
      frp: r.frp,
    });
  }
  return { rows, skipped };
}
