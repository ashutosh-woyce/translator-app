import React, { useEffect } from 'react';
import { StyleSheet, View } from 'react-native';
import Animated, {
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withTiming,
} from 'react-native-reanimated';
import { useT } from '../localization';
import { useTheme } from '../theme/ThemeProvider';

/** Stands in for a translation that is on its way. */
export function Skeleton() {
  const t = useT();
  const { colors } = useTheme();
  const still = useReducedMotion();
  const opacity = useSharedValue(1);
  useEffect(() => {
    if (!still) opacity.value = withRepeat(withTiming(0.4, { duration: 600 }), -1, true);
  }, [opacity, still]);
  const pulse = useAnimatedStyle(() => ({ opacity: opacity.value }));
  const line = [styles.line, { backgroundColor: colors.neutral }];
  return (
    <View accessible accessibilityLabel={t('common.translating')} accessibilityState={{ busy: true }}>
      <Animated.View style={[styles.lines, pulse]}>
        <View style={line} />
        <View style={[line, styles.short]} />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  lines: { gap: 10, paddingVertical: 6 },
  line: { height: 20, borderRadius: 6 },
  short: { width: '60%' },
});
