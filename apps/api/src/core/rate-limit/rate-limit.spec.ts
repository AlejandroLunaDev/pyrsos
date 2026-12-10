import { type CanActivate, Controller, type ExecutionContext, Get, type INestApplication } from '@nestjs/common';
import { APP_FILTER, APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard } from '@nestjs/throttler';
import { Test } from '@nestjs/testing';
import { AllExceptionsFilter } from '../http/all-exceptions.filter.js';
import { RateLimitModule } from './rate-limit.module.js';
import { AuthController } from '../../modules/auth/auth.controller.js';

vi.mock('../config/env.js', () => ({ env: {} }));

/** Stands in for AuthGuard with a fake token verifier: the bearer token is the user id. */
class FakeAuthGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const req = context.switchToHttp().getRequest();
    req.userId = req.headers.authorization?.split(' ')[1];
    return true;
  }
}

@Controller('ping')
class PingController {
  @Get()
  ping() {
    return 'pong';
  }
}

describe('Rate limit', () => {
  let app: INestApplication;
  let url: string;

  beforeEach(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [RateLimitModule],
      controllers: [PingController],
      providers: [
        // The same order as AppModule: who the person is, then how often they may call.
        { provide: APP_GUARD, useClass: FakeAuthGuard },
        { provide: APP_GUARD, useClass: ThrottlerGuard },
        { provide: APP_FILTER, useClass: AllExceptionsFilter },
      ],
    }).compile();
    app = moduleRef.createNestApplication();
    await app.listen(0, '127.0.0.1');
    url = `${await app.getUrl()}/ping`;
  });

  afterEach(() => app.close());

  const ping = (user: string) => fetch(url, { headers: { authorization: `Bearer ${user}` } });

  it('answers 429 on the 21st request of a person in a minute, and only for that person', async () => {
    for (let i = 0; i < 20; i++) expect((await ping('ana')).status).toBe(200);

    const res = await ping('ana');

    expect(res.status).toBe(429);
    expect(await res.json()).toEqual({
      error: {
        statusCode: 429,
        code: 'too_many_requests',
        message: 'Too many requests, take a short break and try again',
      },
    });
    expect((await ping('bia')).status).toBe(200);
  });
});

// THROTTLER:SKIP<name> is what @SkipThrottle({ burst: true, daily: true }) sets on a handler.
const skipped = (controller: { prototype: object }, method: string) => {
  const handler = Object.getOwnPropertyDescriptor(controller.prototype, method)?.value as object;
  return ['burst', 'daily'].every((name) => Reflect.getMetadata(`THROTTLER:SKIP${name}`, handler) === true);
};

describe('Which routes count', () => {
  it('a read of the person is never throttled: GET /auth/me', () => {
    expect(skipped(AuthController, 'me')).toBe(true);
  });

  it.each(['guest', 'session', 'refresh'])('sign-in still counts: POST /auth/%s', (method) => {
    expect(skipped(AuthController, method)).toBe(false);
  });
});
