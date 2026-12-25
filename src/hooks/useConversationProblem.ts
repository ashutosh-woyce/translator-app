import { useNavigation } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { useEffect, useRef, useState } from 'react';
import { Alert, Linking } from 'react-native';
import type { ErrorCode } from '../api/errors';
import { useT } from '../localization';
import type { TabParams } from '../navigation/types';
import { useReadiness, useServices } from '../services/appServices';
import { otherLang } from '../services/conversation';
import { useTheme } from '../theme/ThemeProvider';
import { useAddVoice } from './useAddVoice';
import type { ConversationHook } from './useConversation';
import { useMobileDataPrompt } from './useMobileDataPrompt';

type Download = 'speech' | 'translation';

/** What is wrong with a conversation, and the action that fixes it. */
export function useConversationProblem({ phase, error, from, retry, cancel }: ConversationHook) {
  const t = useT();
  const navigation = useNavigation<BottomTabNavigationProp<TabParams>>();
  const { android } = useTheme();
  const { languages } = useServices();
  const { readiness } = useReadiness();
  const addVoice = useAddVoice();
  const askMobileData = useMobileDataPrompt();
  const [failed, setFailed] = useState<{ download: Download; code: ErrorCode }>();
  const [downloading, setDownloading] = useState(false);

  // A download belongs to the error it tries to fix. Once that has passed, it must not touch the conversation.
  const attempt = useRef<object>(undefined);
  useEffect(() => {
    setFailed(undefined);
    setDownloading(false);
    return () => {
      attempt.current = undefined;
    };
  }, [phase, error, from]);

  const noSpeech = error === 'speech_language_missing' && readiness.speech[from] === 'unsupported';
  const code = failed?.code ?? (noSpeech ? 'speech_unavailable' : error);

  const typeInstead = () => navigation.navigate('Type');

  async function get(download: Download, allowCellular = false) {
    setFailed(undefined);
    setDownloading(true);
    const current = {};
    attempt.current = current;
    const ready = await (download === 'speech'
      ? languages.downloadSpeech(from)
      : languages.downloadTranslation(allowCellular));
    if (current !== attempt.current) return;
    setDownloading(false);
    if (!ready) {
      const reason = languages.getState().error;
      if (reason) setFailed({ download, code: reason });
    } else if (download === 'speech') {
      await cancel(); // the microphone is ready, but only the person starts it
    } else {
      await retry();
    }
  }

  function fix() {
    if (failed) {
      if (failed.code === 'needs_wifi') askMobileData(() => get(failed.download, true));
      else get(failed.download);
      return;
    }
    switch (code) {
      case 'mic_denied':
        Linking.openSettings();
        break;
      case 'speech_unavailable':
        typeInstead();
        break;
      case 'speech_language_missing':
        if (readiness.speech[from] === 'manual') {
          const language = t(`language.${from}`);
          Alert.alert(
            t('speechHelp.title', { language }),
            t(android ? 'speechHelp.android' : 'speechHelp.ios', { language }),
            [{ text: t('voiceHelp.ok') }],
          );
        } else {
          get('speech');
        }
        break;
      case 'translation_language_missing':
        get('translation');
        break;
      case 'voice_missing':
        addVoice(otherLang(from));
        break;
      default:
        retry();
    }
  }

  return {
    code,
    /** The language the problem is about. */
    lang: code === 'voice_missing' ? otherLang(from) : from,
    downloading,
    fix,
    alternative: code === 'mic_denied' ? { label: t('speak.useTyping'), onPress: typeInstead } : undefined,
  };
}
