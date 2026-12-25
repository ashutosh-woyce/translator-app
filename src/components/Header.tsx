import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useT } from '../localization';
import { useTheme } from '../theme/ThemeProvider';
import { Icon } from './Icon';

export function Header({
  title,
  onSettings,
  onBack,
}: {
  title: string;
  onSettings?: () => void;
  onBack?: () => void;
}) {
  const t = useT();
  const theme = useTheme();
  const button = (label: string, icon: 'back' | 'settings', onPress: () => void) => (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        {
          width: theme.minTouch,
          height: theme.minTouch,
          borderRadius: theme.radius.icon,
          backgroundColor: theme.android ? undefined : theme.colors.card,
          opacity: pressed ? 0.6 : 1,
        },
      ]}
    >
      <Icon name={icon} color={theme.colors.text} />
    </Pressable>
  );
  return (
    <View style={[styles.row, { paddingHorizontal: theme.spacing.screen }]}>
      {onBack && button(t('common.back'), 'back', onBack)}
      <Text
        accessibilityRole="header"
        maxFontSizeMultiplier={1.4} // already large, and the content needs the room
        style={[styles.title, theme.title, { color: theme.colors.text }]}
      >
        {title}
      </Text>
      {onSettings && button(t('common.settings'), 'settings', onSettings)}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingTop: 8, paddingBottom: 12 },
  title: { flex: 1 },
  button: { alignItems: 'center', justifyContent: 'center' },
});
