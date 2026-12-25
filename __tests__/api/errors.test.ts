import { AppError, toAppError } from '../../src/api/errors';

test('keeps a known native error code', () => {
  const error = toAppError({ code: 'offline', message: 'no network' });
  expect(error).toBeInstanceOf(AppError);
  expect(error.code).toBe('offline');
});

test('maps an unrecognised failure to unknown', () => {
  expect(toAppError(new Error('x')).code).toBe('unknown');
  expect(toAppError({ code: 'EUNSPECIFIED' }).code).toBe('unknown');
  expect(toAppError(undefined).code).toBe('unknown');
});

test('returns an AppError unchanged', () => {
  const error = new AppError('no_speech');
  expect(toAppError(error)).toBe(error);
});
