import { matchesSearch, samePhrase } from '../../src/utils/text';

const phrase = { en: 'Where is the station?', es: '¿Dónde está la estación?' };

test.each(['donde', 'ESTACIÓN', 'station', '  where ', ''])('search "%s" matches in either language', query => {
  expect(matchesSearch(phrase, query)).toBe(true);
});

test('search rejects other text', () => {
  expect(matchesSearch(phrase, 'hospital')).toBe(false);
});

test('phrases match after trimming and ignoring case, in both languages', () => {
  expect(samePhrase(phrase, { en: ' where is the STATION? ', es: phrase.es })).toBe(true);
  expect(samePhrase(phrase, { en: phrase.en, es: 'Otra cosa' })).toBe(false);
});
