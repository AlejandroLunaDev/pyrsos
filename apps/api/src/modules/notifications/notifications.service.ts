import type { Notification, NotificationsPage } from '@repo/contracts';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { SQL, type Sql } from '../../core/database/database.module.js';
import { type NotificationEvent, render } from './notifications.catalog.js';
import { NotificationsGateway } from './notifications.gateway.js';
import { PushSender } from './notifications.push.js';

const COLUMNS = (sql: Sql) => sql`
  id, kind, title, body, data, to_json(created_at) #>> '{}' as "createdAt", to_json(read_at) #>> '{}' as "readAt"`;

/** The one way any module tells people something: stored for the list, pushed live to whoever is connected. */
@Injectable()
export class NotificationsService {
  private readonly logger = new Logger('Notifications');

  constructor(
    @Inject(SQL) private readonly sql: Sql,
    private readonly gateway: NotificationsGateway,
    private readonly push: PushSender,
  ) {}

  /** Never throws and never delays the caller's answer: a notification lost is better than a dispatch failed. */
  notify(userIds: string[], event: NotificationEvent): void {
    const to = [...new Set(userIds)];
    if (to.length === 0) return;
    const n = render(event);
    void this.sql<Notification[]>`
      insert into public.notifications (user_id, kind, title, body, data)
      select unnest(${to}::uuid[]), ${n.kind}, ${n.title}, ${n.body}, ${this.sql.json(n.data)}
      returning user_id as "userId", ${COLUMNS(this.sql)}`
      .then((rows) => {
        for (const { userId, ...notification } of rows as unknown as (Notification & { userId: string })[])
        {
          this.gateway.push(userId, { type: 'notification', notification });
          void this.push.send(userId, notification);
        }
      })
      .catch((error: Error) => this.logger.error(`notify ${n.kind} failed: ${error.message}`));
  }

  async list(userId: string): Promise<NotificationsPage> {
    const [items, [count]] = await Promise.all([
      this.sql<Notification[]>`
        select ${COLUMNS(this.sql)} from public.notifications where user_id = ${userId}
        order by created_at desc, id limit 50`,
      this.sql<{ unread: number }[]>`
        select count(*)::int as unread from public.notifications where user_id = ${userId} and read_at is null`,
    ]);
    return { items, unread: count?.unread ?? 0 };
  }

  /** Marks the given ones as read, or all of them. */
  async read(userId: string, ids: string[] | undefined): Promise<void> {
    await this.sql`
      update public.notifications set read_at = now()
      where user_id = ${userId} and read_at is null ${ids ? this.sql`and id = any(${ids}::uuid[])` : this.sql``}`;
  }
}
