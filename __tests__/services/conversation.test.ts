import { AppError } from '../../src/api/errors';
import { createFakePlayback, createFakeSpeech, createFakeTranslator } from '../../src/api/fakes';
import type { Lang } from '../../src/api/types';
import { createConversation } from '../../src/services/conversation';
import { DEFAULT_SETTINGS, type Settings } from '../../src/store/settings';

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

const flush = () => jest.advanceTimersByTimeAsync(0);
const wait = (ms: number) => jest.advanceTimersByTimeAsync(ms);

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>(done => {
    resolve = done;
  });
  return { promise, resolve };
}

function setup(overrides: Partial<Settings> = {}) {
  const speech = createFakeSpeech();
  const translator = createFakeTranslator();
  const playback = createFakePlayback();
  const recordRecent = jest.fn();
  const settings = { ...DEFAULT_SETTINGS, ...overrides };
  const conversation = createConversation({
    speech,
    translator,
    playback,
    recordRecent,
    settings: () => settings,
  });
  const say = (type: 'partial' | 'final', text: string, sessionId = speech.sessionId) =>
    speech.emit({ type, sessionId, text });
  const listen = async (from: Lang = 'en') => {
    await conversation.start(from);
    await flush();
  };
  const count = (calls: string[], prefix: string) => calls.filter(call => call.startsWith(prefix)).length;
  return { speech, translator, playback, recordRecent, conversation, say, listen, count };
}

describe('listening', () => {
  test('shows words as they are heard', async () => {
    const { conversation, listen, say } = setup();
    await listen();
    say('partial', 'Where is');
    expect(conversation.getState()).toMatchObject({ phase: 'listening', from: 'en', source: 'Where is' });
  });

  test('reports the microphone level without changing the state', async () => {
    const { conversation, listen, speech } = setup();
    const levels: number[] = [];
    const stop = conversation.onLevel(level => levels.push(level));
    await listen();
    const before = conversation.getState();
    speech.emit({ type: 'level', sessionId: speech.sessionId, level: 0.6 });
    speech.emit({ type: 'level', sessionId: 'old', level: 0.9 });
    stop();
    speech.emit({ type: 'level', sessionId: speech.sessionId, level: 0.7 });
    expect(levels).toEqual([0.6]);
    expect(conversation.getState()).toBe(before);
  });

  test('translates live at most once every 400 ms, using the newest words', async () => {
    const { listen, say, translator } = setup();
    await listen();
    say('partial', 'one');
    await flush();
    say('partial', 'one two');
    say('partial', 'one two three');
    await wait(399);
    expect(translator.calls).toEqual(['translate:one']);
    await wait(1);
    expect(translator.calls).toEqual(['translate:one', 'translate:one two three']);
  });

  test('an older live translation never replaces a newer one', async () => {
    const { conversation, listen, say, translator } = setup();
    const replies = [deferred<string>(), deferred<string>()];
    let index = 0;
    translator.respond = () => replies[index++].promise;
    await listen();
    say('partial', 'one');
    await wait(400);
    say('partial', 'one two');
    await wait(400);
    replies[1].resolve('uno dos');
    await flush();
    replies[0].resolve('uno');
    await flush();
    expect(conversation.getState().target).toBe('uno dos');
  });

  test('stops after 2 seconds without new words', async () => {
    const { listen, say, speech, count } = setup();
    await listen();
    say('partial', 'Hello');
    await wait(1500);
    say('partial', 'Hello there');
    await wait(1999);
    expect(count(speech.calls, 'stop')).toBe(0);
    await wait(1);
    expect(count(speech.calls, 'stop')).toBe(1);
  });

  test('gives no_speech after 8 seconds of silence', async () => {
    const { conversation, listen, speech } = setup();
    await listen();
    await wait(7999);
    expect(conversation.getState().phase).toBe('listening');
    await wait(1);
    expect(conversation.getState()).toMatchObject({ phase: 'error', error: 'no_speech' });
    expect(speech.calls).toContain('cancel');
  });

  test('always stops after 60 seconds', async () => {
    const { listen, say, speech, count } = setup();
    await listen();
    for (let second = 1; second < 60; second++) {
      await wait(1000);
      say('partial', `word ${second}`);
    }
    expect(count(speech.calls, 'stop')).toBe(0);
    await wait(1000);
    expect(count(speech.calls, 'stop')).toBe(1);
  });

  test('still finishes when the recognizer never sends its last words', async () => {
    const { conversation, listen, say } = setup();
    await listen();
    say('partial', 'Hello');
    await conversation.stop();
    await wait(4000);
    expect(conversation.getState()).toMatchObject({ phase: 'result', source: 'Hello' });
  });

  test('two quick taps start one recording', async () => {
    const { conversation, speech, count } = setup();
    await Promise.all([conversation.start('en'), conversation.start('en')]);
    expect(count(speech.calls, 'start')).toBe(1);
  });

  test('starting the other language cancels and switches', async () => {
    const { conversation, listen, say, speech } = setup();
    await listen('en');
    const old = speech.sessionId;
    await listen('es');
    say('final', 'late words', old);
    await flush();
    expect(speech.calls).toEqual(['start:en-US', 'cancel', 'start:es-MX']);
    expect(conversation.getState()).toMatchObject({ phase: 'listening', from: 'es', source: '' });
  });
});

describe('finishing', () => {
  test('accepts an early final, translates it, records it once and plays it', async () => {
    const { conversation, listen, say, translator, playback, recordRecent } = setup();
    await listen();
    say('final', ' Hello ');
    await flush();
    expect(conversation.getState()).toMatchObject({
      phase: 'result',
      source: 'Hello',
      target: '[en-es] Hello',
      playing: true,
    });
    expect(translator.calls).toEqual(['translate:Hello']);
    expect(recordRecent.mock.calls).toEqual([['Hello', '[en-es] Hello']]);
    expect(playback.calls).toContain('speak:es-MX:1:[en-es] Hello');
    playback.finish();
    await flush();
    expect(conversation.getState().playing).toBe(false);
  });

  test('records Spanish speech in English, Spanish order', async () => {
    const { listen, say, recordRecent } = setup();
    await listen('es');
    say('final', 'Hola');
    await flush();
    expect(recordRecent.mock.calls).toEqual([['[es-en] Hola', 'Hola']]);
  });

  test('stays quiet when automatic playback is off, and plays slowly on request', async () => {
    const { conversation, listen, say, playback, count } = setup({ autoPlay: false, slow: true });
    await listen();
    say('final', 'Hello');
    await flush();
    expect(count(playback.calls, 'speak')).toBe(0);
    conversation.togglePlay();
    await flush();
    expect(playback.calls).toContain('speak:es-MX:0.7:[en-es] Hello');
  });

  test('pressing play again stops', async () => {
    const { conversation, listen, say, playback } = setup();
    await listen();
    say('final', 'Hello');
    await flush();
    await conversation.togglePlay();
    expect(playback.calls.at(-1)).toBe('stop');
    expect(conversation.getState().playing).toBe(false);
  });

  test('stopping without any words gives no_speech', async () => {
    const { conversation, listen, say, recordRecent } = setup();
    await listen();
    await conversation.stop();
    say('final', '');
    await flush();
    expect(conversation.getState()).toMatchObject({ phase: 'error', error: 'no_speech' });
    expect(recordRecent).not.toHaveBeenCalled();
  });
});

describe('cancelling', () => {
  test('ignores everything that arrives late', async () => {
    const { conversation, listen, say, translator, speech, recordRecent } = setup();
    const reply = deferred<string>();
    translator.respond = () => reply.promise;
    await listen();
    say('final', 'Hello');
    await flush();
    await conversation.cancel();
    const after = conversation.getState();
    reply.resolve('Hola');
    say('partial', 'more');
    speech.emit({ type: 'error', sessionId: speech.sessionId, code: 'unknown' });
    await flush();
    expect(conversation.getState()).toBe(after);
    expect(after).toMatchObject({ phase: 'idle', source: '', target: '' });
    expect(recordRecent).not.toHaveBeenCalled();
  });

  test('cancelling during the permission question never starts the microphone', async () => {
    const { conversation, speech, count } = setup();
    const answer = deferred<'granted'>();
    speech.permission = async () => 'undetermined';
    speech.requestPermission = () => answer.promise;
    const starting = conversation.start('en');
    await flush();
    await conversation.cancel();
    answer.resolve('granted');
    await starting;
    expect(count(speech.calls, 'start')).toBe(0);
  });

  test('dispose stops listening and unsubscribes', async () => {
    const { conversation, listen, speech } = setup();
    await listen();
    conversation.dispose();
    expect(speech.calls).toContain('cancel');
    expect(speech.listenerCount()).toBe(0);
  });
});

describe('interruptions', () => {
  test.each(['background', 'interrupted event'])('%s keeps the words and translates on return', async how => {
    const { conversation, listen, say, speech, recordRecent } = setup();
    await listen();
    say('partial', 'Where is');
    if (how === 'background') conversation.onBackground();
    else speech.emit({ type: 'error', sessionId: speech.sessionId, code: 'interrupted' });
    await flush();
    expect(conversation.getState()).toMatchObject({ error: 'interrupted', source: 'Where is' });
    expect(recordRecent).not.toHaveBeenCalled();
    conversation.onForeground();
    await flush();
    expect(conversation.getState()).toMatchObject({ phase: 'result', target: '[en-es] Where is' });
    expect(recordRecent).toHaveBeenCalledTimes(1);
  });

  test('with no words it returns to idle', async () => {
    const { conversation, listen } = setup();
    await listen();
    conversation.onBackground();
    await flush();
    conversation.onForeground();
    await flush();
    expect(conversation.getState()).toMatchObject({ phase: 'idle', error: undefined });
  });

  test("Android's permission window, which pauses the app, does not cancel the start", async () => {
    const { conversation, speech, count } = setup();
    const answer = deferred<'granted'>();
    speech.permission = async () => 'undetermined';
    speech.requestPermission = () => answer.promise;
    const starting = conversation.start('en');
    await flush();
    conversation.onBackground();
    conversation.onForeground();
    answer.resolve('granted');
    await starting;
    expect(count(speech.calls, 'start')).toBe(1);
  });
});

describe('problems', () => {
  test('a refused microphone gives mic_denied', async () => {
    const { conversation, listen, speech, count } = setup();
    speech.permissionValue = 'undetermined';
    speech.requestResult = 'denied';
    await listen();
    expect(conversation.getState()).toMatchObject({ phase: 'error', error: 'mic_denied' });
    expect(count(speech.calls, 'start')).toBe(0);
  });

  test('a failed start shows its reason', async () => {
    const { conversation, listen, speech } = setup();
    speech.startError = new AppError('speech_language_missing');
    await listen();
    expect(conversation.getState()).toMatchObject({ phase: 'error', error: 'speech_language_missing' });
  });

  test('a recognizer error after some words keeps and translates them', async () => {
    const { conversation, listen, say, speech } = setup();
    await listen();
    say('partial', 'Hello');
    speech.emit({ type: 'error', sessionId: speech.sessionId, code: 'no_speech' });
    await flush();
    expect(conversation.getState()).toMatchObject({ phase: 'result', source: 'Hello' });
  });

  test('a failed translation keeps the words, and retry translates without the microphone', async () => {
    const { conversation, listen, say, speech, translator, recordRecent, count } = setup();
    const { respond } = translator;
    translator.respond = async () => {
      throw new Error('boom');
    };
    await listen();
    say('final', 'Hello');
    await flush();
    expect(conversation.getState()).toMatchObject({
      phase: 'error',
      error: 'translation_failed',
      source: 'Hello',
      target: '',
    });
    translator.respond = respond;
    await conversation.retry();
    await flush();
    expect(conversation.getState()).toMatchObject({ phase: 'result', target: '[en-es] Hello', error: undefined });
    expect(count(speech.calls, 'start')).toBe(1);
    expect(recordRecent).toHaveBeenCalledTimes(1);
  });

  test('a missing language keeps its own reason', async () => {
    const { conversation, listen, say, translator } = setup();
    translator.respond = async () => {
      throw new AppError('translation_language_missing');
    };
    await listen();
    say('final', 'Hello');
    await flush();
    expect(conversation.getState().error).toBe('translation_language_missing');
  });

  test('retry listens again when nothing was heard', async () => {
    const { conversation, listen, speech, count } = setup();
    await listen('es');
    await wait(8000);
    await conversation.retry();
    expect(conversation.getState()).toMatchObject({ phase: 'listening', from: 'es' });
    expect(count(speech.calls, 'start')).toBe(2);
  });

  test('without a voice the text stays, and play explains why', async () => {
    const { conversation, listen, say, playback } = setup();
    playback.locales = ['en-US'];
    await listen();
    say('final', 'Hello');
    await flush();
    expect(conversation.getState()).toMatchObject({ phase: 'result', error: undefined, playing: false });
    await conversation.togglePlay();
    expect(conversation.getState()).toMatchObject({
      phase: 'result',
      error: 'voice_missing',
      target: '[en-es] Hello',
      playing: false,
    });
  });
});

test('playback has fully stopped before the microphone starts', async () => {
  const { conversation, listen, say, speech, playback, count } = setup();
  await listen();
  say('final', 'Hello');
  await flush();
  const stopped = deferred<void>();
  playback.stop = () => stopped.promise;
  const starting = conversation.start('en');
  await flush();
  expect(count(speech.calls, 'start')).toBe(1);
  stopped.resolve();
  await starting;
  expect(count(speech.calls, 'start')).toBe(2);
  expect(conversation.getState().playing).toBe(false);
});

describe('leaving the screen', () => {
  test('cancels listening', async () => {
    const { conversation, listen, say, speech } = setup();
    await listen();
    say('partial', 'Hello');
    conversation.setFocused(false);
    await flush();
    expect(speech.calls).toContain('cancel');
    expect(conversation.getState().phase).toBe('idle');
  });

  test('stops playback and keeps the result', async () => {
    const { conversation, listen, say, playback } = setup();
    await listen();
    say('final', 'Hello');
    await flush();
    conversation.setFocused(false);
    await flush();
    expect(playback.calls.at(-1)).toBe('stop');
    expect(conversation.getState()).toMatchObject({ phase: 'result', playing: false });
  });

  test('a translation that finishes elsewhere is kept but not played', async () => {
    const { conversation, listen, say, translator, playback, count } = setup();
    const reply = deferred<string>();
    translator.respond = () => reply.promise;
    await listen();
    say('final', 'Hello');
    conversation.setFocused(false);
    reply.resolve('Hola');
    await flush();
    expect(conversation.getState()).toMatchObject({ phase: 'result', target: 'Hola' });
    expect(count(playback.calls, 'speak')).toBe(0);
  });
});
