import type { ErrorCode } from './errors';

export type Lang = 'en' | 'es';
export type SpanishVoice = 'es-MX' | 'es-US' | 'es-ES';
export type SpeechLocale = 'en-US' | SpanishVoice;

export const RESOURCE_STATUSES = [
  'installed',
  'downloadable',
  'downloading',
  'manual', // the user must add it in system settings
  'unsupported',
] as const;
export type ResourceStatus = (typeof RESOURCE_STATUSES)[number];

export const PERMISSIONS = ['granted', 'denied', 'blocked', 'undetermined'] as const;
export type Permission = (typeof PERMISSIONS)[number];

export type SpeechEvent =
  | { type: 'partial' | 'final'; sessionId: string; text: string }
  | { type: 'level'; sessionId: string; level: number }
  | { type: 'error'; sessionId: string; code: ErrorCode };

export interface SpeechApi {
  /** Microphone and speech recognition combined. */
  permission(): Promise<Permission>;
  requestPermission(): Promise<Permission>;
  status(locale: SpeechLocale): Promise<ResourceStatus>;
  download(locale: SpeechLocale): Promise<void>;
  start(sessionId: string, locale: SpeechLocale): Promise<void>;
  /** A 'final' event follows. */
  stop(): Promise<void>;
  /** No further events follow. */
  cancel(): Promise<void>;
  setKeepAwake(on: boolean): Promise<void>;
  subscribe(fn: (event: SpeechEvent) => void): () => void;
}

export interface TranslatorApi {
  /** Covers both directions. */
  status(): Promise<ResourceStatus>;
  download(allowCellular: boolean): Promise<void>;
  translate(text: string, from: Lang, to: Lang): Promise<string>;
}

export interface PlaybackApi {
  /** Installed, offline voices only. */
  installedLocales(): Promise<string[]>;
  speak(text: string, locale: string, rate: number): Promise<'finished' | 'stopped'>;
  stop(): Promise<void>;
  /** False when the platform has no installer (iOS). */
  openVoiceInstaller(): Promise<boolean>;
}
