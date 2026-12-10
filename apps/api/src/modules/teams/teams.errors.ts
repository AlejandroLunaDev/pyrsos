import type { TeamsErrorCode } from '@repo/contracts';
import { ApiError } from '../../core/http/api-error.js';

const error = (status: number, code: TeamsErrorCode, message: string) =>
  new ApiError(status, code, message);

/** Also what a team I do not belong to answers: its existence is not disclosed. */
export const teamNotFound = () =>
  error(404, 'team_not_found', 'Team not found');
export const notTeamCoordinator = () =>
  error(
    403,
    'not_team_coordinator',
    'Only a coordinator of this team can do this',
  );
export const memberNotFound = () =>
  error(404, 'member_not_found', 'Member not found');
export const lastCoordinator = () =>
  error(409, 'last_coordinator', 'A team needs at least one coordinator');
export const inviteNotFound = () =>
  error(404, 'invite_not_found', 'Invite not found');
export const inviteInvalid = () =>
  error(410, 'invite_invalid', 'This invite has expired or was used up');
