import type { NotificationsPage, RealtimeTicket } from '@repo/contracts';
import { Body, Controller, Delete, Get, HttpCode, Post } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { z } from 'zod';
import { Public } from '../auth/public.decorator.js';
import { UserId } from '../auth/user-id.decorator.js';
import { PushSender } from './notifications.push.js';
import { NotificationsGateway } from './notifications.gateway.js';
import { NotificationsService } from './notifications.service.js';

const subscription = z
  .object({
    endpoint: z.url().max(1000),
    keys: z.object({ p256dh: z.string().min(10).max(200), auth: z.string().min(8).max(100) }),
  })
  .strip();
const endpointBody = z.object({ endpoint: z.url().max(1000) }).strip();
const readBody = z.object({ ids: z.array(z.uuid()).min(1).max(100).optional() }).strict();

/** My notifications and the ticket to hear them live. Every route needs a session. */
@Controller()
export class NotificationsController {
  constructor(
    private readonly notifications: NotificationsService,
    private readonly gateway: NotificationsGateway,
    private readonly pushSender: PushSender,
  ) {}

  /** Null while push is not configured: the web then does not ask for permission. */
  @Public()
  @Get('push/public-key')
  publicKey(): { publicKey: string | null } {
    return { publicKey: this.pushSender.publicKey() };
  }

  @Post('me/push-subscriptions')
  @HttpCode(204)
  subscribe(@UserId() userId: string, @Body({ schema: subscription }) body: z.infer<typeof subscription>) {
    return this.pushSender.subscribe(userId, body);
  }

  @Delete('me/push-subscriptions')
  @HttpCode(204)
  unsubscribe(@UserId() userId: string, @Body({ schema: endpointBody }) body: z.infer<typeof endpointBody>) {
    return this.pushSender.unsubscribe(userId, body.endpoint);
  }

  @Get('me/notifications')
  @SkipThrottle({ burst: true, daily: true })
  list(@UserId() userId: string): Promise<NotificationsPage> {
    return this.notifications.list(userId);
  }

  @Post('me/notifications/read')
  @HttpCode(204)
  read(@UserId() userId: string, @Body({ schema: readBody }) body: z.infer<typeof readBody>): Promise<void> {
    return this.notifications.read(userId, body.ids);
  }

  @Post('me/realtime-ticket')
  ticket(@UserId() userId: string): RealtimeTicket {
    return this.gateway.ticket(userId);
  }
}
