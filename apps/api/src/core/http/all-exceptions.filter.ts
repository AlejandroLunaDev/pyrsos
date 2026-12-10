import { type ArgumentsHost, Catch, type ExceptionFilter, HttpException, HttpStatus, Logger } from '@nestjs/common';
import type { ApiErrorBody } from '@repo/contracts';
import type { Response } from 'express';
import { ApiError } from './api-error.js';

/** The body of any error: always wrapped, always with a code. No path, timestamp or stack. */
export function errorBody(exception: unknown): ApiErrorBody {
  if (exception instanceof ApiError) {
    const status = exception.getStatus();
    const { details } = exception;
    return { error: { statusCode: status, code: exception.code, message: exception.message, ...(details && { details }) } };
  }
  if (exception instanceof HttpException) {
    const status = exception.getStatus();
    const code = String(HttpStatus[status] ?? 'error').toLowerCase();
    return { error: { statusCode: status, code, message: exception.message } };
  }
  // A Postgres unique violation: the row already exists.
  if ((exception as { code?: unknown })?.code === '23505') {
    return { error: { statusCode: 409, code: 'conflict', message: 'It already exists' } };
  }
  return { error: { statusCode: 500, code: 'internal_error', message: 'Something went wrong' } };
}

@Catch()
export class AllExceptionsFilter implements ExceptionFilter {
  private readonly logger = new Logger('Errors');

  catch(exception: unknown, host: ArgumentsHost): void {
    const body = errorBody(exception);
    if (body.error.statusCode >= 500) this.logger.error(exception);
    host.switchToHttp().getResponse<Response>().status(body.error.statusCode).json(body);
  }
}
