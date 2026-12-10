import { Global, Module } from '@nestjs/common';
import { NotificationsController } from './notifications.controller.js';
import { NotificationsGateway } from './notifications.gateway.js';
import { PushSender } from './notifications.push.js';
import { NotificationsService } from './notifications.service.js';

/** Global: every module injects NotificationsService and sends its events; the wording is in the catalog. */
@Global()
@Module({
  controllers: [NotificationsController],
  providers: [NotificationsService, NotificationsGateway, PushSender],
  exports: [NotificationsService],
})
export class NotificationsModule {}
