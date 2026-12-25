import React, { useEffect } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import type { Lang } from '../api/types';
import { useT } from '../localization';
import { otherLang } from '../services/conversation';
import { useTheme } from '../theme/ThemeProvider';
import { Icon } from './Icon';
import { Txt } from './Txt';

export function LanguageBar({ from, onSwap }: { from: Lang; onSwap: () => void }) {
  const t = useT();
  const { colors, radius, minTouch, lift, spacing } = useTheme();
  const to = otherLang(from);
  const half = from === 'en' ? 0 : 180;
  const angle = useSharedValue(half);
  useEffect(() => {
    angle.value = withTiming(half, { duration: 200 });
  }, [angle, half]);
  const turn = useAnimatedStyle(() => ({ transform: [{ rotate: `${angle.value}deg` }] }));
  const names = { from: t(`language.${from}`), to: t(`language.${to}`) };

  return (
    <View
      style={[
        styles.bar,
        lift,
        { marginHorizontal: spacing.screen, borderRadius: radius.bar, backgroundColor: colors.card },
      ]}
    >
      <View accessible accessibilityLabel={t('common.direction', names)} style={StyleSheet.absoluteFill} />
      <Txt maxFontSizeMultiplier={1.6} importantForAccessibility="no" accessible={false} color={`${from}Text`} style={styles.name}>
        {names.from}
      </Txt>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={t('common.swap')}
        onPress={onSwap}
        style={({ pressed }) => [
          styles.swap,
          {
            width: minTouch,
            height: minTouch,
            borderRadius: radius.swap,
            backgroundColor: colors.strong,
            opacity: pressed ? 0.6 : 1,
          },
        ]}
      >
        <Animated.View style={turn}>
          <Icon name="swap" size={20} color={colors.onStrong} />
        </Animated.View>
      </Pressable>
      <Txt maxFontSizeMultiplier={1.6} importantForAccessibility="no" accessible={false} color={`${to}Text`} style={styles.name}>
        {names.to}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flexDirection: 'row', alignItems: 'center', padding: 6 },
  name: { flex: 1, textAlign: 'center', fontWeight: '600', textTransform: 'capitalize' },
  swap: { alignItems: 'center', justifyContent: 'center' },
});
