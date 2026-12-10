import type { MonthlyReport } from '@repo/contracts';
import { Controller, Get, Param } from '@nestjs/common';
import { Ai } from '../../core/ai/ai.module.js';
import { UserId } from '../auth/user-id.decorator.js';
import { AlertsRepository } from '../alerts/alerts.repository.js';
import { FiresRepository } from '../fires/fires.repository.js';
import { PRIORITY_RULE } from '../fires/fires.schema.js';
import { timezoneOf } from '../ingest/ingest.schema.js';
import { MunicipalitiesRepository } from '../municipalities/municipalities.repository.js';
import { TeamAccess } from '../teams/teams.access.js';
import {
  analysisInput,
  analysisPrompt,
  cleanAnalysis,
  inputHash,
} from './reports.analysis.js';
import { reportNotFound } from './reports.errors.js';
import { ReportsRepository } from './reports.repository.js';

const MONTH = /^\d{4}-(0[1-9]|1[0-2])$/;

/** The monthly report (optional feature 1): SQL totals, and a model's paragraph over them, cached per input. */
@Controller('teams/:id/reports')
export class ReportsController {
  constructor(
    private readonly reports: ReportsRepository,
    private readonly teams: TeamAccess,
    private readonly fires: FiresRepository,
    private readonly municipalities: MunicipalitiesRepository,
    private readonly alerts: AlertsRepository,
    private readonly ai: Ai,
  ) {}

  @Get(':month')
  async month(
    @Param('id') raw: string,
    @Param('month') month: string,
    @UserId() userId: string,
  ): Promise<MonthlyReport> {
    const { teamId } = await this.teams.member(raw, userId);
    if (!MONTH.test(month)) throw reportNotFound();
    const municipalityId = await this.alerts.teamMunicipality(teamId);
    const window = await this.reports.window(
      month,
      timezoneOf(municipalityId),
    );
    if (!window) throw reportNotFound();

    const [municipality, fires, dispatches] = await Promise.all([
      this.municipalities.find(municipalityId),
      this.fires.month(municipalityId, window.from, window.to),
      this.reports.dispatches(teamId, window.from, window.to),
    ]);
    const { byDay, byBiome, totals } = fires;
    const base = {
      municipality: municipality!,
      month,
      coverage: { from: byDay[0]?.date ?? null, to: byDay.at(-1)?.date ?? null },
      kpis: {
        fires: totals.fires,
        alta: totals.alta,
        detections: totals.detections,
        dispatches: dispatches.length,
        attended: dispatches.filter((d) => d.status === 'concluido').length,
      },
      byDay,
      byPriority: { alta: totals.alta, media: totals.media, baixa: totals.baixa },
      byBiome,
    };
    return {
      teamId,
      ...base,
      dispatches,
      rule: PRIORITY_RULE,
      analysis: await this.analysis(teamId, month, base),
    };
  }

  /** Cached per exact input; nothing to analyze without fires; null when the model fails (the report still loads). */
  private async analysis(
    teamId: string,
    month: string,
    base: Parameters<typeof analysisInput>[0],
  ): Promise<MonthlyReport['analysis']> {
    if (base.kpis.fires === 0 && base.kpis.dispatches === 0) return null;
    const input = analysisInput(base);
    const hash = inputHash(input);
    const cached = await this.reports.cachedAnalysis(teamId, month, hash);
    if (cached) return cached;
    const answer = await this.ai.complete(analysisPrompt(input), {
      maxTokens: 300,
    });
    const text = answer && cleanAnalysis(answer.text);
    if (!answer || !text) return null;
    return this.reports.saveAnalysis(teamId, month, hash, {
      text,
      model: answer.model,
    });
  }
}
