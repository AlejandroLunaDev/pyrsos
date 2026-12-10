import type { TeamsErrorCode } from '@repo/contracts';
import { ApiError } from '../../core/http/api-error.js';

const error = (status: number, code: TeamsErrorCode, message: string) =>
  new ApiError(status, code, message);

/** Also someone else's: its existence is not disclosed. */
export const conversationNotFound = () =>
  error(404, 'conversation_not_found', 'Conversation not found');
export const memoryNotFound = () =>
  error(404, 'memory_not_found', 'Memory not found');
export const assistantUnavailable = () =>
  error(503, 'assistant_unavailable', 'The assistant is unavailable right now');
