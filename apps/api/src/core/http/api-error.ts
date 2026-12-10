import { HttpException } from '@nestjs/common';

/** What a Standard Schema library (zod) reports for each invalid value. */
type Issue = { readonly message: string; readonly path?: ReadonlyArray<PropertyKey | { readonly key: PropertyKey }> };

/**
 * An error with its own code (Arandu ADR-0006). Modules never throw it inline: each one names its errors in
 * `<module>.errors.ts` (`export const itemNotFound = () => new ApiError(404, 'item_not_found', 'Item not found')`).
 */
export class ApiError extends HttpException {
  constructor(
    status: number,
    readonly code: string,
    message: string,
    readonly details?: Record<string, string[]>,
  ) {
    super(message, status);
  }
}

/** A request that fails its schema: 400 `validation_failed`, with the messages grouped by field. */
export function validationFailed(issues: readonly Issue[]): ApiError {
  const details: Record<string, string[]> = {};
  for (const issue of issues) {
    const field = issue.path?.map((p) => String(typeof p === 'object' ? p.key : p)).join('.') || '_';
    (details[field] ??= []).push(issue.message);
  }
  return new ApiError(400, 'validation_failed', 'The request is not valid', details);
}
