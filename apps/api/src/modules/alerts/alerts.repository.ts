import type { Alert, Fire, FirePeriod, FiresPage } from '@repo/contracts';
import { Inject, Injectable } from '@nestjs/common';
import { one, SQL, type Sql } from '../../core/database/database.module.js';
import { PRIORITY_RULE } from '../fires/fires.schema.js';

// shortcut: the rule is today's, not stored with the alert; store it if the weights ever change after alerts exist.
const ALERT_COLUMNS = (sql: Sql) => sql`
  a.id, a.team_id as "teamId",
  json_build_object('id', mu.id, 'name', mu.name, 'uf', mu.uf, 'bbox',
    case when mu.min_lon is null then null else json_build_array(mu.min_lon, mu.min_lat, mu.max_lon, mu.max_lat) end
  ) as municipality,
  a.period, to_json(a.created_at) #>> '{}' as "createdAt", u.name as "createdByName", a.base_name as "baseName",
  a.fires, a.summary, ${sql.json(PRIORITY_RULE)} as rule,
  to_json(a.data_updated_at) #>> '{}' as "dataUpdatedAt", a.message
  from public.alerts a
  join public.municipalities mu on mu.id = a.municipality_id
  left join public.users u on u.id = a.created_by`;

@Injectable()
export class AlertsRepository {
  constructor(@Inject(SQL) private readonly sql: Sql) {}

  async teamMunicipality(teamId: string): Promise<number> {
    const { municipality_id } = one(
      await this.sql<{ municipality_id: number }[]>`
        select municipality_id from public.teams where id = ${teamId}`,
    );
    return municipality_id;
  }

  async create(a: {
    teamId: string;
    municipalityId: number;
    by: string;
    period: FirePeriod;
    baseName: string | null;
    fires: Fire[];
    summary: FiresPage['summary'];
    dataUpdatedAt: string | null;
    message: string;
  }): Promise<string> {
    const { id } = one(
      await this.sql<{ id: string }[]>`
        insert into public.alerts
          (team_id, municipality_id, created_by, period, base_name, fires, summary, data_updated_at, message)
        values (${a.teamId}, ${a.municipalityId}, ${a.by}, ${a.period}, ${a.baseName},
          ${this.sql.json(a.fires as never)}, ${this.sql.json(a.summary)}, ${a.dataUpdatedAt}, ${a.message})
        returning id`,
    );
    return id;
  }

  async find(id: string): Promise<Alert | undefined> {
    const [alert] = await this.sql<Alert[]>`
      select ${ALERT_COLUMNS(this.sql)} where a.id = ${id}`;
    return alert;
  }

  /** The team's last 20, newest first. */
  team(teamId: string): Promise<Alert[]> {
    return this.sql<Alert[]>`
      select ${ALERT_COLUMNS(this.sql)} where a.team_id = ${teamId}
      order by a.created_at desc, a.id limit 20`;
  }
}
