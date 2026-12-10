import type { Base } from '@repo/contracts';
import { Inject, Injectable } from '@nestjs/common';
import { SQL, type Sql } from '../../core/database/database.module.js';
import {
  type CreateBase,
  MAX_BASES,
  type UpdateBase,
} from './bases.schema.js';

const BASE_COLUMNS = (sql: Sql) => sql`
  id, name, lat, lon, to_json(created_at) #>> '{}' as "createdAt"`;

@Injectable()
export class BasesRepository {
  constructor(@Inject(SQL) private readonly sql: Sql) {}

  list(userId: string): Promise<Base[]> {
    return this.sql<Base[]>`
      select ${BASE_COLUMNS(this.sql)} from public.brigade_bases where user_id = ${userId}
      order by created_at, id`;
  }

  /** Undefined also when it is someone else's. */
  async find(id: string, userId: string): Promise<Base | undefined> {
    const [base] = await this.sql<Base[]>`
      select ${BASE_COLUMNS(this.sql)} from public.brigade_bases where id = ${id} and user_id = ${userId}`;
    return base;
  }

  /** Undefined: the person already has the maximum. Counted and inserted in one statement. */
  async create(userId: string, b: CreateBase): Promise<Base | undefined> {
    const [base] = await this.sql<Base[]>`
      insert into public.brigade_bases (user_id, name, lat, lon)
      select ${userId}, ${b.name}, ${b.lat}, ${b.lon}
      where (select count(*) from public.brigade_bases where user_id = ${userId}) < ${MAX_BASES}
      returning ${BASE_COLUMNS(this.sql)}`;
    return base;
  }

  async update(
    id: string,
    userId: string,
    b: UpdateBase,
  ): Promise<Base | undefined> {
    const [base] = await this.sql<Base[]>`
      update public.brigade_bases
      set name = coalesce(${b.name ?? null}, name), lat = coalesce(${b.lat ?? null}, lat),
        lon = coalesce(${b.lon ?? null}, lon)
      where id = ${id} and user_id = ${userId}
      returning ${BASE_COLUMNS(this.sql)}`;
    return base;
  }

  async delete(id: string, userId: string): Promise<boolean> {
    const rows = await this.sql`
      delete from public.brigade_bases where id = ${id} and user_id = ${userId} returning id`;
    return rows.length > 0;
  }

}
