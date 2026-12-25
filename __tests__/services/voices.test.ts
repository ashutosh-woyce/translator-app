import { createFakeSpeech } from '../../src/api/fakes';
import type { SpeechLocale } from '../../src/api/types';
import { pickSpeechLocale, pickVoice } from '../../src/services/voices';

test.each([
  [['es-MX', 'es-ES'], 'es', 'es-ES', 'es-ES'],
  [['es-ES', 'es-US'], 'es', 'es-MX', 'es-US'],
  [['es-AR'], 'es', 'es-MX', 'es-AR'],
  [['en-US'], 'es', 'es-MX', null],
  [['en-GB', 'en-US'], 'en', 'es-MX', 'en-US'],
  [['en-GB'], 'en', 'es-MX', 'en-GB'],
  [[], 'en', 'es-MX', null],
] as const)('voices %j for %s preferring %s give %s', (installed, lang, preferred, expected) => {
  expect(pickVoice([...installed], lang, preferred)).toBe(expected);
});

test.each([
  [{}, 'es-MX'],
  [{ 'es-MX': 'downloadable' }, 'es-US'],
  [{ 'es-MX': 'unsupported', 'es-US': 'downloadable', 'es-ES': 'downloadable' }, 'es-US'],
  [{ 'es-MX': 'unsupported', 'es-US': 'unsupported', 'es-ES': 'unsupported' }, 'es-MX'],
] as const)('speech statuses %j listen in %s', async (statuses, expected) => {
  const speech = createFakeSpeech();
  speech.statuses = statuses as typeof speech.statuses;
  expect(await pickSpeechLocale(speech, 'es')).toBe(expected as SpeechLocale);
  expect(await pickSpeechLocale(speech, 'en')).toBe('en-US');
});
