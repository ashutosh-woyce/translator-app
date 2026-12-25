export type AuthErrorCode =
  | 'invalid_credentials'
  | 'not_allowed'
  | 'too_many_attempts'
  | 'session_expired'
  | 'offline'
  | 'server';

export class AuthError extends Error {
  constructor(readonly code: AuthErrorCode) {
    super(code);
    this.name = 'AuthError';
  }
}

export interface User {
  id: string;
  email: string;
  name: string;
}
export interface Session {
  token: string;
  user: User;
}

export interface AuthApi {
  login(email: string, password: string): Promise<Session>;
  /** Fails with session_expired when the server no longer accepts the token. */
  currentUser(token: string): Promise<User>;
}

/** Long enough for the server to wake up. */
const TIMEOUT_MS = 30000;

type Codes = Record<number, AuthErrorCode>;
const LOGIN_CODES: Codes = {
  400: 'invalid_credentials',
  401: 'invalid_credentials',
  403: 'not_allowed',
  429: 'too_many_attempts',
};
const SESSION_CODES: Codes = { 401: 'session_expired', 403: 'not_allowed', 404: 'session_expired' };

export function isUser(value: unknown): value is User {
  const user = value as User | null | undefined;
  return typeof user?.id === 'string' && typeof user.email === 'string' && typeof user.name === 'string';
}

function readUser(value: unknown): User {
  if (!isUser(value)) throw new AuthError('server');
  return { id: value.id, email: value.email, name: value.name };
}

export function createAuthApi(baseUrl: string, send: typeof fetch = (...args) => fetch(...args)): AuthApi {
  async function request(path: string, options: RequestInit, codes: Codes) {
    const timeout = new AbortController();
    const timer = setTimeout(() => timeout.abort(), TIMEOUT_MS);
    try {
      const response = await send(baseUrl + path, { ...options, signal: timeout.signal });
      if (!response.ok) throw new AuthError(codes[response.status] ?? 'server');
      const body = await response.json().catch(() => undefined);
      return body?.data;
    } catch (error) {
      if (error instanceof AuthError) throw error;
      throw new AuthError(timeout.signal.aborted ? 'server' : 'offline');
    } finally {
      clearTimeout(timer);
    }
  }

  return {
    async login(email, password) {
      const data = await request(
        '/api/auth/login',
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email, password }),
        },
        LOGIN_CODES,
      );
      if (typeof data?.token !== 'string') throw new AuthError('server');
      return { token: data.token, user: readUser(data.user) };
    },
    async currentUser(token) {
      return readUser(await request('/api/auth/me', { headers: { Authorization: `Bearer ${token}` } }, SESSION_CODES));
    },
  };
}
