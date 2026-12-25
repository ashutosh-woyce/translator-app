export const ERROR_CODES = [
  'mic_denied',
  'speech_unavailable',
  'speech_language_missing',
  'translation_language_missing',
  'offline',
  'needs_wifi',
  'low_storage',
  'download_failed',
  'no_speech',
  'interrupted',
  'translation_failed',
  'voice_missing',
  'cancelled',
  'unknown',
] as const;
export type ErrorCode = (typeof ERROR_CODES)[number];

export class AppError extends Error {
  constructor(readonly code: ErrorCode, detail?: string) {
    super(detail ?? code);
    this.name = 'AppError';
  }
}

export function toErrorCode(code: unknown): ErrorCode {
  return ERROR_CODES.find(known => known === code) ?? 'unknown';
}

export function toAppError(error: unknown): AppError {
  if (error instanceof AppError) return error;
  const { code, message } = (error ?? {}) as { code?: unknown; message?: unknown };
  return new AppError(toErrorCode(code), typeof message === 'string' ? message : undefined);
}

/** Awaits a native call and converts any rejection to an AppError. */
export async function guard<T>(call: () => Promise<T>): Promise<T> {
  try {
    return await call();
  } catch (error) {
    throw toAppError(error);
  }
}
