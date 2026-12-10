import type { TeamsErrorCode } from '@repo/contracts';
import { ApiError } from '../../core/http/api-error.js';

const error = (status: number, code: TeamsErrorCode, message: string) =>
  new ApiError(status, code, message);

/** Also someone else's base: its existence is not disclosed. */
export const baseNotFound = () =>
  error(404, 'base_not_found', 'Base not found');
export const baseLimit = () =>
  error(409, 'base_limit', 'At most 10 bases per person');
