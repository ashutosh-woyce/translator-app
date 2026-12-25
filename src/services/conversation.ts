import { toAppError, type ErrorCode } from '../api/errors';
import type { Lang, PlaybackApi, SpeechApi, SpeechEvent, TranslatorApi } from '../api/types';
import { LIMITS } from '../constants/limits';
import type { Settings } from '../store/settings';
import { pickSpeechLocale, speakText } from './voices';

export type Phase = 'idle' | 'listening' | 'translating' | 'result' | 'error';

export interface ConversationState {
  phase: Phase;
  /** The language being spoken. */
  from: Lang;
  source: string;
  target: string;
  playing: boolean;
  error?: ErrorCode;
}

export interface Conversation {
  getState(): ConversationState;
  subscribe(fn: () => void): () => void;
  /** Microphone loudness from 0 to 1. Kept out of the state because it changes many times a second. */
  onLevel(fn: (level: number) => void): () => void;
  start(from: Lang): Promise<void>;
  stop(): Promise<void>;
  cancel(): Promise<void>;
  /** Translates the kept words again, or listens again when there are none. */
  retry(): Promise<void>;
  togglePlay(): Promise<void>;
  onBackground(): void;
  onForeground(): void;
  /** Leaving the screen stops listening and playback, and keeps any result. */
  setFocused(focused: boolean): void;
  dispose(): void;
}

export interface ConversationDeps {
  speech: SpeechApi;
  translator: TranslatorApi;
  playback: PlaybackApi;
  settings: () => Settings;
  recordRecent: (en: string, es: string) => void;
}

/** The native side answers a stop within 3 seconds; this only covers a lost event. */
const FINAL_TIMEOUT_MS = 4000;

export const otherLang = (lang: Lang): Lang => (lang === 'en' ? 'es' : 'en');

/** Unique across conversations, because they share one microphone and its events. */
let sessions = 0;

export function createConversation(deps: ConversationDeps): Conversation {
  const { speech, translator, playback } = deps;
  let state: ConversationState = {
    phase: 'idle',
    from: deps.settings().from,
    source: '',
    target: '',
    playing: false,
  };
  const listeners = new Set<() => void>();
  const levelListeners = new Set<(level: number) => void>();

  /** The current run. Work that finds a different id after waiting is out of date. */
  let session = '';
  /** The native recognizer is running and its events count. */
  let hearing = false;
  let interrupted = false;
  let inBackground = false;
  let focused = true;
  let playId = 0;
  let liveId = 0;
  let shownLiveId = 0;
  let lastLiveAt = 0;

  type Timer = 'silence' | 'noSpeech' | 'max' | 'final' | 'live';
  const timers: Partial<Record<Timer, ReturnType<typeof setTimeout>>> = {};

  function set(changes: Partial<ConversationState>) {
    state = { ...state, ...changes };
    listeners.forEach(fn => fn());
  }

  function clearTimer(name: Timer) {
    clearTimeout(timers[name]);
    delete timers[name];
  }

  function startTimer(name: Timer, ms: number, run: () => void) {
    clearTimer(name);
    timers[name] = setTimeout(() => {
      delete timers[name];
      run();
    }, ms);
  }

  function endListening() {
    hearing = false;
    (Object.keys(timers) as Timer[]).forEach(clearTimer);
  }

  function newRun(): string {
    endListening();
    interrupted = false;
    playId++;
    liveId = 0;
    shownLiveId = 0;
    lastLiveAt = 0;
    session = `run-${++sessions}`;
    return session;
  }

  function fail(error: ErrorCode) {
    endListening();
    set(error === 'cancelled' ? { phase: 'idle' } : { phase: 'error', error });
  }

  // Playback

  async function play(automatic: boolean) {
    const id = ++playId;
    set({ playing: true, error: undefined });
    let error: ErrorCode | undefined;
    try {
      const { target, from } = state;
      await speakText(playback, deps.settings(), target, otherLang(from), () => id === playId);
    } catch (problem) {
      error = toAppError(problem).code;
    }
    if (id !== playId) return;
    // Automatic playback fails quietly: the text is on screen, and Play explains the problem.
    set({ playing: false, error: automatic ? undefined : error });
  }

  async function stopPlaying() {
    playId++;
    set({ playing: false });
    await playback.stop();
  }

  // Translation

  function scheduleLive(id: string) {
    if (timers.live) return;
    startTimer('live', Math.max(0, lastLiveAt + LIMITS.liveTranslateMs - Date.now()), async () => {
      lastLiveAt = Date.now();
      const request = ++liveId;
      try {
        const text = await translator.translate(state.source, state.from, otherLang(state.from));
        if (id !== session || !hearing || request < shownLiveId) return;
        shownLiveId = request;
        set({ target: text });
      } catch {
        // The final translation reports any lasting problem.
      }
    });
  }

  async function translateFinal(id: string) {
    const { source, from } = state;
    set({ phase: 'translating', error: undefined });
    try {
      const target = await translator.translate(source, from, otherLang(from));
      if (id !== session) return;
      set({ phase: 'result', target });
      if (from === 'en') deps.recordRecent(source, target);
      else deps.recordRecent(target, source);
      if (deps.settings().autoPlay && !inBackground && focused) play(true);
    } catch (problem) {
      if (id !== session) return;
      const { code } = toAppError(problem);
      set({ target: '' });
      fail(code === 'unknown' ? 'translation_failed' : code);
    }
  }

  // Listening

  function finish(id: string, heard: string) {
    endListening();
    const source = heard.trim() || state.source.trim();
    if (!source) {
      fail('no_speech');
      return;
    }
    set({ source });
    translateFinal(id);
  }

  function interrupt() {
    endListening();
    if (state.source.trim()) {
      interrupted = true;
      fail('interrupted');
    } else {
      set({ phase: 'idle' });
    }
  }

  async function stop() {
    if (state.phase !== 'listening') return;
    if (!hearing) {
      await cancel(); // still starting, so there is nothing to translate
      return;
    }
    const id = session;
    ['silence', 'noSpeech', 'max'].forEach(name => clearTimer(name as Timer));
    set({ phase: 'translating' });
    startTimer('final', FINAL_TIMEOUT_MS, () => finish(id, ''));
    try {
      await speech.stop();
    } catch {
      if (id === session && hearing) finish(id, '');
    }
  }

  function hear(text: string) {
    if (!text.trim() || text === state.source) return;
    set({ source: text });
    scheduleLive(session);
    if (state.phase !== 'listening') return;
    clearTimer('noSpeech');
    startTimer('silence', LIMITS.silenceMs, stop);
  }

  function onSpeech(event: SpeechEvent) {
    if (!hearing || event.sessionId !== session) return;
    switch (event.type) {
      case 'partial':
        hear(event.text);
        break;
      case 'level':
        if (state.phase === 'listening') levelListeners.forEach(fn => fn(event.level));
        break;
      case 'final':
        finish(session, event.text);
        break;
      case 'error':
        if (event.code === 'interrupted') interrupt();
        else if (state.source.trim()) finish(session, '');
        else fail(event.code);
    }
  }

  async function start(from: Lang) {
    if (state.phase === 'listening' && state.from === from) return;
    const wasHearing = hearing;
    const wasPlaying = state.playing;
    const id = newRun();
    const current = () => id === session;
    set({ phase: 'listening', from, source: '', target: '', playing: false, error: undefined });
    try {
      if (wasHearing) await speech.cancel();
      // The microphone must never hear the app's own voice.
      if (wasPlaying) await playback.stop();
      let permission = await speech.permission();
      if (current() && permission !== 'granted') permission = await speech.requestPermission();
      if (!current()) return;
      if (permission !== 'granted') {
        fail('mic_denied');
        return;
      }
      const locale = await pickSpeechLocale(speech, from);
      if (!current()) return;
      hearing = true;
      startTimer('noSpeech', LIMITS.noSpeechMs, () => {
        speech.cancel().catch(() => {});
        fail('no_speech');
      });
      startTimer('max', LIMITS.maxListenMs, stop);
      await speech.start(id, locale);
    } catch (problem) {
      if (current()) fail(toAppError(problem).code);
    }
  }

  async function cancel() {
    const wasHearing = hearing;
    const wasPlaying = state.playing;
    newRun();
    set({ phase: 'idle', source: '', target: '', playing: false, error: undefined });
    if (wasHearing) await speech.cancel();
    if (wasPlaying) await playback.stop();
  }

  const unsubscribe = speech.subscribe(onSpeech);

  return {
    getState: () => state,
    subscribe(fn) {
      listeners.add(fn);
      return () => {
        listeners.delete(fn);
      };
    },
    onLevel(fn) {
      levelListeners.add(fn);
      return () => {
        levelListeners.delete(fn);
      };
    },
    start,
    stop,
    cancel,
    async retry() {
      if (state.phase !== 'error') return;
      if (!state.source.trim()) {
        await start(state.from);
        return;
      }
      interrupted = false;
      await translateFinal(session);
    },
    async togglePlay() {
      if (state.playing) await stopPlaying();
      else if (state.phase === 'result') await play(false);
    },
    onBackground() {
      inBackground = true;
      // Before the recognizer runs, this is only Android's permission window pausing the app.
      if (hearing) {
        speech.cancel().catch(() => {});
        interrupt();
      } else if (state.playing) {
        stopPlaying().catch(() => {});
      }
    },
    onForeground() {
      inBackground = false;
      if (!interrupted) return;
      interrupted = false;
      translateFinal(session);
    },
    setFocused(next) {
      focused = next;
      if (focused) return;
      if (state.phase === 'listening') cancel().catch(() => {});
      else if (state.playing) stopPlaying().catch(() => {});
    },
    dispose() {
      cancel().catch(() => {});
      unsubscribe();
      listeners.clear();
    },
  };
}
