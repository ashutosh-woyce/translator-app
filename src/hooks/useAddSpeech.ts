import { useCallback } from 'react';
import { Alert } from 'react-native';
import type { Lang } from '../api/types';
import { useT } from '../localization';
import { useTheme } from '../theme/ThemeProvider';

/** Explains how to add a speech language that apps can't download. */
export function useAddSpeech() {
  const t = useT();
  const { android } = useTheme();
  return useCallback(
    (lang: Lang) => {
      const language = t(`language.${lang}`);
      Alert.alert(
        t('speechHelp.title', { language }),
        t(android ? 'speechHelp.android' : 'speechHelp.ios', { language }),
        [{ text: t('voiceHelp.ok') }],
      );
    },
    [android, t],
  );
}
