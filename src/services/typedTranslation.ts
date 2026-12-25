import { useEffect, useState, useSyncExternalStore } from 'react';
import type { StoreApi } from 'zustand';
import { toAppError, type ErrorCode } from '../api/errors';
import type { PlaybackApi, TranslatorApi } from '../api/types';
import { LIMITS } from '../constants/limits';
import { useSettings, type SettingsState } from '../store/settings';
import { useServices } from './appServices';
import { otherLang } from './conversation';
import type { Languages } from './languages';
import { speakText } from './voices';

export interface TypedState {
  draft: string;
  result: string;
  status: 'idle' | 'translating' | 'downloading' | 'done' | 'error';
  error?: ErrorCode;
  playing: boolean;
  /** A new translation, not one reopened from Phrases. */
  fresh: boolean;
}

interface Deps {
  translator: TranslatorApi;
  playback: PlaybackApi;
  languages: Languages;
  settings: Pick<StoreApi<SettingsState>, 'getState' | 'subscribe'>;
  recordRecent: (en: string, es: string) => void;
}

const EMPTY: TypedState = { draft: '', result: '', status: 'idle', playing: false, fresh: false };

export function createTypedTranslation({ translator, playback, languages, settings, recordRecent }: Deps) {
  let state = EMPTY;
  const listeners = new Set<() => void>();
  /** Anything that changes the text or direction starts a new run, so late answers are dropped. */
  let run = 0;
  let playId = 0;

  const from = () => settings.getState().from;

  function set(changes: Partial<TypedState>) {
    state = { ...state, ...changes };
    listeners.forEach(fn => fn());
  }

  function stopPlaying() {
    playId++;
    if (!state.playing) return;
    set({ playing: false });
    playback.stop().catch(() => {});
  }

  function replace(next: Partial<TypedState>) {
    run++;
    stopPlaying();
    set({ ...EMPTY, ...next });
  }

  async function play(automatic: boolean) {
    const id = ++playId;
    set({ playing: true, error: undefined });
    let error: ErrorCode | undefined;
    try {
      await speakText(playback, settings.getState(), state.result, otherLang(from()), () => id === playId);
    } catch (problem) {
      error = toAppError(problem).code;
    }
    // Automatic playback fails quietly: the text is on screen, and Play explains the problem.
    if (id === playId) set({ playing: false, error: automatic ? undefined : error });
  }

  async function translate() {
    const source = state.draft.trim();
    if (!source || state.status === 'translating') return;
    const lang = from();
    const id = ++run;
    stopPlaying();
    set({ status: 'translating', result: '', error: undefined });
    try {
      const result = await translator.translate(source, lang, otherLang(lang));
      if (id !== run) return;
      set({ status: 'done', result, fresh: true });
      if (lang === 'en') recordRecent(source, result);
      else recordRecent(result, source);
      if (settings.getState().autoPlay) play(true);
    } catch (problem) {
      if (id !== run) return;
      const { code } = toAppError(problem);
      set({ status: 'error', error: code === 'unknown' ? 'translation_failed' : code });
    }
  }

  // The direction is shared with the Speak tab, so a change there counts as a swap here.
  const unsubscribe = settings.subscribe((now, before) => {
    if (now.from !== before.from) replace({ draft: state.result || state.draft });
  });

  return {
    getState: () => state,
    subscribe(fn: () => void) {
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    },
    setDraft: (text: string) => replace({ draft: text.slice(0, LIMITS.typeMax) }),
    clear: () => replace({}),
    swap: () => settings.getState().update({ from: otherLang(from()) }),
    open(phrase: { en: string; es: string }) {
      const lang = from();
      replace({ draft: phrase[lang], result: phrase[otherLang(lang)], status: 'done' });
    },
    translate,
    /** Downloads the languages, then translates the text that was waiting for them. */
    async downloadThenTranslate(allowCellular: boolean) {
      const id = ++run;
      set({ status: 'downloading', error: undefined });
      const ready = await languages.downloadTranslation(allowCellular);
      if (id !== run) return;
      if (ready) await translate();
      else set({ status: 'error', error: languages.getState().error ?? 'translation_language_missing' });
    },
    togglePlay() {
      if (state.playing) stopPlaying();
      else if (state.result) play(false);
    },
    stopPlaying,
    dispose() {
      unsubscribe();
      replace({});
      listeners.clear();
    },
  };
}

export function useTypedTranslation() {
  const services = useServices();
  const [typed] = useState(() => createTypedTranslation({ ...services, settings: useSettings }));
  const state = useSyncExternalStore(typed.subscribe, typed.getState);
  useEffect(() => typed.dispose, [typed]);
  return { ...state, ...typed };
}
