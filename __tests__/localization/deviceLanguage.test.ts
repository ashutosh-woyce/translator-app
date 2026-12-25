import { getLocales } from 'react-native-localize';
import { deviceLanguage } from '../../src/localization';

const locale = (languageCode: string) => ({ languageCode, countryCode: '', languageTag: languageCode, isRTL: false });

test.each([
  [['es'], 'es'],
  [['fr', 'es', 'en'], 'es'],
  [['fr'], 'en'],
])('phone languages %j give %s', (codes, expected) => {
  jest.mocked(getLocales).mockReturnValueOnce(codes.map(locale));
  expect(deviceLanguage()).toBe(expected);
});
