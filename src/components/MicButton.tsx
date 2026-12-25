import React from 'react';
import { Pressable, StyleSheet } from 'react-native';
import Animated, { ZoomIn } from 'react-native-reanimated';
import type { Lang } from '../api/types';
import { useT } from '../localization';
import { useTheme } from '../theme/ThemeProvider';
import { Icon } from './Icon';

export function MicButton({
  lang,
  listening,
  onPress,
}: {
  lang: Lang;
  listening: boolean;
  onPress: () => void;
}) {
  const t = useT();
  const { colors, radius } = useTheme();
  const name = listening ? 'stop' : 'speak';
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={
        listening ? t('common.stopSpeaking') : t('common.startSpeaking', { language: t(`language.${lang}`) })
      }
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        { borderRadius: radius.mic, backgroundColor: colors[`${lang}Fill`], opacity: pressed ? 0.8 : 1 },
      ]}
    >
      <Animated.View key={name} entering={ZoomIn.duration(150)}>
        <Icon name={name} size={listening ? 28 : 34} color={colors.onFill} />
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: {
    width: 88,
    height: 88,
    alignItems: 'center',
    justifyContent: 'center',
    boxShadow: '0 10px 24px rgba(20,32,43,0.22)',
  },
});
