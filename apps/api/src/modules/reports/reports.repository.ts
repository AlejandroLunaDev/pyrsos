import type { MonthlyReport } from '@repo/contracts';
import { Inject, Injectable } from '@nestjs/common';
import { one, SQL, type Sql } from '../../core/database/database.module.js';

@Injectable()
export class ReportsRepository {
  constructor(@Inject(SQL) private readonly sql: Sql) {}

  /** The month between local midnights of the municipality's clock; null when it has not started yet. */
  async window(
    month: string,
    timezone: string,
  ): Promise<{ from: Date; to: Date } | null> {
    const w = one(
      await this.sql<{ from: Date; to: Date; started: boolean }[]>`
        select (${month} || '-01')::timestamp at time zone ${timezone} as "from",
          ((${month} || '-01')::timestamp + interval '1 month') at time zone ${timezone} as "to",
          (${month} || '-01')::timestamp at time zone ${timezone} <= now() as started`,
    );
    return w.started ? { from: w.from, to: w.to } : null;
  }

  dispatches(
    teamId: string,
    from: Date,
    to: Date,
  ): Promise<MonthlyReport['dispatches']> {
    return this.sql<MonthlyReport['dispatches']>`
      select id, fire_id as "fireId", status, to_json(created_at) #>> '{}' as "createdAt",
        to_json(closed_at) #>> '{}' as "closedAt"
      from public.dispatches
      where team_id = ${teamId} and created_at >= ${from} and created_at < ${to}
      order by created_at desc, id`;
  }

  async cachedAnalysis(
    teamId: string,
    month: string,
    hash: string,
  ): Promise<MonthlyReport['analysis'] | undefined> {
    const [row] = await this.sql<NonNullable<MonthlyReport['analysis']>[]>`
      select text, model, to_json(created_at) #>> '{}' as "generatedAt" from public.report_analyses
      where team_id = ${teamId} and month = ${month} and input_hash = ${hash}`;
    return row;
  }

  async saveAnalysis(
    teamId: string,
    month: string,
    hash: string,
    a: { text: string; model: string },
  ): Promise<NonNullable<MonthlyReport['analysis']>> {
    return one(
      await this.sql<NonNullable<MonthlyReport['analysis']>[]>`
        insert into public.report_analyses (team_id, month, input_hash, text, model)
        values (${teamId}, ${month}, ${hash}, ${a.text}, ${a.model})
        on conflict (team_id, month, input_hash) do update set text = excluded.text
        returning text, model, to_json(created_at) #>> '{}' as "generatedAt"`,
    );
  }
}
