import type { NotificationsPage, RealtimeTicket } from '@repo/contracts';
import { Body, Controller, Get, HttpCode, Post } from '@nestjs/common';
import { SkipThrottle } from '@nestjs/throttler';
import { z } from 'zod';
import { UserId } from '../auth/user-id.decorator.js';
import { NotificationsGateway } from './notifications.gateway.js';
import { NotificationsService } from './notifications.service.js';

const readBody = z.object({ ids: z.array(z.uuid()).min(1).max(100).optional() }).strict();

/** My notifications and the ticket to hear them live. Every route needs a session. */
@Controller('me')
export class NotificationsController {
  constructor(
    private readonly notifications: NotificationsService,
    private readonly gateway: NotificationsGateway,
  ) {}

  @Get('notifications')
  @SkipThrottle({ burst: true, daily: true })
  list(@UserId() userId: string): Promise<NotificationsPage> {
    return this.notifications.list(userId);
  }

  @Post('notifications/read')
  @HttpCode(204)
  read(@UserId() userId: string, @Body({ schema: readBody }) body: z.infer<typeof readBody>): Promise<void> {
    return this.notifications.read(userId, body.ids);
  }

  @Post('realtime-ticket')
  ticket(@UserId() userId: string): RealtimeTicket {
    return this.gateway.ticket(userId);
  }
}
