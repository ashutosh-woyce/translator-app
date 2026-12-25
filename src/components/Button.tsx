import React from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';
import type { Lang } from '../api/types';
import { useTheme } from '../theme/ThemeProvider';

/** With `lang` it takes that language's color, `wide` fills the row, and otherwise it is neutral. */
export function Button({
  label,
  accessibilityLabel = label,
  onPress,
  lang,
  kind,
  selected,
  disabled = false,
  busy = false,
  maxFontSizeMultiplier,
}: {
  label: string;
  accessibilityLabel?: string;
  onPress: () => void;
  lang?: Lang;
  kind?: 'wide';
  selected?: boolean;
  disabled?: boolean;
  /** Shows progress, and can't be pressed meanwhile. */
  busy?: boolean;
  /** Limits text growth where space is tight. */
  maxFontSizeMultiplier?: number;
}) {
  const { colors, radius, minTouch } = useTheme();
  const wide = kind === 'wide';
  const fill = lang ? colors[`${lang}Fill`] : wide ? colors.strong : colors.neutral;
  const ink = lang ? colors.onFill : wide ? colors.onStrong : colors.text;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled: disabled || busy, busy, selected }}
      disabled={disabled || busy}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        {
          minHeight: wide ? 52 : minTouch,
          borderRadius: wide ? radius.wide : radius.button,
          backgroundColor: fill,
          opacity: disabled ? 0.4 : pressed ? 0.7 : 1,
        },
      ]}
    >
      {busy && <ActivityIndicator color={ink} />}
      <Text maxFontSizeMultiplier={maxFontSizeMultiplier} style={[styles.label, wide && styles.wideLabel, { color: ink }]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  button: { flexDirection: 'row', gap: 10, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 16, paddingVertical: 6 },
  label: { fontSize: 15, fontWeight: '600', textAlign: 'center' },
  wideLabel: { fontSize: 17 },
});
