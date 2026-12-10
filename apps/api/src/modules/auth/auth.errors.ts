import type { AuthErrorCode } from '@repo/contracts';
import { ApiError } from '../../core/http/api-error.js';

const error = (status: number, code: AuthErrorCode, message: string) =>
  new ApiError(status, code, message);

export const unauthorized = () => error(401, 'unauthorized', 'Sign in again');

export const invalidIdentityToken = () =>
  error(401, 'invalid_identity_token', 'Invalid identity token');

export const invalidRefreshToken = () =>
  error(401, 'invalid_refresh_token', 'Invalid refresh token');

export const refreshDeadlinePassed = () =>
  error(408, 'refresh_deadline_passed', 'The refresh deadline has passed');

export const userBanned = () =>
  error(403, 'user_banned', 'This account is banned');

export const identityUnavailable = () =>
  error(
    503,
    'identity_unavailable',
    'Sign-in is unavailable right now, try again in a moment',
  );
