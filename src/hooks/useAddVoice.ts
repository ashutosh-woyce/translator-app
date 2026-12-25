import { useCallback } from 'react';
import { Alert } from 'react-native';
import type { Lang } from '../api/types';
import { useT } from '../localization';
import { useServices } from '../services/appServices';
import { useTheme } from '../theme/ThemeProvider';

/** Opens Android's voice installer, or explains the steps where there is none. */
export function useAddVoice() {
  const t = useT();
  const { playback } = useServices();
  const { android } = useTheme();
  return useCallback(
    async (lang: Lang) => {
      const opened = await playback.openVoiceInstaller().catch(() => false);
      if (opened) return;
      const language = t(`language.${lang}`);
      Alert.alert(
        t('voiceHelp.title', { language }),
        t(android ? 'voiceHelp.android' : 'voiceHelp.ios', { language }),
        [{ text: t('voiceHelp.ok') }],
      );
    },
    [android, playback, t],
  );
}
