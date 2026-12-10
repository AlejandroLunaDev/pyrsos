import { Injectable, Logger } from '@nestjs/common';
import { z } from 'zod';
import { type FileResult, IngestRepository } from './ingest.repository.js';
import { parseInpeCsv } from './ingest.schema.js';

const INPE_DAILY = 'https://dataserver-coids.inpe.br/queimadas/queimadas/focos/csv/diario/Brasil';
const IBGE_MUNICIPALITIES = 'https://servicodados.ibge.gov.br/api/v1/localidades/municipios?view=nivelado';
const DAY_MS = 86_400_000;

const ibgeList = z.array(
  z
    .object({ 'municipio-id': z.number().int(), 'municipio-nome': z.string().min(1), 'UF-sigla': z.string().length(2) })
    .transform((m) => ({ id: m['municipio-id'], name: m['municipio-nome'], uf: m['UF-sigla'] })),
);

export type IngestResult = { files: FileResult[]; municipalitiesLoaded: number };

@Injectable()
export class IngestService {
  private readonly logger = new Logger('Ingest');

  constructor(private readonly repository: IngestRepository) {}

  /**
   * The last three daily files (named by GMT date): INPE adds late detections after midnight and fills risco_fogo,
   * numero_dias_sem_chuva and precipitacao only the next day, so older files are reloaded until they settle.
   * A file INPE has not published yet is `missing`, not an error; one file failing never stops the others.
   */
  async run(now = new Date()): Promise<IngestResult> {
    const municipalitiesLoaded = await this.loadMunicipalitiesOnce();
    const files: FileResult[] = [];
    for (const daysAgo of [0, 1, 2]) {
      const day = new Date(now.getTime() - daysAgo * DAY_MS);
      const result = await this.loadDailyFile(`focos_diario_br_${day.toISOString().slice(0, 10).replaceAll('-', '')}.csv`);
      await this.repository.recordIngestion(result);
      this.logger.log(`${result.file}: ${result.status} ${result.inserted} new, ${result.updated} updated, ${result.skipped} skipped`);
      files.push(result);
    }
    return { files, municipalitiesLoaded };
  }

  private async loadDailyFile(file: string): Promise<FileResult> {
    const empty = { file, rows: 0, inserted: 0, updated: 0, skipped: 0 };
    try {
      const response = await fetch(`${INPE_DAILY}/${file}`, { signal: AbortSignal.timeout(60_000) });
      if (response.status === 404) return { ...empty, status: 'missing' };
      if (!response.ok) throw new Error(`INPE answered ${response.status}`);

      const { rows, skipped } = parseInpeCsv(await response.text());
      const { inserted, updated } = await this.repository.upsertFires(rows);
      return { file, status: 'ok', rows: rows.length, inserted, updated, skipped };
    } catch (error) {
      this.logger.error(`${file} failed`, error);
      return { ...empty, status: 'failed', error: error instanceof Error ? error.message : String(error) };
    }
  }

  /** IBGE's 5,570 municipalities, the first time only: the search needs them, fires or not. */
  private async loadMunicipalitiesOnce(): Promise<number> {
    if ((await this.repository.countMunicipalities()) > 0) return 0;
    const response = await fetch(IBGE_MUNICIPALITIES, { signal: AbortSignal.timeout(60_000) });
    if (!response.ok) throw new Error(`IBGE answered ${response.status}`);
    return this.repository.insertMunicipalities(ibgeList.parse(await response.json()));
  }
}
