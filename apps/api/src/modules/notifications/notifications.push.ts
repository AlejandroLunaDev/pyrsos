import type { Notification } from '@repo/contracts';
import { Inject, Injectable, Logger } from '@nestjs/common';
import * as webpush from 'web-push';
import { env } from '../../core/config/env.js';
import { SQL, type Sql } from '../../core/database/database.module.js';

const enabled = Boolean(env.VAPID_PUBLIC_KEY && env.VAPID_PRIVATE_KEY && env.VAPID_SUBJECT);
if (enabled) webpush.setVapidDetails(env.VAPID_SUBJECT!, env.VAPID_PUBLIC_KEY!, env.VAPID_PRIVATE_KEY!);

/** Web Push to every browser a person subscribed; a subscription the push service no longer knows is dropped. */
@Injectable()
export class PushSender {
  private readonly logger = new Logger('Push');

  constructor(@Inject(SQL) private readonly sql: Sql) {}

  publicKey(): string | null {
    return enabled ? env.VAPID_PUBLIC_KEY! : null;
  }

  async subscribe(userId: string, s: { endpoint: string; keys: { p256dh: string; auth: string } }) {
    await this.sql`
      insert into public.push_subscriptions (endpoint, user_id, p256dh, auth)
      values (${s.endpoint}, ${userId}, ${s.keys.p256dh}, ${s.keys.auth})
      on conflict (endpoint) do update set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth`;
  }

  async unsubscribe(userId: string, endpoint: string) {
    await this.sql`delete from public.push_subscriptions where endpoint = ${endpoint} and user_id = ${userId}`;
  }

  async send(userId: string, notification: Notification): Promise<void> {
    if (!enabled) return;
    const subs = await this.sql<{ endpoint: string; p256dh: string; auth: string }[]>`
      select endpoint, p256dh, auth from public.push_subscriptions where user_id = ${userId}`;
    await Promise.all(
      subs.map(async (s) => {
        try {
          await webpush.sendNotification(
            { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
            JSON.stringify(notification),
            { TTL: 3600, urgency: notification.kind === 'dispatch_created' ? 'high' : 'normal' },
          );
        } catch (error) {
          const status = (error as { statusCode?: number }).statusCode;
          if (status === 404 || status === 410)
            await this.sql`delete from public.push_subscriptions where endpoint = ${s.endpoint}`;
          else this.logger.warn(`push failed: ${status ?? (error as Error).message}`);
        }
      }),
    );
  }
}
