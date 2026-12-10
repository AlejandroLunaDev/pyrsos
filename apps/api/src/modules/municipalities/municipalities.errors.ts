import { ApiError } from '../../core/http/api-error.js';

export const municipalityNotFound = () =>
  new ApiError(404, 'municipality_not_found', 'Municipality not found');
export const weatherUnavailable = () =>
  new ApiError(503, 'weather_unavailable', 'Weather is unavailable right now');
