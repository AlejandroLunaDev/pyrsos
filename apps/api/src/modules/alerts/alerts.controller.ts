import type { Alert } from '@repo/contracts';
import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { Public } from '../auth/public.decorator.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { TeamsRepository } from '../teams/teams.repository.js';
import { UserId } from '../auth/user-id.decorator.js';
import { baseNotFound } from '../bases/bases.errors.js';
import { BasesRepository } from '../bases/bases.repository.js';
import { FiresRepository } from '../fires/fires.repository.js';
import { MunicipalitiesRepository } from '../municipalities/municipalities.repository.js';
import { TeamAccess } from '../teams/teams.access.js';
import { uuid } from '../teams/teams.schema.js';
import { alertNotFound } from './alerts.errors.js';
import { alertMessage } from './alerts.message.js';
import { AlertsRepository } from './alerts.repository.js';
import { ALERT_FIRES, createAlert, type CreateAlert } from './alerts.schema.js';

/** The team alert (required feature 4): a frozen, shareable picture of the municipality's urgent fires. */
@Controller()
export class AlertsController {
  constructor(
    private readonly alerts: AlertsRepository,
    private readonly teams: TeamAccess,
    private readonly bases: BasesRepository,
    private readonly fires: FiresRepository,
    private readonly municipalities: MunicipalitiesRepository,
    private readonly teamsRepository: TeamsRepository,
    private readonly notifications: NotificationsService,
  ) {}

  /** Any member can send one; distances are from one of my own bases. */
  @Post('teams/:id/alerts')
  async create(
    @UserId() userId: string,
    @Param('id') raw: string,
    @Body({ schema: createAlert }) body: CreateAlert,
  ): Promise<Alert> {
    const { teamId } = await this.teams.member(raw, userId);
    const base = body.baseId
      ? await this.bases.find(body.baseId, userId)
      : undefined;
    if (body.baseId && !base) throw baseNotFound();
    const municipalityId = await this.alerts.teamMunicipality(teamId);
    const [municipality, page] = await Promise.all([
      this.municipalities.find(municipalityId),
      this.fires.list({
        municipality: municipalityId,
        period: body.period,
        sort: 'priority',
        near: base ? { lat: base.lat, lon: base.lon } : undefined,
        page: 1,
        pageSize: ALERT_FIRES.alta,
      }),
    ]);
    const alta = page.items.filter((f) => f.priority === 'alta');
    const fires = alta.length > 0 ? alta : page.items.slice(0, ALERT_FIRES.fallback);
    const baseName = base?.name ?? null;
    const id = await this.alerts.create({
      teamId,
      municipalityId,
      by: userId,
      period: body.period,
      baseName,
      fires,
      summary: page.summary,
      dataUpdatedAt: page.updatedAt,
      message: alertMessage({
        municipality: municipality!,
        period: body.period,
        summary: page.summary,
        fires,
        baseName,
      }),
    });
    const [team, members] = await Promise.all([
      this.teamsRepository.find(teamId, userId),
      this.teamsRepository.members(teamId, false),
    ]);
    this.notifications.notify(
      members.map((m) => m.userId).filter((id) => id !== userId),
      { kind: 'alert_created', alertId: id, teamName: team?.name ?? 'equipe', high: alta.length },
    );
    return (await this.alerts.find(id))!;
  }

  @Get('teams/:id/alerts')
  async team(
    @UserId() userId: string,
    @Param('id') raw: string,
  ): Promise<Alert[]> {
    const { teamId } = await this.teams.member(raw, userId);
    return this.alerts.team(teamId);
  }

  /** The /aviso page: no session, anyone with the link (the internal secret still is required). */
  @Public()
  @SkipThrottle({ burst: true, daily: true })
  @Get('alerts/:id')
  async find(@Param('id') raw: string): Promise<Alert> {
    const id = uuid.safeParse(raw);
    const alert = id.success ? await this.alerts.find(id.data) : undefined;
    if (!alert) throw alertNotFound();
    return alert;
  }
}
