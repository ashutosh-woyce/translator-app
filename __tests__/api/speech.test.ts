import { createSpeechApi } from '../../src/api/speech';
import type { Spec, NativeSpeechEvent } from '../../src/api/specs/NativeSpeech';
import type { SpeechEvent } from '../../src/api/types';

function nativeStub(overrides: Partial<Spec> = {}) {
  const listeners = new Set<(e: NativeSpeechEvent) => void>();
  const native = {
    onSpeechEvent: (fn: (e: NativeSpeechEvent) => void) => {
      listeners.add(fn);
      return { remove: () => listeners.delete(fn) };
    },
    ...overrides,
  } as unknown as Spec;
  return { native, send: (e: NativeSpeechEvent) => listeners.forEach(fn => fn(e)) };
}
const raw = { sessionId: 's1', text: '', level: 0, code: '' };

test('delivers typed events until unsubscribed', () => {
  const { native, send } = nativeStub();
  const seen: SpeechEvent[] = [];
  const unsubscribe = createSpeechApi(native).subscribe(e => seen.push(e));
  send({ ...raw, type: 'partial', text: 'hola' });
  send({ ...raw, type: 'level', level: 0.5 });
  send({ ...raw, type: 'error', code: 'nonsense' });
  unsubscribe();
  send({ ...raw, type: 'final', text: 'late' });
  expect(seen).toEqual([
    { type: 'partial', sessionId: 's1', text: 'hola' },
    { type: 'level', sessionId: 's1', level: 0.5 },
    { type: 'error', sessionId: 's1', code: 'unknown' },
  ]);
});

test('converts native rejections to AppError', async () => {
  const { native } = nativeStub({ start: () => Promise.reject({ code: 'mic_denied' }) });
  await expect(createSpeechApi(native).start('s1', 'en-US')).rejects.toMatchObject({ code: 'mic_denied' });
});

test('treats an unexpected status as unsupported', async () => {
  const { native } = nativeStub({ status: () => Promise.resolve('???') });
  await expect(createSpeechApi(native).status('es-MX')).resolves.toBe('unsupported');
});
