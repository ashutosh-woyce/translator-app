import { ERROR_CODES } from '../../src/api/errors';
import { i18n, setAppLanguage, translateIn } from '../../src/localization';
import { en } from '../../src/localization/en';
import { es } from '../../src/localization/es';

function flatten(value: object, prefix = ''): Record<string, string> {
  return Object.entries(value).reduce<Record<string, string>>(
    (all, [key, child]) =>
      typeof child === 'string'
        ? { ...all, [prefix + key]: child }
        : { ...all, ...flatten(child, `${prefix}${key}.`) },
    {},
  );
}

test('both languages have the same keys and no blanks', () => {
  const [english, spanish] = [flatten(en), flatten(es)];
  expect(Object.keys(spanish).sort()).toEqual(Object.keys(english).sort());
  [...Object.values(english), ...Object.values(spanish)].forEach(text => expect(text.trim()).not.toBe(''));
});

test('both languages use the same placeholders', () => {
  const [english, spanish] = [flatten(en), flatten(es)];
  const names = (text: string) => (text.match(/{{\w+}}/g) ?? []).sort();
  Object.keys(english).forEach(key => expect([key, names(spanish[key])]).toEqual([key, names(english[key])]));
});

test.each(ERROR_CODES)('error %s has a message and an action', code => {
  expect(en.error[code].message && en.error[code].action).toBeTruthy();
  expect(es.error[code].message && es.error[code].action).toBeTruthy();
});

test('switches language, and can read a fixed language', async () => {
  await setAppLanguage('es');
  expect(i18n.t('tabs.speak')).toBe('Hablar');
  expect(translateIn('en')('tabs.speak')).toBe('Speak');
  await setAppLanguage('en');
  expect(i18n.t('tabs.speak')).toBe('Speak');
});
