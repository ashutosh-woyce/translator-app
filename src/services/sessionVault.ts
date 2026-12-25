import * as Keychain from 'react-native-keychain';
import { isUser, type Session } from '../api/auth';

const SERVICE = 'com.vozpuente.session';

export interface SessionVault {
  read(): Promise<Session | undefined>;
  write(session: Session): Promise<void>;
  clear(): Promise<void>;
}

/** Keeps the session in the iOS Keychain or Android Keystore. It never leaves this phone, even in a backup. */
export const sessionVault: SessionVault = {
  async read() {
    const stored = await Keychain.getGenericPassword({ service: SERVICE });
    if (!stored) return undefined;
    const session = JSON.parse(stored.password);
    return typeof session?.token === 'string' && isUser(session.user) ? session : undefined;
  },
  async write(session) {
    await Keychain.setGenericPassword('session', JSON.stringify(session), {
      service: SERVICE,
      accessible: Keychain.ACCESSIBLE.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    });
  },
  async clear() {
    await Keychain.resetGenericPassword({ service: SERVICE });
  },
};
