import { ApiError } from '../../core/http/api-error.js';

export const itemNotFound = () => new ApiError(404, 'item_not_found', 'Item not found');
