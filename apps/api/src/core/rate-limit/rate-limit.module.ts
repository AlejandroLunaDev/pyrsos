import { Module } from '@nestjs/common';
import { ThrottlerModule } from '@nestjs/throttler';

/**
 * Caps requests per signed-in person (per browser IP on public routes), so no one can flood the API or drain a paid
 * key behind it. ThrottlerGuard must run after AuthGuard, which sets the person (see AppModule). A read that costs
 * nothing opts out with `@SkipThrottle({ burst: true, daily: true })`.
 * shortcut: counters live in this instance's memory; move them to Redis if the API ever runs on more than one.
 */
@Module({
  imports: [
    ThrottlerModule.forRoot({
      throttlers: [
        { name: 'burst', ttl: 60_000, limit: 20 },
        { name: 'daily', ttl: 86_400_000, limit: 300 },
      ],
      // clientIp is the browser's, forwarded by the web server; ip is the socket's.
      getTracker: (request: { userId?: string; clientIp?: string; ip?: string }) =>
        request.userId ?? request.clientIp ?? request.ip ?? 'unknown',
      errorMessage: 'Too many requests, take a short break and try again',
    }),
  ],
  exports: [ThrottlerModule],
})
export class RateLimitModule {}
