import { StandardSchemaValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { WsAdapter } from '@nestjs/platform-ws';
import { AppModule } from './app.module.js';
import { AllExceptionsFilter } from './core/http/all-exceptions.filter.js';
import { validationFailed } from './core/http/api-error.js';
import { env } from './core/config/env.js';

const app = await NestFactory.create(AppModule);
// No CORS: the browser never calls this API, the web's server does (with x-internal-secret). The one exception is
// the /realtime WebSocket, opened with a one-time ticket (see NotificationsGateway).
app.useWebSocketAdapter(new WsAdapter(app));
app.useGlobalPipes(new StandardSchemaValidationPipe({ exceptionFactory: validationFailed }));
app.useGlobalFilters(new AllExceptionsFilter());
app.enableShutdownHooks();
await app.listen(env.PORT);
