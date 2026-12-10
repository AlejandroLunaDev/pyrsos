import type { TeamsErrorCode } from '@repo/contracts';
import { ApiError } from '../../core/http/api-error.js';

const error = (status: number, code: TeamsErrorCode, message: string) =>
  new ApiError(status, code, message);

/** Also what a dispatch I can not see answers: its existence is not disclosed. */
export const dispatchNotFound = () =>
  error(404, 'dispatch_not_found', 'Dispatch not found');
export const fireNotFound = () =>
  error(404, 'fire_not_found', 'Fire not found');
export const assigneeNotBrigadista = () =>
  error(
    422,
    'assignee_not_brigadista',
    'Every assignee must be a brigadista of this team',
  );
export const invalidStatusTransition = () =>
  error(
    409,
    'invalid_status_transition',
    'This dispatch cannot move to that status',
  );
export const noOpenDispatch = () =>
  error(
    409,
    'no_open_dispatch',
    'Location is only shared during an open dispatch',
  );
