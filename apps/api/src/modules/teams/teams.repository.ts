import type { Invite, Team, TeamMember, TeamRole } from '@repo/contracts';
import { Inject, Injectable } from '@nestjs/common';
import { one, SQL, type Sql } from '../../core/database/database.module.js';
import { INVITE_DAYS } from './teams.schema.js';

const INVITE_COLUMNS = (sql: Sql) => sql`
  id, case when token_hash is null then 'email' else 'link' end as kind, role, email, uses, max_uses as "maxUses",
  to_json(expires_at) #>> '{}' as "expiresAt", to_json(created_at) #>> '{}' as "createdAt"`;

@Injectable()
export class TeamsRepository {
  constructor(@Inject(SQL) private readonly sql: Sql) {}

  /** My roles in the team; none when I am not a member (or the team does not exist). */
  async rolesIn(teamId: string, userId: string): Promise<TeamRole[]> {
    const rows = await this.sql<{ role: TeamRole }[]>`
      select role from public.team_members where team_id = ${teamId} and user_id = ${userId} order by role`;
    return rows.map((r) => r.role);
  }

  /**
   * Pending email invitations for my Google email become memberships, and are deleted (they hold a third party's
   * email). Identity is never matched by email: the email only claims an invitation. A guest has no email.
   */
  async claimEmailInvites(userId: string): Promise<void> {
    await this.sql`
      with me as (
        select lower(trim(email)) as email from public.users
        where id = ${userId} and google_sub is not null and email is not null
      ),
      claimed as (
        delete from public.team_invites i using me
        where i.email = me.email and i.expires_at > now()
        returning i.team_id, i.role
      )
      insert into public.team_members (team_id, user_id, role)
      select team_id, ${userId}, role from claimed
      on conflict do nothing`;
  }

  async listMine(userId: string): Promise<Team[]> {
    return this.sql<Team[]>`
      select t.id, t.name,
        json_build_object('id', mu.id, 'name', mu.name, 'uf', mu.uf, 'bbox',
          case when mu.min_lon is null then null else json_build_array(mu.min_lon, mu.min_lat, mu.max_lon, mu.max_lat) end
        ) as municipality,
        array_agg(m.role order by m.role) as roles,
        (select count(distinct x.user_id)::int from public.team_members x where x.team_id = t.id) as "memberCount",
        to_json(t.created_at) #>> '{}' as "createdAt"
      from public.teams t
      join public.team_members m on m.team_id = t.id and m.user_id = ${userId}
      join public.municipalities mu on mu.id = t.municipality_id
      group by t.id, mu.id
      order by t.created_at desc, t.id`;
  }

  async find(teamId: string, userId: string): Promise<Team | undefined> {
    const teams = await this.listMine(userId);
    return teams.find((t) => t.id === teamId);
  }

  /** The team, with its creator as its first coordinator. */
  async create(
    userId: string,
    name: string,
    municipalityId: number,
  ): Promise<string> {
    return this.sql.begin(async (sql) => {
      const team = one(
        await sql<{ id: string }[]>`
        insert into public.teams (name, municipality_id, created_by) values (${name}, ${municipalityId}, ${userId})
        returning id`,
      );
      await sql`insert into public.team_members (team_id, user_id, role) values (${team.id}, ${userId}, 'coordenador')`;
      return team.id;
    });
  }

  async update(
    teamId: string,
    patch: { name?: string; municipalityId?: number },
  ): Promise<void> {
    await this.sql`
      update public.teams
      set name = coalesce(${patch.name ?? null}, name), municipality_id = coalesce(${patch.municipalityId ?? null}::int, municipality_id)
      where id = ${teamId}`;
  }

  async members(teamId: string, showEmails: boolean): Promise<TeamMember[]> {
    return this.sql<TeamMember[]>`
      select m.user_id as "userId", u.name, u.avatar, u.picture_url as "pictureUrl",
        case when ${showEmails} then u.email end as email, case when ${showEmails} then u.phone end as phone,
        array_agg(m.role order by m.role) as roles, to_json(min(m.joined_at)) #>> '{}' as "joinedAt"
      from public.team_members m join public.users u on u.id = m.user_id
      where m.team_id = ${teamId}
      group by m.user_id, u.id
      order by min(m.joined_at), m.user_id`;
  }

  /**
   * Replaces a member's roles (null: removes the member). Refused, changing nothing, when the team would be left with
   * no coordinator, or when the person is not a member.
   */
  async setRoles(
    teamId: string,
    userId: string,
    roles: TeamRole[] | null,
  ): Promise<'ok' | 'not_member' | 'last_coordinator'> {
    return this.sql.begin(async (sql) => {
      // Locks the team's memberships: two coordinators leaving at once cannot both pass the check.
      const current = await sql<{ user_id: string; role: TeamRole }[]>`
        select user_id, role from public.team_members where team_id = ${teamId} for update`;
      if (!current.some((m) => m.user_id === userId)) return 'not_member';
      const coordinatorsLeft = current.filter(
        (m) =>
          m.role === 'coordenador' &&
          (m.user_id !== userId || roles?.includes('coordenador')),
      );
      if (coordinatorsLeft.length === 0) return 'last_coordinator';

      await sql`delete from public.team_members where team_id = ${teamId} and user_id = ${userId}`;
      if (roles?.length) {
        await sql`
          insert into public.team_members (team_id, user_id, role)
          select ${teamId}, ${userId}, unnest(${roles}::text[])`;
      }
      return 'ok';
    });
  }

  async invites(teamId: string): Promise<Invite[]> {
    return this.sql<Invite[]>`
      select ${INVITE_COLUMNS(this.sql)} from public.team_invites
      where team_id = ${teamId} and expires_at > now() and (max_uses is null or uses < max_uses)
      order by created_at desc, id`;
  }

  async createLinkInvite(
    teamId: string,
    role: TeamRole,
    maxUses: number | null,
    tokenHash: string,
    by: string,
  ): Promise<Invite> {
    return one(
      await this.sql<Invite[]>`
      insert into public.team_invites (team_id, role, token_hash, max_uses, created_by, expires_at)
      values (${teamId}, ${role}, ${tokenHash}, ${maxUses}, ${by}, now() + make_interval(days => ${INVITE_DAYS}))
      returning ${INVITE_COLUMNS(this.sql)}`,
    );
  }

  /** Inviting the same email again renews it (role and expiry) instead of failing. */
  async createEmailInvite(
    teamId: string,
    role: TeamRole,
    email: string,
    by: string,
  ): Promise<Invite> {
    return one(
      await this.sql<Invite[]>`
      insert into public.team_invites (team_id, role, email, created_by, expires_at)
      values (${teamId}, ${role}, ${email}, ${by}, now() + make_interval(days => ${INVITE_DAYS}))
      on conflict (team_id, email) where email is not null
      do update set role = excluded.role, expires_at = excluded.expires_at, created_by = excluded.created_by
      returning ${INVITE_COLUMNS(this.sql)}`,
    );
  }

  async deleteInvite(teamId: string, inviteId: string): Promise<boolean> {
    const rows = await this
      .sql`delete from public.team_invites where team_id = ${teamId} and id = ${inviteId} returning id`;
    return rows.length > 0;
  }

  /** Uses a link once and joins its team; already being a member still counts as joined. Undefined: invalid link. */
  async acceptLink(
    tokenHash: string,
    userId: string,
  ): Promise<string | undefined> {
    const [row] = await this.sql<{ team_id: string }[]>`
      with used as (
        update public.team_invites set uses = uses + 1
        where token_hash = ${tokenHash} and expires_at > now() and (max_uses is null or uses < max_uses)
        returning team_id, role
      ),
      joined as (
        insert into public.team_members (team_id, user_id, role)
        select team_id, ${userId}, role from used
        on conflict do nothing
      )
      select team_id from used`;
    return row?.team_id;
  }
}
