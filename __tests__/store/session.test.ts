import * as Keychain from 'react-native-keychain';
import { AuthError, type AuthErrorCode } from '../../src/api/auth';
import { sessionVault } from '../../src/services/sessionVault';
import { createSessionStore } from '../../src/store/session';

const sourav = { id: '1', email: 'Allowed@Example.com', name: 'Allowed' };
const other = { id: '2', email: 'other@example.com', name: 'Other' };

/** A phone: what it stores outlives each run of the app. */
function phone() {
  const files = new Map<string, string>();
  const storage = { getString: (key: string) => files.get(key), set: (key: string, value: string) => files.set(key, value) };
  const api = {
    login: jest.fn(async (_email: string, _password: string) => ({ token: 'token-1', user: sourav })),
    currentUser: jest.fn(async (_token: string) => sourav),
  };
  const open = (allowedEmails: string[] | null = ['allowed@example.com']) =>
    createSessionStore({ api, vault: sessionVault, storage, allowedEmails });
  return { api, open, uninstall: () => files.clear() };
}

const fail = (code: AuthErrorCode) => async () => {
  throw new AuthError(code);
};

beforeEach(async () => {
  await Keychain.resetGenericPassword();
  jest.clearAllMocks();
});

test('logs in and stays logged in after a restart', async () => {
  const { open } = phone();
  const first = open();
  await first.getState().restore();
  expect(first.getState().status).toBe('signedOut');
  await first.getState().logIn(' allowed@example.com ', 'secret');
  expect(first.getState()).toMatchObject({ status: 'signedIn', user: sourav });

  const second = open();
  expect(second.getState().status).toBe('loading');
  await second.getState().restore();
  expect(second.getState()).toMatchObject({ status: 'signedIn', user: sourav });
});

test('sends the email trimmed and the password untouched', async () => {
  const { api, open } = phone();
  await open().getState().logIn(' allowed@example.com ', ' secret ');
  expect(api.login).toHaveBeenCalledWith('allowed@example.com', ' secret ');
});

test('keeps only the token and name, on this phone, never the password', async () => {
  const { open } = phone();
  await open().getState().logIn(sourav.email, 'secret-password');
  const [, saved, options] = (Keychain.setGenericPassword as jest.Mock).mock.calls[0];
  expect(saved).toContain('token-1');
  expect(saved).not.toContain('secret-password');
  expect(options.accessible).toBe(Keychain.ACCESSIBLE.WHEN_UNLOCKED_THIS_DEVICE_ONLY);
});

test('another account with a correct password is refused and nothing is kept', async () => {
  const { api, open } = phone();
  api.login.mockResolvedValueOnce({ token: 'token-2', user: other });
  const store = open();
  await expect(store.getState().logIn(other.email, 'secret')).rejects.toMatchObject({ code: 'not_allowed' });
  expect(store.getState().status).not.toBe('signedIn');
  expect(Keychain.setGenericPassword).not.toHaveBeenCalled();
});

test('more accounts can be allowed later without other changes', async () => {
  const { api, open } = phone();
  api.login.mockResolvedValueOnce({ token: 'token-2', user: other });
  const store = open(null);
  await store.getState().logIn(other.email, 'secret');
  expect(store.getState().user).toEqual(other);
});

test('a failed login passes on the reason', async () => {
  const { api, open } = phone();
  api.login.mockImplementationOnce(fail('invalid_credentials'));
  await expect(open().getState().logIn('a@b.co', 'x')).rejects.toMatchObject({ code: 'invalid_credentials' });
});

test.each(['offline', 'server'] as const)('stays logged in when the check fails with %s', async code => {
  const { api, open } = phone();
  await open().getState().logIn(sourav.email, 'x');
  api.currentUser.mockImplementationOnce(fail(code));
  const store = open();
  await store.getState().restore();
  expect(store.getState().status).toBe('signedIn');
});

test('does not wait for the server before opening', async () => {
  const { api, open } = phone();
  await open().getState().logIn(sourav.email, 'x');
  api.currentUser.mockImplementationOnce(() => new Promise(() => {}));
  const store = open();
  store.getState().restore();
  await new Promise<void>(resolve => setTimeout(() => resolve(), 0));
  expect(store.getState().status).toBe('signedIn');
});

test.each(['session_expired', 'not_allowed'] as const)('logs out and says why when the server answers %s', async code => {
  const { api, open } = phone();
  await open().getState().logIn(sourav.email, 'x');
  api.currentUser.mockImplementationOnce(fail(code));
  const store = open();
  await store.getState().restore();
  expect(store.getState()).toMatchObject({ status: 'signedOut', user: undefined, ended: code });
  const next = open();
  await next.getState().restore();
  expect(next.getState().status).toBe('signedOut');
});

test('a stored account that is no longer allowed is logged out', async () => {
  const { open } = phone();
  await open().getState().logIn(sourav.email, 'x');
  const store = open(['someone-else@example.com']);
  await store.getState().restore();
  expect(store.getState().status).toBe('signedOut');
});

test('a late session check does not undo a new login', async () => {
  const { api, open } = phone();
  await open().getState().logIn(sourav.email, 'x');
  let reject!: (error: Error) => void;
  api.currentUser.mockImplementationOnce(() => new Promise((_resolve, no) => (reject = no)));
  const store = open();
  const restoring = store.getState().restore();
  await new Promise<void>(resolve => setTimeout(() => resolve(), 0));
  await store.getState().logOut();
  api.login.mockResolvedValueOnce({ token: 'token-3', user: sourav });
  await store.getState().logIn(sourav.email, 'x');
  reject(new AuthError('session_expired'));
  await restoring;
  expect(store.getState().status).toBe('signedIn');
});

test('logging out forgets the session', async () => {
  const { open } = phone();
  const store = open();
  await store.getState().logIn(sourav.email, 'x');
  await store.getState().logOut();
  expect(store.getState()).toMatchObject({ status: 'signedOut', user: undefined });
  expect(await Keychain.getGenericPassword()).toBe(false);
});

test('a reinstalled app does not reuse what iOS kept in the Keychain', async () => {
  const { open, uninstall } = phone();
  await open().getState().logIn(sourav.email, 'x');
  uninstall();
  const store = open();
  await store.getState().restore();
  expect(store.getState().status).toBe('signedOut');
  expect(await Keychain.getGenericPassword()).toBe(false);
});

test('unreadable storage means logging in again, not a crash', async () => {
  const { open } = phone();
  await open().getState().logIn(sourav.email, 'x');
  (Keychain.getGenericPassword as jest.Mock).mockRejectedValueOnce(new Error('locked'));
  const store = open();
  await store.getState().restore();
  expect(store.getState().status).toBe('signedOut');
});
