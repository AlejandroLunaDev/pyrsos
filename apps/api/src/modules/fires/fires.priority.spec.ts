import type { FiresPage } from '@repo/contracts';
import { readFileSync } from 'node:fs';
import postgres from 'postgres';

// A real INPE day checked against the real SQL: Mazagão (AP) on 08/12/2026, 79 detections, 13 with risk 1.0, 30 under
// 0.4 and 39 without days without rain. Each test inserts it into a rolled-back transaction under a municipality id
// INPE never uses, so it needs a database and is skipped without one.
type Row = { id: string; detected_at: string; fire_risk: number; days_without_rain: number | null } & Record<string, unknown>;
const day: Row[] = JSON.parse(readFileSync(new URL('./fixtures/mazagao-2026-12-08.json', import.meta.url), 'utf8'));
const TEST_MUNICIPALITY = 9_999_999;
const HOUR = 3_600_000;

try {
  process.loadEnvFile();
} catch {
  // No .env: skipped below.
}

class Rollback extends Error {}

/** The municipality's fires of the last 24 h after inserting `rows`, without keeping them. */
async function listWith(rows: Record<string, unknown>[]): Promise<FiresPage> {
  const { FiresRepository } = await import('./fires.repository.js');
  const sql = postgres(process.env.DATABASE_URL!, { max: 1, prepare: false });
  let page: FiresPage | undefined;
  try {
    await sql.begin(async (tx) => {
      await tx`insert into public.fires ${tx(rows.map((r) => ({ ...r, municipality_id: TEST_MUNICIPALITY })))}`;
      page = await new FiresRepository(tx as unknown as postgres.Sql).list({
        municipality: TEST_MUNICIPALITY,
        period: '24h',
        sort: 'priority',
        page: 1,
        pageSize: 100,
      });
      throw new Rollback();
    });
  } catch (error) {
    if (!(error instanceof Rollback)) throw error;
  } finally {
    await sql.end();
  }
  return page!;
}

const shifted = (r: Row, ms: number) => ({ ...r, id: `spec-${r.id}`, detected_at: new Date(Date.parse(r.detected_at) + ms) });

describe.skipIf(!process.env.DATABASE_URL)('priority on a real INPE day', () => {
  it('no single level takes more than 80% of the fires', async () => {
    // The day as INPE published it, its last detection an hour ago.
    const last = Math.max(...day.map((r) => Date.parse(r.detected_at)));
    const { summary } = await listWith(day.map((r) => shifted(r, Date.now() - HOUR - last)));

    const levels = [summary.alta, summary.media, summary.baixa];
    expect(summary.total).toBe(79);
    expect(levels.filter((n) => n > 0).length).toBeGreaterThanOrEqual(2);
    expect(Math.max(...levels)).toBeLessThanOrEqual(0.8 * summary.total);
  }, 30_000);

  it("estimates a fire without INPE's data from the median of the latest day, missing factors at 0.5", async () => {
    // The 08/12 day moved by whole days to yesterday (so it stays one local day), and a new fire an hour ago that INPE
    // has not filled yet. The day's last fire had risk 0.62; its median is 0.58.
    const days = Math.floor((Date.now() - Date.parse('2026-12-08T03:00:00Z')) / (24 * HOUR)) - 1;
    const fresh = {
      ...day.at(-1)!,
      id: 'spec-fresh',
      lat: -0.5,
      lon: -51.5,
      detected_at: new Date(Date.now() - HOUR),
      fire_risk: null,
      days_without_rain: null,
      frp_percentile: null,
    };
    const { items } = await listWith([...day.map((r) => shifted(r, days * 24 * HOUR)), fresh]);
    const fire = items.find((f) => f.id === 'spec-fresh')!;

    const risks = day.map((r) => r.fire_risk).sort((a, b) => a - b);
    const known = day.flatMap((r) => (r.days_without_rain === null ? [] : [r.days_without_rain])).sort((a, b) => a - b);
    const mid = known.length / 2;
    expect(fire.estimated).toBe(true);
    expect(fire.fireRisk).toBeCloseTo(risks[(risks.length - 1) / 2]!, 5);
    expect(fire.daysWithoutRain).toBe(Math.round((known[mid - 1]! + known[mid]!) / 2));
    expect(fire.factors.frp).toBeNull();
    const { fireRisk, dryness, persistence } = fire.factors;
    expect(fire.score).toBeCloseTo(0.4 * fireRisk! + 0.25 * dryness! + 0.2 * persistence! + 0.15 * 0.5, 3);
  }, 30_000);
});
