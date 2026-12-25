import { create } from 'zustand';
import type { Lang, SpanishVoice } from '../api/types';
import { deviceLanguage } from '../localization';
import type { ThemePreference } from '../theme/ThemeProvider';
import { deviceStorage, load, save, type Fields, type KeyValueStorage } from './storage';

export interface Settings {
  appLanguage: Lang;
  theme: ThemePreference;
  spanishVoice: SpanishVoice;
  slow: boolean;
  autoPlay: boolean;
  keepHistory: boolean;
  /** The language being translated from. */
  from: Lang;
  setupDone: boolean;
}

export type SettingsState = Settings & { update(changes: Partial<Settings>): void };

const language = deviceLanguage();

export const DEFAULT_SETTINGS: Settings = {
  appLanguage: language,
  theme: 'system',
  spanishVoice: 'es-MX',
  slow: false,
  autoPlay: true,
  keepHistory: true,
  from: language,
  setupDone: false,
};

const LANGS = ['en', 'es'];
const isBoolean = (value: unknown) => typeof value === 'boolean';
const VALID: { [K in keyof Settings]: (value: unknown) => boolean } = {
  appLanguage: value => LANGS.includes(value as string),
  theme: value => ['system', 'light', 'dark'].includes(value as string),
  spanishVoice: value => ['es-MX', 'es-US', 'es-ES'].includes(value as string),
  slow: isBoolean,
  autoPlay: isBoolean,
  keepHistory: isBoolean,
  from: value => LANGS.includes(value as string),
  setupDone: isBoolean,
};
const KEYS = Object.keys(VALID) as Array<keyof Settings>;

const pick = (source: Fields, keep: (key: keyof Settings) => boolean) =>
  Object.fromEntries(KEYS.filter(keep).map(key => [key, source[key]]));

export function createSettingsStore(storage: KeyValueStorage) {
  const stored = load(storage, 'settings');
  return create<SettingsState>()((set, get) => ({
    ...DEFAULT_SETTINGS,
    ...pick(stored, key => VALID[key](stored[key])),
    update(changes) {
      set(changes);
      save(storage, 'settings', pick({ ...get() }, () => true));
    },
  }));
}

export const useSettings = createSettingsStore(deviceStorage);
