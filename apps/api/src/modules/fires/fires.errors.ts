import type { FiresErrorCode } from '@repo/contracts';
import { ApiError } from '../../core/http/api-error.js';

export const fireNotFound = () =>
  new ApiError(404, 'fire_not_found' satisfies FiresErrorCode, 'Fire not found');
