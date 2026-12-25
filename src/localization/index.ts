import i18next from 'i18next';
import { createContext, useContext } from 'react';
import { initReactI18next, useTranslation } from 'react-i18next';
import { getLocales } from 'react-native-localize';
import type { Lang } from '../api/types';
import { en } from './en';
import { es } from './es';

/** The phone's language when it is one of ours, otherwise English. */
export function deviceLanguage(): Lang {
  const match = getLocales().find(({ languageCode }) => languageCode === 'en' || languageCode === 'es');
  return match?.languageCode === 'es' ? 'es' : 'en';
}

export const i18n = i18next.createInstance();
i18n.use(initReactI18next).init({
  resources: { en: { translation: en }, es: { translation: es } },
  lng: 'en',
  fallbackLng: 'en',
  initAsync: false,
  interpolation: { escapeValue: false },
});

export const setAppLanguage = (lang: Lang) => i18n.changeLanguage(lang);

/** Reads strings in one language, whatever the app language is. */
export const translateIn = (lang: Lang) => i18n.getFixedT(lang);

const FixedLanguage = createContext<Lang | undefined>(undefined);

/** Everything inside reads in this language, whatever the app language is. */
export const LanguageProvider = FixedLanguage.Provider;

export const useT = () => useTranslation(undefined, { i18n, lng: useContext(FixedLanguage) }).t;
