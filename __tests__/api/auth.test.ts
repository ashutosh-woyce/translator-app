import { AuthError, createAuthApi } from '../../src/api/auth';

const user = { id: '1', email: 'someone@example.com', name: 'Someone' };
const fetchMock = jest.fn();
const api = createAuthApi('https://api.test', fetchMock);

const reply = (status: number, body: unknown) =>
  fetchMock.mockResolvedValueOnce({ ok: status < 300, status, json: async () => body });
const failure = (promise: Promise<unknown>) =>
  promise.then(
    () => 'no error',
    error => (error instanceof AuthError ? error.code : error),
  );

beforeEach(() => fetchMock.mockReset());

test('sends the login to the existing route and returns the session', async () => {
  reply(200, { success: true, data: { token: 'abc', user: { ...user, role: 'owner' } } });
  await expect(api.login(user.email, 'secret')).resolves.toEqual({ token: 'abc', user });
  const [url, request] = fetchMock.mock.calls[0];
  expect(url).toBe('https://api.test/api/auth/login');
  expect(request).toMatchObject({ method: 'POST', body: JSON.stringify({ email: user.email, password: 'secret' }) });
});

test.each([
  [400, 'invalid_credentials'],
  [401, 'invalid_credentials'],
  [403, 'not_allowed'],
  [429, 'too_many_attempts'],
  [500, 'server'],
  [404, 'server'],
])('login status %i means %s', async (status, code) => {
  reply(status, { success: false, message: 'no' });
  expect(await failure(api.login('a@b.co', 'x'))).toBe(code);
});

test('no connection, a page instead of data, and a missing token are told apart', async () => {
  fetchMock.mockRejectedValueOnce(new TypeError('Network request failed'));
  expect(await failure(api.login('a@b.co', 'x'))).toBe('offline');
  fetchMock.mockResolvedValueOnce({ ok: true, status: 200, json: async () => JSON.parse('<html>') });
  expect(await failure(api.login('a@b.co', 'x'))).toBe('server');
  reply(200, { success: true, data: { user } });
  expect(await failure(api.login('a@b.co', 'x'))).toBe('server');
});

test('gives up on a server that never answers', async () => {
  jest.useFakeTimers();
  fetchMock.mockImplementationOnce(
    (_url, { signal }) =>
      new Promise((_resolve, reject) => signal.addEventListener('abort', () => reject(new Error('Aborted')))),
  );
  const result = failure(api.login('a@b.co', 'x'));
  await jest.advanceTimersByTimeAsync(30000);
  expect(await result).toBe('server');
  jest.useRealTimers();
});

test('checks a session with its token', async () => {
  reply(200, { success: true, data: user });
  await expect(api.currentUser('abc')).resolves.toEqual(user);
  const [url, request] = fetchMock.mock.calls[0];
  expect(url).toBe('https://api.test/api/auth/me');
  expect(request.headers.Authorization).toBe('Bearer abc');
});

test.each([
  [401, 'session_expired'],
  [404, 'session_expired'],
  [403, 'not_allowed'],
  [503, 'server'],
])('session check status %i means %s', async (status, code) => {
  reply(status, { success: false });
  expect(await failure(api.currentUser('abc'))).toBe(code);
});
