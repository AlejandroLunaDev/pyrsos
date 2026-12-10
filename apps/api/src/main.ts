import { StandardSchemaValidationPipe } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { AppModule } from './app.module.js';
import { AllExceptionsFilter } from './core/http/all-exceptions.filter.js';
import { validationFailed } from './core/http/api-error.js';
import { env } from './core/config/env.js';

const app = await NestFactory.create(AppModule);
// No CORS: the browser never calls this API, the web's server does (with x-internal-secret).
app.useGlobalPipes(new StandardSchemaValidationPipe({ exceptionFactory: validationFailed }));
app.useGlobalFilters(new AllExceptionsFilter());
app.enableShutdownHooks();
await app.listen(env.PORT);
