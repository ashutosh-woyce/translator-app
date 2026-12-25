import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, { useAnimatedStyle, useSharedValue, withTiming, type SharedValue } from 'react-native-reanimated';
import type { Lang } from '../api/types';
import { useTheme } from '../theme/ThemeProvider';

/** How strongly each bar reacts, from the prototype's shape. */
const SHAPE = [0.3, 0.5, 0.75, 0.45, 0.9, 0.6, 1, 0.55, 0.8, 0.4, 0.25];

function Bar({ level, share, color }: { level: SharedValue<number>; share: number; color: string }) {
  const height = useAnimatedStyle(() => ({ height: 8 + 48 * share * level.value }));
  return <Animated.View style={[styles.bar, { backgroundColor: color }, height]} />;
}

/** Follows the real microphone level without re-rendering. */
export function LevelBars({
  onLevel,
  lang,
}: {
  onLevel: (fn: (level: number) => void) => () => void;
  lang: Lang;
}) {
  const { colors } = useTheme();
  const shown = useSharedValue(0);
  useEffect(
    () =>
      onLevel(level => {
        shown.value = withTiming(level, { duration: 100 });
      }),
    [onLevel, shown],
  );
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.row}>
      {SHAPE.map((share, index) => (
        <Bar key={index} level={shown} share={share} color={colors[`${lang}Text`]} />
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { height: 56, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6 },
  bar: { width: 6, borderRadius: 3 },
});
