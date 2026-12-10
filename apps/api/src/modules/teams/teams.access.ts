import type { TeamRole } from '@repo/contracts';
import { Injectable } from '@nestjs/common';
import { TeamsRepository } from './teams.repository.js';
import { notTeamCoordinator, teamNotFound } from './teams.errors.js';
import { uuid } from './teams.schema.js';

/** Every team route starts here: a malformed id, an unknown team and someone else's team are all the same 404. */
@Injectable()
export class TeamAccess {
  constructor(private readonly teams: TeamsRepository) {}

  /** My roles in the team, or 404. */
  async member(
    rawTeamId: string,
    userId: string,
  ): Promise<{ teamId: string; roles: TeamRole[] }> {
    const id = uuid.safeParse(rawTeamId);
    const roles = id.success ? await this.teams.rolesIn(id.data, userId) : [];
    if (!id.success || roles.length === 0) throw teamNotFound();
    return { teamId: id.data, roles };
  }

  /** 404 when I am not in the team, 403 when I am in it but not as a coordinator. */
  async coordinator(rawTeamId: string, userId: string): Promise<string> {
    const { teamId, roles } = await this.member(rawTeamId, userId);
    if (!roles.includes('coordenador')) throw notTeamCoordinator();
    return teamId;
  }
}
