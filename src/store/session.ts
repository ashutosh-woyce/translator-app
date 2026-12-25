import { create } from 'zustand';
import { AuthError, createAuthApi, type AuthApi, type AuthErrorCode, type User } from '../api/auth';
import { ALLOWED_EMAILS, AUTH_API_URL } from '../constants/auth';
import { sessionVault, type SessionVault } from '../services/sessionVault';
import { deviceStorage, type KeyValueStorage } from './storage';

export interface SessionState {
  status: 'loading' | 'signedOut' | 'signedIn';
  user?: User;
  /** Why the app logged the person out by itself. */
  ended?: AuthErrorCode;
  /** Opens the stored session, then checks it with the server when there is a connection. */
  restore(): Promise<void>;
  /** Rejects with an AuthError. */
  logIn(email: string, password: string): Promise<void>;
  logOut(): Promise<void>;
}

/** iOS keeps Keychain items when an app is deleted, but not this. */
const INSTALLED_KEY = 'session-saved';

interface Deps {
  api: AuthApi;
  vault: SessionVault;
  storage: KeyValueStorage;
  allowedEmails: string[] | null;
}

export function createSessionStore({ api, vault, storage, allowedEmails }: Deps) {
  /** The token in use, so that a late answer about an older one is ignored. */
  let current: string | undefined;
  const isAllowed = (user: User) => allowedEmails === null || allowedEmails.includes(user.email.trim().toLowerCase());

  return create<SessionState>()(set => {
    async function end(ended?: AuthErrorCode) {
      current = undefined;
      set({ status: 'signedOut', user: undefined, ended });
      await vault.clear().catch(() => {});
    }

    return {
      status: 'loading',
      async restore() {
        const session = storage.getString(INSTALLED_KEY) ? await vault.read().catch(() => undefined) : undefined;
        if (!session || !isAllowed(session.user)) {
          await end();
          return;
        }
        const { token, user } = session;
        current = token;
        set({ status: 'signedIn', user, ended: undefined });
        try {
          const latest = await api.currentUser(token);
          if (current === token && !isAllowed(latest)) await end('not_allowed');
        } catch (error) {
          // Without a connection the app keeps working. Only the server's refusal ends a session.
          const code = error instanceof AuthError ? error.code : 'server';
          if (current === token && (code === 'session_expired' || code === 'not_allowed')) await end(code);
        }
      },
      async logIn(email, password) {
        const session = await api.login(email.trim(), password);
        if (!isAllowed(session.user)) throw new AuthError('not_allowed');
        // If saving fails, the login still works until the app closes.
        await vault
          .write(session)
          .then(() => storage.set(INSTALLED_KEY, 'yes'))
          .catch(() => {});
        current = session.token;
        set({ status: 'signedIn', user: session.user, ended: undefined });
      },
      logOut: () => end(),
    };
  });
}

export const useSession = createSessionStore({
  api: createAuthApi(AUTH_API_URL),
  vault: sessionVault,
  storage: deviceStorage,
  allowedEmails: ALLOWED_EMAILS,
});
