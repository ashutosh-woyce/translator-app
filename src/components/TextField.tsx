import React, { useState } from 'react';
import { Pressable, StyleSheet, TextInput, View, type TextInputProps } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { Icon, type IconName } from './Icon';
import { Txt } from './Txt';

export type TextFieldInput = React.ComponentRef<typeof TextInput>;

/** A labeled one-line field. `error` appears under it, and `action` is a button inside its right edge. */
export function TextField({
  label,
  icon,
  error,
  action,
  testID,
  ref,
  ...input
}: Omit<TextInputProps, 'style' | 'onFocus' | 'onBlur'> & {
  label: string;
  icon: IconName;
  error?: string;
  action?: { icon: IconName; label: string; onPress: () => void };
  ref?: React.Ref<TextFieldInput>;
}) {
  const { colors, radius, minTouch } = useTheme();
  const [focused, setFocused] = useState(false);
  const borderColor = error ? colors.danger : focused ? colors.text : colors.border;
  return (
    <View testID={testID} style={styles.field}>
      <Txt size="label" color="textSecondary">
        {label}
      </Txt>
      <View style={[styles.box, { backgroundColor: colors.background, borderColor, borderRadius: radius.row }]}>
        <View style={styles.icon}>
          <Icon name={icon} size={20} color={colors.textSecondary} />
        </View>
        <TextInput
          {...input}
          ref={ref}
          accessibilityLabel={label}
          placeholderTextColor={colors.textSecondary}
          selectionColor={colors.text}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          style={[styles.input, { color: colors.text }]}
        />
        {action && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={action.label}
            onPress={action.onPress}
            style={({ pressed }) => [
              styles.action,
              { minWidth: minTouch + 4, minHeight: minTouch, opacity: pressed ? 0.6 : 1 },
            ]}
          >
            <Icon name={action.icon} color={colors.textSecondary} />
          </Pressable>
        )}
      </View>
      {error && <FieldError>{error}</FieldError>}
    </View>
  );
}

export function FieldError({ children }: { children: string }) {
  return (
    <Txt size="small" color="danger" accessibilityRole="alert" accessibilityLiveRegion="polite">
      {children}
    </Txt>
  );
}

const styles = StyleSheet.create({
  field: { gap: 6 },
  box: { flexDirection: 'row', alignItems: 'center', borderWidth: 1.5 },
  input: { flex: 1, minHeight: 52, paddingLeft: 10, paddingRight: 4, paddingVertical: 12, fontSize: 16 },
  icon: { paddingLeft: 14 },
  action: { alignItems: 'center', justifyContent: 'center' },
});
