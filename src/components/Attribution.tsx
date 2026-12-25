import React from 'react';
import { Image } from 'react-native';
import { useT } from '../localization';
import { useTheme } from '../theme/ThemeProvider';

/** Google's own artwork, unmodified, from https://docs.cloud.google.com/translate/attribution. */
const BADGE = {
  light: require('../assets/google/color-regular.png'),
  dark: require('../assets/google/white-regular.png'),
};

/** Android translates with Google's ML Kit, which asks for this. iOS uses Apple's translator. */
export function Attribution() {
  const t = useT();
  const { android, isDark } = useTheme();
  if (!android) return null;
  return (
    <Image
      accessible
      accessibilityRole="image"
      accessibilityLabel={t('common.poweredByGoogle')}
      source={isDark ? BADGE.dark : BADGE.light}
    />
  );
}
