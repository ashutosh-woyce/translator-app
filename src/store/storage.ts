import { createMMKV } from 'react-native-mmkv';

export interface KeyValueStorage {
  getString(key: string): string | undefined;
  set(key: string, value: string): void;
}

const SCHEMA_VERSION = 1;

export type Fields = Record<string, unknown>;

/** Returns {} when nothing usable is stored, so a damaged file never stops the app opening. */
export function load(storage: KeyValueStorage, key: string): Fields {
  try {
    const parsed = JSON.parse(storage.getString(key) ?? 'null');
    const usable = parsed?.schemaVersion === SCHEMA_VERSION && typeof parsed.data === 'object';
    return usable && parsed.data ? parsed.data : {};
  } catch {
    return {};
  }
}

export function save(storage: KeyValueStorage, key: string, data: object) {
  storage.set(key, JSON.stringify({ schemaVersion: SCHEMA_VERSION, data }));
}

export const deviceStorage: KeyValueStorage = createMMKV({ id: 'vozpuente' });
