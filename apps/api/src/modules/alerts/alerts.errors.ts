import type { TeamsErrorCode } from '@repo/contracts';
import { ApiError } from '../../core/http/api-error.js';

export const alertNotFound = () =>
  new ApiError(404, 'alert_not_found' satisfies TeamsErrorCode, 'Alert not found');
