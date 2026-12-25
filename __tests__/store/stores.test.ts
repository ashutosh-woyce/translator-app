import { createPhrasesStore } from '../../src/store/phrases';
import { createSettingsStore, DEFAULT_SETTINGS } from '../../src/store/settings';
import type { KeyValueStorage } from '../../src/store/storage';

function memory(initial: Record<string, string> = {}): KeyValueStorage {
  const data = new Map(Object.entries(initial));
  return { getString: key => data.get(key), set: (key, value) => { data.set(key, value); } };
}
function setup(storage = memory()) {
  const settings = createSettingsStore(storage);
  const phrases = createPhrasesStore(storage, () => settings.getState().keepHistory);
  return { storage, settings, phrases };
}

test('starts with the documented defaults', () => {
  expect(setup().settings.getState()).toMatchObject({
    theme: 'system',
    spanishVoice: 'es-MX',
    slow: false,
    autoPlay: true,
    keepHistory: true,
    setupDone: false,
  });
});

test('recent keeps the latest 50, newest first', () => {
  const { phrases } = setup();
  for (let i = 1; i <= 55; i++) phrases.getState().recordRecent(`en ${i}`, `es ${i}`);
  const { recent } = phrases.getState();
  expect(recent).toHaveLength(50);
  expect(recent[0].en).toBe('en 55');
  expect(recent[49].en).toBe('en 6');
});

test('repeating a phrase moves it to the top without a duplicate', () => {
  const { phrases } = setup();
  phrases.getState().recordRecent('Hello', 'Hola');
  phrases.getState().recordRecent('Bye', 'Adiós');
  phrases.getState().recordRecent(' hello ', 'HOLA');
  expect(phrases.getState().recent.map(p => p.es)).toEqual(['HOLA', 'Adiós']);
});

test('records nothing while history is off', () => {
  const { phrases, settings } = setup();
  settings.getState().update({ keepHistory: false });
  phrases.getState().recordRecent('Hello', 'Hola');
  expect(phrases.getState().recent).toEqual([]);
});

test('saving twice removes the phrase again', () => {
  const { phrases } = setup();
  phrases.getState().toggleSaved('Hello', 'Hola');
  expect(phrases.getState().isSaved('hello', 'hola')).toBe(true);
  phrases.getState().toggleSaved('HELLO ', 'Hola');
  expect(phrases.getState().saved).toEqual([]);
});

test('undo puts a deleted phrase back where it was', () => {
  const { phrases } = setup();
  ['a', 'b', 'c'].forEach(text => phrases.getState().recordRecent(text, text));
  const before = phrases.getState().recent;
  const removed = phrases.getState().remove('recent', before[1].id);
  expect(phrases.getState().recent.map(p => p.en)).toEqual(['c', 'a']);
  phrases.getState().restore('recent', removed!);
  expect(phrases.getState().recent).toEqual(before);
});

test('clearing history leaves saved phrases', () => {
  const { phrases } = setup();
  phrases.getState().toggleSaved('Hello', 'Hola');
  phrases.getState().recordRecent('Hello', 'Hola');
  phrases.getState().clearRecent();
  expect(phrases.getState().recent).toEqual([]);
  expect(phrases.getState().saved).toHaveLength(1);
});

test('everything survives a restart', () => {
  const first = setup();
  first.settings.getState().update({ theme: 'dark', from: 'es' });
  first.phrases.getState().toggleSaved('Hello', 'Hola');
  first.phrases.getState().recordRecent('Bye', 'Adiós');
  const second = setup(first.storage);
  expect(second.settings.getState()).toMatchObject({ theme: 'dark', from: 'es' });
  expect(second.phrases.getState().saved).toEqual(first.phrases.getState().saved);
  expect(second.phrases.getState().recent).toEqual(first.phrases.getState().recent);
});

test.each(['{not json', '{"schemaVersion":999,"data":{"theme":"dark","saved":[{}]}}', 'null', '[]'])(
  'damaged or unknown data %s loads defaults',
  raw => {
    const { settings, phrases } = setup(memory({ settings: raw, phrases: raw }));
    expect(settings.getState()).toMatchObject(DEFAULT_SETTINGS);
    expect(phrases.getState()).toMatchObject({ saved: [], recent: [] });
  },
);

test('drops only the damaged parts of otherwise good data', () => {
  const good = { id: '1', en: 'Hello', es: 'Hola', createdAt: 1 };
  const { settings, phrases } = setup(
    memory({
      settings: JSON.stringify({ schemaVersion: 1, data: { theme: 'purple', slow: true, spanishVoice: 7 } }),
      phrases: JSON.stringify({ schemaVersion: 1, data: { saved: [good, { id: '2' }, null], recent: 'x' } }),
    }),
  );
  expect(settings.getState()).toMatchObject({ theme: 'system', slow: true, spanishVoice: 'es-MX' });
  expect(phrases.getState().saved).toEqual([good]);
  expect(phrases.getState().recent).toEqual([]);
});
