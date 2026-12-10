import type { Me } from '@repo/contracts';
import { Inject, Injectable } from '@nestjs/common';
import { SQL, type Sql } from '../../core/database/database.module.js';
import type { UpdateProfile } from './profile.schema.js';

@Injectable()
export class ProfileRepository {
  constructor(@Inject(SQL) private readonly sql: Sql) {}

  async find(userId: string): Promise<Me | undefined> {
    const [me] = await this.sql<Me[]>`
      select u.id, u.google_sub is null as guest, u.email, u.name, u.avatar, u.picture_url as "pictureUrl", u.phone,
        u.intent,
        case when mu.id is null then null else json_build_object('id', mu.id, 'name', mu.name, 'uf', mu.uf, 'bbox',
          case when mu.min_lon is null then null else json_build_array(mu.min_lon, mu.min_lat, mu.max_lon, mu.max_lat) end
        ) end as "homeMunicipality",
        to_json(u.onboarded_at) #>> '{}' as "onboardedAt"
      from public.users u left join public.municipalities mu on mu.id = u.home_municipality_id
      where u.id = ${userId}`;
    return me;
  }

  /** Only the fields sent; an edited name stops following Google's. */
  async update(userId: string, p: UpdateProfile): Promise<void> {
    const set: Record<string, unknown> = {};
    if (p.name !== undefined) Object.assign(set, { name: p.name, name_edited: true });
    if (p.avatar !== undefined) set.avatar = p.avatar;
    if (p.phone !== undefined) set.phone = p.phone;
    if (p.intent !== undefined) set.intent = p.intent;
    if (p.homeMunicipalityId !== undefined)
      set.home_municipality_id = p.homeMunicipalityId;
    if (p.onboarded) set.onboarded_at = new Date();
    await this.sql`update public.users set ${this.sql(set)} where id = ${userId}`;
  }

  /**
   * Deletes the person and their data (it all cascades from users), and the teams nobody else is in. Refused while
   * they are the only coordinator of a team that has other members: that team would be left with nobody in charge.
   */
  async delete(userId: string): Promise<'ok' | 'last_coordinator'> {
    return this.sql.begin(async (sql) => {
      // Locks my teams' memberships: nobody joins or is promoted while this runs.
      await sql`
        select 1 from public.team_members where team_id in
          (select team_id from public.team_members where user_id = ${userId}) for update`;
      const [blocked] = await sql`
        select 1 from public.team_members me
        where me.user_id = ${userId} and me.role = 'coordenador'
          and not exists (select 1 from public.team_members o
                          where o.team_id = me.team_id and o.user_id <> ${userId} and o.role = 'coordenador')
          and exists (select 1 from public.team_members o where o.team_id = me.team_id and o.user_id <> ${userId})
        limit 1`;
      if (blocked) return 'last_coordinator';
      await sql`
        delete from public.teams t
        where exists (select 1 from public.team_members m where m.team_id = t.id and m.user_id = ${userId})
          and not exists (select 1 from public.team_members m where m.team_id = t.id and m.user_id <> ${userId})`;
      await sql`delete from public.users where id = ${userId}`;
      return 'ok';
    });
  }
}
