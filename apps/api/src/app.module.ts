import { Controller, Get, Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { SkipThrottle, ThrottlerGuard } from '@nestjs/throttler';
import { DatabaseModule } from './core/database/database.module.js';
import { RateLimitModule } from './core/rate-limit/rate-limit.module.js';
import { AuthGuard } from './modules/auth/auth.guard.js';
import { AuthModule } from './modules/auth/auth.module.js';
import { OpenToBrowsers } from './modules/auth/public.decorator.js';
import { DispatchesModule } from './modules/dispatches/dispatches.module.js';
import { FiresModule } from './modules/fires/fires.module.js';
import { IngestModule } from './modules/ingest/ingest.module.js';
import { MunicipalitiesModule } from './modules/municipalities/municipalities.module.js';
import { TeamsModule } from './modules/teams/teams.module.js';
import { BasesModule } from './modules/bases/bases.module.js';
import { AlertsModule } from './modules/alerts/alerts.module.js';
import { ProfileModule } from './modules/profile/profile.module.js';
import { ReportsModule } from './modules/reports/reports.module.js';
import { AiModule } from './core/ai/ai.module.js';
import { ScheduleModule } from '@nestjs/schedule';
import { AssistantModule } from './modules/assistant/assistant.module.js';
import { NotificationsModule } from './modules/notifications/notifications.module.js';

/** Health check: public and never rate limited, or Render's checks and an uptime pinger would mark the API down. */
@OpenToBrowsers()
// Named: a bare @SkipThrottle() skips only a throttler called "default".
@SkipThrottle({ burst: true, daily: true })
@Controller('health')
class HealthController {
  /** Render's health check; also what an uptime pinger hits so the free instance does not sleep. */
  @Get()
  health(): { ok: true } {
    return { ok: true };
  }
}

@Module({
  imports: [DatabaseModule, RateLimitModule, AuthModule, IngestModule, MunicipalitiesModule, FiresModule, TeamsModule, DispatchesModule, BasesModule, AlertsModule, ProfileModule, ReportsModule, AiModule, AssistantModule, NotificationsModule, ScheduleModule.forRoot()],
  controllers: [HealthController],
  providers: [
    // Global guards run in this order: who the person is first, then how often they may call.
    { provide: APP_GUARD, useExisting: AuthGuard },
    { provide: APP_GUARD, useClass: ThrottlerGuard },
  ],
})
export class AppModule {}
