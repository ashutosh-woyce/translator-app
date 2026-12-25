import type {
  Lang,
  Permission,
  PlaybackApi,
  ResourceStatus,
  SpeechApi,
  SpeechEvent,
  SpeechLocale,
  TranslatorApi,
} from './types';

/** In-memory stand-ins for the native modules. Used by tests only. */
export function createFakeSpeech() {
  const listeners = new Set<(event: SpeechEvent) => void>();
  const fake = {
    calls: [] as string[],
    permissionValue: 'granted' as Permission,
    requestResult: 'granted' as Permission,
    statuses: {} as Partial<Record<SpeechLocale, ResourceStatus>>,
    startError: undefined as unknown,
    downloadError: undefined as unknown,
    sessionId: '',
    emit(event: SpeechEvent) {
      listeners.forEach(fn => fn(event));
    },
    listenerCount: () => listeners.size,
    async permission() {
      return fake.permissionValue;
    },
    async requestPermission() {
      fake.calls.push('requestPermission');
      fake.permissionValue = fake.requestResult;
      return fake.permissionValue;
    },
    async status(locale: SpeechLocale) {
      return fake.statuses[locale] ?? 'installed';
    },
    async download(locale: SpeechLocale) {
      fake.calls.push(`download:${locale}`);
      if (fake.downloadError) throw fake.downloadError;
      fake.statuses[locale] = 'installed';
    },
    async start(sessionId: string, locale: SpeechLocale) {
      fake.calls.push(`start:${locale}`);
      if (fake.startError) throw fake.startError;
      fake.sessionId = sessionId;
    },
    async stop() {
      fake.calls.push('stop');
    },
    async cancel() {
      fake.calls.push('cancel');
    },
    async setKeepAwake(on: boolean) {
      fake.calls.push(`keepAwake:${on}`);
    },
    subscribe(fn: (event: SpeechEvent) => void) {
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    },
  };
  return fake satisfies SpeechApi;
}

export function createFakeTranslator() {
  const fake = {
    calls: [] as string[],
    statusValue: 'installed' as ResourceStatus,
    downloadError: undefined as unknown,
    /** Replace to control timing or failures. */
    respond: async (text: string, from: Lang, to: Lang): Promise<string> => `[${from}-${to}] ${text}`,
    async status() {
      return fake.statusValue;
    },
    async download(allowCellular: boolean) {
      fake.calls.push(`download:${allowCellular}`);
      if (fake.downloadError) throw fake.downloadError;
      fake.statusValue = 'installed';
    },
    translate(text: string, from: Lang, to: Lang) {
      fake.calls.push(`translate:${text}`);
      return fake.respond(text, from, to);
    },
  };
  return fake satisfies TranslatorApi;
}

export function createFakePlayback() {
  let finish: ((result: 'finished' | 'stopped') => void) | undefined;
  const fake = {
    calls: [] as string[],
    locales: ['en-US', 'es-MX', 'es-US', 'es-ES'],
    installer: false,
    finish: () => finish?.('finished'),
    async installedLocales() {
      return fake.locales;
    },
    speak(text: string, locale: string, rate: number) {
      fake.calls.push(`speak:${locale}:${rate}:${text}`);
      return new Promise<'finished' | 'stopped'>(resolve => {
        finish = resolve;
      });
    },
    async stop() {
      fake.calls.push('stop');
      finish?.('stopped');
    },
    async openVoiceInstaller() {
      fake.calls.push('installer');
      return fake.installer;
    },
  };
  return fake satisfies PlaybackApi;
}
