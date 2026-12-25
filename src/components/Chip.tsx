import React from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';

export function Chip({
  label,
  selected,
  onPress,
}: {
  label: string;
  /** Leave out when the chip is an action, not a choice. */
  selected?: boolean;
  onPress: () => void;
}) {
  const { colors, radius, minTouch } = useTheme();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected }}
      onPress={onPress}
      style={({ pressed }) => [
        styles.chip,
        {
          minHeight: minTouch,
          borderRadius: radius.chip,
          backgroundColor: selected ? colors.strong : colors.neutral,
          opacity: pressed ? 0.7 : 1,
        },
      ]}
    >
      <Text
        style={[
          styles.label,
          selected !== undefined && styles.choice,
          { color: selected ? colors.onStrong : colors.text },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  chip: { justifyContent: 'center', paddingHorizontal: 16, paddingVertical: 6 },
  label: { fontSize: 14 },
  choice: { fontSize: 16, fontWeight: '600' },
});
