import React from 'react';
import { View, type ViewProps } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';

/** `source` holds what was said or typed. On Android it is tinted instead of outlined. */
export function Card({ tone = 'result', style, ...rest }: ViewProps & { tone?: 'source' | 'result' }) {
  const { colors, radius, spacing, lift, android } = useTheme();
  const flat = android && tone === 'source';
  return (
    <View
      {...rest}
      style={[
        {
          padding: spacing.card,
          borderRadius: radius.card,
          backgroundColor: tone === 'source' ? colors.sourceCard : colors.card,
        },
        !flat && lift,
        style,
      ]}
    />
  );
}
