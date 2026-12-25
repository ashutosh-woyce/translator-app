import { useCallback } from 'react';
import { Alert } from 'react-native';
import { useT } from '../localization';

/** Asks before a download uses mobile data. */
export function useMobileDataPrompt() {
  const t = useT();
  return useCallback(
    (onYes: () => void) =>
      Alert.alert(t('mobileData.title'), t('mobileData.message'), [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('mobileData.confirm'), onPress: onYes },
      ]),
    [t],
  );
}
