import { toAppError, type ErrorCode } from '../api/errors';
import type { Lang, Permission, PlaybackApi, ResourceStatus, SpeechApi, TranslatorApi } from '../api/types';
import type { Settings } from '../store/settings';
import { pickSpeechLocale, pickVoice } from './voices';

export interface Readiness {
  permission: Permission;
  translation: ResourceStatus;
  speech: Record<Lang, ResourceStatus>;
  /** The voice that will be used, or null when none is installed. */
  voice: Record<Lang, string | null>;
  /** Every installed offline voice. */
  voices: string[];
}

export interface LanguagesState {
  readiness: Readiness;
  /** False until the phone has answered once. */
  checked: boolean;
  /** Why the last download failed. */
  error?: ErrorCode;
}

interface Deps {
  speech: SpeechApi;
  translator: TranslatorApi;
  playback: PlaybackApi;
  settings: () => Pick<Settings, 'spanishVoice'>;
}

type Download = 'translation' | Lang;

export function createLanguages({ speech, translator, playback, settings }: Deps) {
  let state: LanguagesState = {
    checked: false,
    readiness: {
      permission: 'undetermined',
      translation: 'downloadable',
      speech: { en: 'downloadable', es: 'downloadable' },
      voice: { en: null, es: null },
      voices: [],
    },
  };
  const listeners = new Set<() => void>();
  const active = new Map<Download, Promise<boolean>>();
  let refreshId = 0;

  function set(changes: Partial<LanguagesState>) {
    state = { ...state, ...changes };
    listeners.forEach(fn => fn());
  }

  /** A download in progress outranks what the phone reports about it. */
  function withDownloads(readiness: Readiness): Readiness {
    const status = (key: Download, reported: ResourceStatus) => (active.has(key) ? 'downloading' : reported);
    return {
      ...readiness,
      translation: status('translation', readiness.translation),
      speech: { en: status('en', readiness.speech.en), es: status('es', readiness.speech.es) },
    };
  }

  const speechStatus = async (lang: Lang) => speech.status(await pickSpeechLocale(speech, lang));

  async function refresh() {
    const id = ++refreshId;
    try {
      const [permission, translation, en, es, voices] = await Promise.all([
        speech.permission(),
        translator.status(),
        speechStatus('en'),
        speechStatus('es'),
        playback.installedLocales(),
      ]);
      if (id !== refreshId) return;
      const voice = (lang: Lang) => pickVoice(voices, lang, settings().spanishVoice);
      const readiness = {
        permission,
        translation,
        speech: { en, es },
        voice: { en: voice('en'), es: voice('es') },
        voices,
      };
      set({ checked: true, readiness: withDownloads(readiness) });
    } catch (problem) {
      if (id === refreshId) set({ checked: true, error: toAppError(problem).code });
    }
  }

  /** Resolves to true when the download succeeded. */
  function download(key: Download, run: () => Promise<void>): Promise<boolean> {
    const running = active.get(key);
    if (running) return running;
    const job = (async () => {
      let error: ErrorCode | undefined;
      try {
        await run();
      } catch (problem) {
        error = toAppError(problem).code;
      }
      active.delete(key);
      await refresh();
      if (error && error !== 'cancelled') set({ error });
      return !error;
    })();
    active.set(key, job);
    set({ error: undefined, readiness: withDownloads(state.readiness) });
    return job;
  }

  return {
    getState: () => state,
    subscribe(fn: () => void) {
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    },
    refresh,
    downloadTranslation: (allowCellular: boolean) =>
      download('translation', () => translator.download(allowCellular)),
    downloadSpeech: (lang: Lang) =>
      download(lang, async () => speech.download(await pickSpeechLocale(speech, lang))),
  };
}

export type Languages = ReturnType<typeof createLanguages>;
