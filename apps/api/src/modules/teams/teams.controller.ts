import type { CreatedInvite, Invite, Team, TeamMember } from '@repo/contracts';
import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Put,
} from '@nestjs/common';
import { z } from 'zod';
import { hashToken, newRefreshToken } from '../auth/tokens.js';
import { NotificationsService } from '../notifications/notifications.service.js';
import { UserId } from '../auth/user-id.decorator.js';
import { TeamAccess } from './teams.access.js';
import {
  inviteInvalid,
  inviteNotFound,
  lastCoordinator,
  memberNotFound,
  teamNotFound,
} from './teams.errors.js';
import { TeamsRepository } from './teams.repository.js';
import { municipalityNotFound } from '../municipalities/municipalities.errors.js';
import { MunicipalitiesRepository } from '../municipalities/municipalities.repository.js';
import {
  acceptInvite,
  createInvite,
  type CreateInvite,
  createTeam,
  type CreateTeam,
  updateMember,
  updateTeam,
  type UpdateTeam,
  uuid,
} from './teams.schema.js';

/** Brigades. Every route needs a session; a team I do not belong to answers 404, never 403. */
@Controller()
export class TeamsController {
  constructor(
    private readonly teams: TeamsRepository,
    private readonly access: TeamAccess,
    private readonly municipalities: MunicipalitiesRepository,
    private readonly notifications: NotificationsService,
  ) {}

  /** My teams. Pending email invitations for my Google email are claimed first, so a new member sees the team. */
  @Get('teams')
  async list(@UserId() userId: string): Promise<Team[]> {
    await this.teams.claimEmailInvites(userId);
    return this.teams.listMine(userId);
  }

  @Post('teams')
  async create(
    @UserId() userId: string,
    @Body({ schema: createTeam }) body: CreateTeam,
  ): Promise<Team> {
    if (!(await this.municipalities.find(body.municipalityId)))
      throw municipalityNotFound();
    const id = await this.teams.create(userId, body.name, body.municipalityId);
    const team = await this.teams.find(id, userId);
    if (!team) throw teamNotFound();
    return team;
  }

  @Get('teams/:id')
  async find(
    @UserId() userId: string,
    @Param('id') raw: string,
  ): Promise<Team> {
    const { teamId } = await this.access.member(raw, userId);
    const team = await this.teams.find(teamId, userId);
    if (!team) throw teamNotFound();
    return team;
  }

  /** Coordinators rename the team or move it to another municipality. */
  @Patch('teams/:id')
  async update(
    @UserId() userId: string,
    @Param('id') raw: string,
    @Body({ schema: updateTeam }) body: UpdateTeam,
  ): Promise<Team> {
    const teamId = await this.access.coordinator(raw, userId);
    if (
      body.municipalityId !== undefined &&
      !(await this.municipalities.find(body.municipalityId))
    ) {
      throw municipalityNotFound();
    }
    await this.teams.update(teamId, body);
    return this.find(userId, teamId);
  }

  /** Members see each other's names; only coordinators see emails. */
  @Get('teams/:id/members')
  async members(
    @UserId() userId: string,
    @Param('id') raw: string,
  ): Promise<TeamMember[]> {
    const { teamId, roles } = await this.access.member(raw, userId);
    return this.teams.members(teamId, roles.includes('coordenador'));
  }

  @Put('teams/:id/members/:userId')
  @HttpCode(204)
  async updateMember(
    @UserId() userId: string,
    @Param('id') raw: string,
    @Param('userId') rawMember: string,
    @Body({ schema: updateMember }) body: z.infer<typeof updateMember>,
  ): Promise<void> {
    const teamId = await this.access.coordinator(raw, userId);
    await this.changeRoles(teamId, rawMember, [...new Set(body.roles)]);
  }

  /** A coordinator removes a member; anyone can remove themselves (leave). The last coordinator cannot leave. */
  @Delete('teams/:id/members/:userId')
  @HttpCode(204)
  async removeMember(
    @UserId() userId: string,
    @Param('id') raw: string,
    @Param('userId') rawMember: string,
  ): Promise<void> {
    const teamId =
      rawMember === userId
        ? (await this.access.member(raw, userId)).teamId
        : await this.access.coordinator(raw, userId);
    await this.changeRoles(teamId, rawMember, null);
  }

  @Get('teams/:id/invites')
  async invites(
    @UserId() userId: string,
    @Param('id') raw: string,
  ): Promise<Invite[]> {
    return this.teams.invites(await this.access.coordinator(raw, userId));
  }

  /** A link's token is answered once and only its hash is stored; an email invitation sends nothing. */
  @Post('teams/:id/invites')
  async createInvite(
    @UserId() userId: string,
    @Param('id') raw: string,
    @Body({ schema: createInvite }) body: CreateInvite,
  ): Promise<CreatedInvite> {
    const teamId = await this.access.coordinator(raw, userId);
    if (body.kind === 'email') {
      return {
        ...(await this.teams.createEmailInvite(
          teamId,
          body.role,
          body.email,
          userId,
        )),
        token: null,
      };
    }
    const token = newRefreshToken();
    const invite = await this.teams.createLinkInvite(
      teamId,
      body.role,
      body.maxUses ?? null,
      hashToken(token),
      userId,
    );
    return { ...invite, token };
  }

  @Delete('teams/:id/invites/:inviteId')
  @HttpCode(204)
  async deleteInvite(
    @UserId() userId: string,
    @Param('id') raw: string,
    @Param('inviteId') rawInvite: string,
  ): Promise<void> {
    const teamId = await this.access.coordinator(raw, userId);
    const inviteId = uuid.safeParse(rawInvite);
    if (
      !inviteId.success ||
      !(await this.teams.deleteInvite(teamId, inviteId.data))
    )
      throw inviteNotFound();
  }

  /** Guests too: a link is how someone without a Google account joins. */
  @Post('invites/accept')
  async accept(
    @UserId() userId: string,
    @Body({ schema: acceptInvite }) body: z.infer<typeof acceptInvite>,
  ): Promise<Team> {
    const teamId = await this.teams.acceptLink(hashToken(body.token), userId);
    const team = teamId && (await this.teams.find(teamId, userId));
    if (!team) throw inviteInvalid();
    const members = await this.teams.members(team.id, false);
    this.notifications.notify(
      members.filter((m) => m.roles.includes('coordenador') && m.userId !== userId).map((m) => m.userId),
      {
        kind: 'member_joined',
        teamId: team.id,
        teamName: team.name,
        name: members.find((m) => m.userId === userId)?.name ?? null,
      },
    );
    return team;
  }

  private async changeRoles(
    teamId: string,
    rawMember: string,
    roles: Parameters<TeamsRepository['setRoles']>[2],
  ) {
    const member = uuid.safeParse(rawMember);
    const result = member.success
      ? await this.teams.setRoles(teamId, member.data, roles)
      : 'not_member';
    if (result === 'not_member') throw memberNotFound();
    if (result === 'last_coordinator') throw lastCoordinator();
  }
}
