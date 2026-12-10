import type {
  Dispatch,
  DispatchMessage,
  DispatchStatus,
  MemberLocation,
  Page,
} from '@repo/contracts';
import { Inject, Injectable } from '@nestjs/common';
import { one, SQL, type Sql } from '../../core/database/database.module.js';
import { CLOSED, type DispatchesQuery } from './dispatches.schema.js';

export type DispatchRow = {
  id: string;
  team_id: string;
  status: DispatchStatus;
};

const DISPATCH_COLUMNS = (sql: Sql) => sql`
  d.id, d.team_id as "teamId", d.fire_id as "fireId", d.municipality_id as "municipalityId",
  d.target_lat as "targetLat", d.target_lon as "targetLon", d.status,
  coalesce((
    select json_agg(json_build_object('userId', a.user_id, 'name', u.name) order by u.name, a.user_id)
    from public.dispatch_assignees a join public.users u on u.id = a.user_id
    where a.dispatch_id = d.id
  ), '[]') as assignees,
  d.created_by as "createdBy", to_json(d.created_at) #>> '{}' as "createdAt",
  to_json(d.updated_at) #>> '{}' as "updatedAt", to_json(d.closed_at) #>> '{}' as "closedAt"`;

const MESSAGE_COLUMNS = (sql: Sql) => sql`
  m.id::int as id, m.dispatch_id as "dispatchId", m.author_id as "authorId", u.name as "authorName", m.kind, m.body,
  to_json(m.created_at) #>> '{}' as "createdAt"`;

@Injectable()
export class DispatchesRepository {
  constructor(@Inject(SQL) private readonly sql: Sql) {}

  async fire(
    fireId: string,
  ): Promise<
    { lat: number; lon: number; municipality_id: number } | undefined
  > {
    const [fire] = await this.sql<
      { lat: number; lon: number; municipality_id: number }[]
    >`
      select lat, lon, municipality_id from public.fires where id = ${fireId}`;
    return fire;
  }

  /** Who hears about a dispatch: its assignees and its team's coordinators; the municipality for the text. */
  async audience(
    dispatchId: string,
  ): Promise<{ assignees: string[]; coordinators: string[]; municipality: string | null }> {
    return one(
      await this.sql<{ assignees: string[]; coordinators: string[]; municipality: string | null }[]>`
        select
          array(select user_id from public.dispatch_assignees where dispatch_id = d.id) as assignees,
          array(select user_id from public.team_members where team_id = d.team_id and role = 'coordenador') as coordinators,
          case when m.id is null then null else m.name || ' (' || m.uf || ')' end as municipality
        from public.dispatches d left join public.municipalities m on m.id = d.municipality_id
        where d.id = ${dispatchId}`,
    );
  }

  async userName(userId: string): Promise<string | null> {
    const [row] = await this.sql<{ name: string | null }[]>`select name from public.users where id = ${userId}`;
    return row?.name ?? null;
  }

  /**
   * The teams' brigadistas and whether they are free: an open dispatch they are on (status, municipality) and how
   * long ago their position was last seen.
   */
  availability(teamIds: string[]): Promise<
    { teamId: string; team: string; userId: string; name: string | null; busy: { dispatchId: string; status: string; municipality: string | null } | null; locationMinutesAgo: number | null }[]
  > {
    return this.sql`
      select * from (
      select t.id as "teamId", t.name as team, u.id as "userId", u.name,
        (select json_build_object('dispatchId', d.id, 'status', d.status, 'municipality', mu.name)
         from public.dispatch_assignees a join public.dispatches d on d.id = a.dispatch_id
         left join public.municipalities mu on mu.id = d.municipality_id
         where a.user_id = u.id and d.closed_at is null order by d.created_at desc limit 1) as busy,
        (select round(extract(epoch from now() - l.updated_at) / 60)::int from public.member_locations l
         where l.user_id = u.id) as "locationMinutesAgo"
      from public.team_members tm join public.teams t on t.id = tm.team_id join public.users u on u.id = tm.user_id
      where tm.team_id = any(${teamIds}::uuid[]) and tm.role = 'brigadista'
      ) a order by team, busy is not null, name nulls last` as never;
  }

  /** How many of these people are brigadistas of the team. */
  async countBrigadistas(teamId: string, userIds: string[]): Promise<number> {
    const [row] = await this.sql<{ n: number }[]>`
      select count(distinct user_id)::int as n from public.team_members
      where team_id = ${teamId} and role = 'brigadista' and user_id = any(${userIds}::uuid[])`;
    return row?.n ?? 0;
  }

  async create(
    teamId: string,
    fire: { id: string | null; lat: number; lon: number; municipality_id: number | null },
    assignees: string[],
    by: string,
  ): Promise<string> {
    return this.sql.begin(async (sql) => {
      const { id } = one(
        await sql<{ id: string }[]>`
        insert into public.dispatches (team_id, fire_id, municipality_id, target_lat, target_lon, created_by)
        values (${teamId}, ${fire.id}, ${fire.municipality_id}, ${fire.lat}, ${fire.lon}, ${by})
        returning id`,
      );
      await sql`
        insert into public.dispatch_assignees (dispatch_id, user_id)
        select ${id}, unnest(${assignees}::uuid[])`;
      await sql`
        insert into public.dispatch_messages (dispatch_id, author_id, kind, body)
        values (${id}, ${by}, 'status', 'enviado')`;
      return id;
    });
  }

  /** The dispatch and whether I can see it: its team's coordinators, and its assignees. */
  async access(
    dispatchId: string,
    userId: string,
  ): Promise<
    (DispatchRow & { coordinator: boolean; assignee: boolean }) | undefined
  > {
    const [row] = await this.sql<
      (DispatchRow & { coordinator: boolean; assignee: boolean })[]
    >`
      select d.id, d.team_id, d.status,
        exists (select 1 from public.team_members m
                where m.team_id = d.team_id and m.user_id = ${userId} and m.role = 'coordenador') as coordinator,
        exists (select 1 from public.dispatch_assignees a where a.dispatch_id = d.id and a.user_id = ${userId}) as assignee
      from public.dispatches d where d.id = ${dispatchId}`;
    return row && (row.coordinator || row.assignee) ? row : undefined;
  }

  async find(dispatchId: string): Promise<Dispatch> {
    return one(
      await this.sql<
        Dispatch[]
      >`select ${DISPATCH_COLUMNS(this.sql)} from public.dispatches d where d.id = ${dispatchId}`,
    );
  }

  /** The dispatches I was sent to, across all my teams. Newest first. */
  async mine(userId: string, query: DispatchesQuery): Promise<Page<Dispatch>> {
    const sql = this.sql;
    const { state, page, pageSize } = query;
    const where = sql`
      where ${state === 'open' ? sql`d.closed_at is null` : sql`d.closed_at is not null`}
      and exists (select 1 from public.dispatch_assignees a where a.dispatch_id = d.id and a.user_id = ${userId})`;
    const [items, [count]] = await Promise.all([
      sql<Dispatch[]>`
        select ${DISPATCH_COLUMNS(sql)} from public.dispatches d ${where}
        order by d.created_at desc, d.id
        limit ${pageSize} offset ${(page - 1) * pageSize}`,
      sql<
        { total: number }[]
      >`select count(*)::int as total from public.dispatches d ${where}`,
    ]);
    return { items, total: count?.total ?? 0, page, pageSize };
  }

  /** Coordinators see the team's dispatches; a brigadista only the ones they were sent to. Newest first. */
  async list(
    teamId: string,
    userId: string,
    asCoordinator: boolean,
    query: DispatchesQuery,
  ): Promise<Page<Dispatch>> {
    const sql = this.sql;
    const { state, page, pageSize } = query;
    const where = sql`
      where d.team_id = ${teamId}
      and ${state === 'open' ? sql`d.closed_at is null` : sql`d.closed_at is not null`}
      ${asCoordinator ? sql`` : sql`and exists (select 1 from public.dispatch_assignees a where a.dispatch_id = d.id and a.user_id = ${userId})`}`;
    const [items, [count]] = await Promise.all([
      sql<Dispatch[]>`
        select ${DISPATCH_COLUMNS(sql)} from public.dispatches d ${where}
        order by d.created_at desc, d.id
        limit ${pageSize} offset ${(page - 1) * pageSize}`,
      sql<
        { total: number }[]
      >`select count(*)::int as total from public.dispatches d ${where}`,
    ]);
    return { items, total: count?.total ?? 0, page, pageSize };
  }

  /**
   * Moves the status only if it is still `from` (two people tapping at once: the second one fails), leaves the trail
   * message, and on close forgets the location of assignees who have no other open dispatch.
   */
  async setStatus(
    dispatchId: string,
    from: DispatchStatus,
    to: DispatchStatus,
    by: string,
  ): Promise<boolean> {
    const closing = CLOSED.includes(to);
    return this.sql.begin(async (sql) => {
      const updated = await sql`
        update public.dispatches
        set status = ${to}, updated_at = now(), closed_at = ${closing ? sql`now()` : sql`null`}
        where id = ${dispatchId} and status = ${from}
        returning id`;
      if (updated.length === 0) return false;
      await sql`
        insert into public.dispatch_messages (dispatch_id, author_id, kind, body) values (${dispatchId}, ${by}, 'status', ${to})`;
      if (closing) {
        await sql`
          delete from public.member_locations l
          using public.dispatch_assignees a
          where a.dispatch_id = ${dispatchId} and l.user_id = a.user_id
          and not exists (
            select 1 from public.dispatch_assignees o join public.dispatches d on d.id = o.dispatch_id
            where o.user_id = a.user_id and d.closed_at is null
          )`;
      }
      return true;
    });
  }

  async setDestination(
    dispatchId: string,
    target: { lat: number; lon: number; fireId: string | null },
    label: string,
    by: string,
  ) {
    await this.sql.begin(async (sql) => {
      await sql`
        update public.dispatches
        set target_lat = ${target.lat}, target_lon = ${target.lon}, fire_id = coalesce(${target.fireId}, fire_id),
          updated_at = now()
        where id = ${dispatchId}`;
      await sql`
        insert into public.dispatch_messages (dispatch_id, author_id, kind, body)
        values (${dispatchId}, ${by}, 'destination', ${label})`;
    });
  }

  /** Messages after an id, oldest first: the client polls with the last id it has. */
  async messages(
    dispatchId: string,
    after: number,
  ): Promise<DispatchMessage[]> {
    return this.sql<DispatchMessage[]>`
      select ${MESSAGE_COLUMNS(this.sql)}
      from public.dispatch_messages m left join public.users u on u.id = m.author_id
      where m.dispatch_id = ${dispatchId} and m.id > ${after}
      order by m.id limit 200`;
  }

  async addMessage(
    dispatchId: string,
    by: string,
    body: string,
  ): Promise<DispatchMessage> {
    return one(
      await this.sql<DispatchMessage[]>`
      with m as (
        insert into public.dispatch_messages (dispatch_id, author_id, body) values (${dispatchId}, ${by}, ${body})
        returning *
      )
      select ${MESSAGE_COLUMNS(this.sql)} from m left join public.users u on u.id = m.author_id`,
    );
  }

  /** Stores my last position only while I have an open dispatch. False: none, nothing stored. */
  async saveLocation(
    userId: string,
    l: { lat: number; lon: number; accuracy: number | null },
  ): Promise<boolean> {
    const rows = await this.sql`
      insert into public.member_locations (user_id, lat, lon, accuracy, updated_at)
      select ${userId}, ${l.lat}, ${l.lon}, ${l.accuracy}, now()
      where exists (
        select 1 from public.dispatch_assignees a join public.dispatches d on d.id = a.dispatch_id
        where a.user_id = ${userId} and d.closed_at is null
      )
      on conflict (user_id) do update set lat = excluded.lat, lon = excluded.lon, accuracy = excluded.accuracy,
        updated_at = excluded.updated_at
      returning user_id`;
    return rows.length > 0;
  }

  /** Members of the team with an open dispatch of that team, seen in the last 30 minutes (their newest dispatch). */
  async teamLocations(teamId: string): Promise<MemberLocation[]> {
    return this.sql<MemberLocation[]>`
      select distinct on (l.user_id)
        l.user_id as "userId", u.name, l.lat, l.lon, l.accuracy, to_json(l.updated_at) #>> '{}' as "updatedAt",
        d.id as "dispatchId"
      from public.member_locations l
      join public.users u on u.id = l.user_id
      join public.dispatch_assignees a on a.user_id = l.user_id
      join public.dispatches d on d.id = a.dispatch_id and d.team_id = ${teamId} and d.closed_at is null
      where l.updated_at > now() - interval '30 minutes'
      order by l.user_id, d.created_at desc`;
  }
}
