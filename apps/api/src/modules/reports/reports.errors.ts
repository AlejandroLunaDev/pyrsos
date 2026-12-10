import type { TeamsErrorCode } from '@repo/contracts';
import { ApiError } from '../../core/http/api-error.js';

export const reportNotFound = () =>
  new ApiError(404, 'report_not_found' satisfies TeamsErrorCode, 'Report not found');
