import {
  Injectable,
  Logger,
  type OnApplicationBootstrap,
} from '@nestjs/common';
import { Interval } from '@nestjs/schedule';
import { z } from 'zod';
import { type FileResult, IngestRepository } from './ingest.repository.js';
import { bboxOf, ibgeMesh, parseInpeCsv } from './ingest.schema.js';

const INPE_DAILY =
  'https://dataserver-coids.inpe.br/queimadas/queimadas/focos/csv/diario/Brasil';
const IBGE_MUNICIPALITIES =
  'https://servicodados.ibge.gov.br/api/v1/localidades/municipios?view=nivelado';
// Every municipality's outline in one ~3.6 MB file (minimum quality: enough to center a map and draw a border).
const IBGE_MESH =
  'https://servicodados.ibge.gov.br/api/v3/malhas/paises/BR?formato=application/vnd.geo%2Bjson&intrarregiao=municipio&qualidade=minima';
const DAY_MS = 86_400_000;

const ibgeList = z.array(
  z
    .object({
      'municipio-id': z.number().int(),
      'municipio-nome': z.string().min(1),
      'UF-sigla': z.string().length(2),
    })
    .transform((m) => ({
      id: m['municipio-id'],
      name: m['municipio-nome'],
      uf: m['UF-sigla'],
    })),
);

export type IngestResult = {
  files: FileResult[];
  municipalitiesLoaded: number;
  boundsLoaded: number;
};

@Injectable()
export class IngestService implements OnApplicationBootstrap {
  private readonly logger = new Logger('Ingest');

  // The run in progress: the schedule and POST /ingest share it instead of loading the same files twice at once.
  private current: Promise<IngestResult> | null = null;

  constructor(private readonly repository: IngestRepository) {}

  /** Every 10 minutes, and once when the instance starts (Render's free plan wakes it from sleep). */
  @Interval(10 * 60_000)
  async scheduled(): Promise<void> {
    try {
      await this.run();
    } catch (error) {
      this.logger.error(`Scheduled ingestion failed: ${(error as Error).message}`);
    }
  }

  onApplicationBootstrap(): void {
    void this.scheduled();
  }

  run(): Promise<IngestResult> {
    this.current ??= this.load().finally(() => {
      this.current = null;
    });
    return this.current;
  }

  /**
   * The last three daily files (named by GMT date): INPE adds late detections after midnight and fills risco_fogo,
   * numero_dias_sem_chuva and precipitacao only the next day, so older files are reloaded until they settle.
   * A file INPE has not published yet is `missing`, not an error; one file failing never stops the others.
   */
  private async load(now = new Date()): Promise<IngestResult> {
    const municipalitiesLoaded = await this.loadMunicipalitiesOnce();
    const boundsLoaded = await this.loadBoundsOnce();
    const files: FileResult[] = [];
    for (const daysAgo of [0, 1, 2]) {
      const day = new Date(now.getTime() - daysAgo * DAY_MS);
      const result = await this.loadDailyFile(
        `focos_diario_br_${day.toISOString().slice(0, 10).replaceAll('-', '')}.csv`,
      );
      await this.repository.recordIngestion(result);
      this.logger.log(
        `${result.file}: ${result.status} ${result.inserted} new, ${result.updated} updated, ${result.skipped} skipped`,
      );
      files.push(result);
    }
    await this.repository.refreshFrpPercentiles();
    return { files, municipalitiesLoaded, boundsLoaded };
  }

  private async loadDailyFile(file: string): Promise<FileResult> {
    const empty = { file, rows: 0, inserted: 0, updated: 0, skipped: 0 };
    try {
      const response = await fetch(`${INPE_DAILY}/${file}`, {
        signal: AbortSignal.timeout(60_000),
      });
      if (response.status === 404) return { ...empty, status: 'missing' };
      if (!response.ok) throw new Error(`INPE answered ${response.status}`);

      const { rows, skipped } = parseInpeCsv(await response.text());
      const { inserted, updated } = await this.repository.upsertFires(rows);
      return {
        file,
        status: 'ok',
        rows: rows.length,
        inserted,
        updated,
        skipped,
      };
    } catch (error) {
      this.logger.error(`${file} failed`, error);
      return {
        ...empty,
        status: 'failed',
        error: error instanceof Error ? error.message : String(error),
      };
    }
  }

  /** IBGE's 5,570 municipalities, the first time only: the search needs them, fires or not. */
  private async loadMunicipalitiesOnce(): Promise<number> {
    if ((await this.repository.countMunicipalities()) > 0) return 0;
    const response = await fetch(IBGE_MUNICIPALITIES, {
      signal: AbortSignal.timeout(60_000),
    });
    if (!response.ok) throw new Error(`IBGE answered ${response.status}`);
    return this.repository.insertMunicipalities(
      ibgeList.parse(await response.json()),
    );
  }

  /**
   * Bboxes and outlines while most municipalities lack them. IBGE's mesh can miss a municipality created after it
   * (one today), so a handful missing does not trigger a 3.6 MB download on every run. A failure here never stops fires.
   */
  private async loadBoundsOnce(): Promise<number> {
    if ((await this.repository.countMissingBounds()) < 10) return 0;
    try {
      const response = await fetch(IBGE_MESH, {
        signal: AbortSignal.timeout(120_000),
      });
      if (!response.ok) throw new Error(`IBGE answered ${response.status}`);
      const { features } = ibgeMesh.parse(await response.json());
      return await this.repository.saveBounds(
        features.map((f) => ({
          id: f.properties.codarea,
          bbox: bboxOf(f.geometry),
          boundary: f.geometry,
        })),
      );
    } catch (error) {
      this.logger.error('IBGE mesh failed', error);
      return 0;
    }
  }
}
