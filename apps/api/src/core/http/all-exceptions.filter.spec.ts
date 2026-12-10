import { NotFoundException } from '@nestjs/common';
import { errorBody } from './all-exceptions.filter.js';
import { ApiError, validationFailed } from './api-error.js';

describe('errorBody', () => {
  it('keeps a named error and its code', () => {
    expect(errorBody(new ApiError(404, 'item_not_found', 'Item not found'))).toEqual({
      error: { statusCode: 404, code: 'item_not_found', message: 'Item not found' },
    });
  });

  it('gives a bare Nest exception its status name as code', () => {
    expect(errorBody(new NotFoundException()).error.code).toBe('not_found');
  });

  it('groups validation messages by field', () => {
    const body = errorBody(validationFailed([{ message: 'Too big', path: ['pageSize'] }]));
    expect(body.error).toMatchObject({ statusCode: 400, code: 'validation_failed', details: { pageSize: ['Too big'] } });
  });

  it('turns a unique violation into a 409 and hides anything unexpected', () => {
    expect(errorBody({ code: '23505' }).error.statusCode).toBe(409);
    expect(errorBody(new Error('secret detail'))).toEqual({
      error: { statusCode: 500, code: 'internal_error', message: 'Something went wrong' },
    });
  });
});
