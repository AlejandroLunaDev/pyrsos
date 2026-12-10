import { Global, Inject, Module, type OnApplicationShutdown } from '@nestjs/common';
import postgres from 'postgres';
import { env } from '../config/env.js';

/** Injection token of the postgres.js client: `@Inject(SQL) private readonly sql: Sql`. */
export const SQL = Symbol('SQL');
export type Sql = postgres.Sql;

// This API is the only door to the database; the schema lives in supabase/migrations, never in an ORM.
// One small pool: the free instance has 512 MB and the pooler's connections are shared by every service.
@Global()
@Module({
  providers: [
    {
      provide: SQL,
      useFactory: (): Sql => postgres(env.DATABASE_URL, { max: 5, idle_timeout: 20, connect_timeout: 10 }),
    },
  ],
  exports: [SQL],
})
export class DatabaseModule implements OnApplicationShutdown {
  constructor(@Inject(SQL) private readonly sql: Sql) {}

  async onApplicationShutdown(): Promise<void> {
    await this.sql.end();
  }
}

/** The row of a query that always returns one (`insert ... returning`, an aggregate): a missing row is a bug. */
export function one<T>(rows: readonly T[]): T {
  const [row] = rows;
  if (row === undefined) throw new Error('Expected the query to return a row');
  return row;
}

/** `s` as a literal inside LIKE/ILIKE: its %, _ and \ match themselves. */
export const likeLiteral = (s: string) => s.replace(/[\\%_]/g, (c) => `\\${c}`);
