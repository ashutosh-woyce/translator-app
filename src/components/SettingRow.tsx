import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { Icon } from './Icon';
import { Txt } from './Txt';

/** A switch when `value` is given, otherwise a button. */
export function SettingRow({
  label,
  detail,
  value,
  onPress,
}: {
  label: string;
  detail?: string;
  value?: boolean;
  onPress: () => void;
}) {
  const { colors, radius, minTouch, android } = useTheme();
  const isSwitch = value !== undefined;
  return (
    <Pressable
      accessibilityRole={isSwitch ? 'switch' : 'button'}
      accessibilityLabel={detail ? `${label}, ${detail}` : label}
      accessibilityState={isSwitch ? { checked: value } : undefined}
      onPress={onPress}
      style={({ pressed }) => [
        styles.row,
        {
          minHeight: Math.max(52, minTouch),
          borderRadius: radius.row,
          backgroundColor: colors.card,
          borderWidth: android ? 1 : 0,
          borderColor: colors.border,
          opacity: pressed ? 0.7 : 1,
        },
      ]}
    >
      <View style={styles.text}>
        <Txt>{label}</Txt>
        {detail && (
          <Txt size="small" color="textSecondary">
            {detail}
          </Txt>
        )}
      </View>
      {isSwitch && (
        <View
          style={[
            styles.track,
            value ? styles.on : styles.off,
            { backgroundColor: value ? colors.enFill : colors.neutral },
          ]}
        >
          <Text style={[styles.mark, { color: value ? colors.onFill : colors.text }]}>{value ? '✓' : ''}</Text>
          <View style={[styles.knob, { backgroundColor: value ? colors.onFill : colors.textSecondary }]} />
        </View>
      )}
      {!isSwitch && (
        <View style={styles.forward}>
          <Icon name="back" size={18} color={colors.textSecondary} />
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 8 },
  text: { flex: 1 },
  track: { width: 52, height: 30, borderRadius: 15, alignItems: 'center', paddingHorizontal: 4 },
  on: { flexDirection: 'row', justifyContent: 'space-between' },
  off: { flexDirection: 'row-reverse', justifyContent: 'space-between' },
  mark: { fontSize: 13, fontWeight: '700', paddingHorizontal: 4 },
  knob: { width: 22, height: 22, borderRadius: 11 },
  forward: { transform: [{ rotate: '180deg' }] },
});
