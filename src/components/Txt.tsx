import React from 'react';
import { Text, type TextProps } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import type { Colors } from '../theme/tokens';

const SIZES = {
  label: { fontSize: 13, fontWeight: '600' },
  body: { fontSize: 16, lineHeight: 22 },
  small: { fontSize: 15, lineHeight: 21 },
  source: { fontSize: 21, lineHeight: 28 },
  target: { fontSize: 24, lineHeight: 32, fontWeight: '600' },
  live: { fontSize: 24, lineHeight: 32 },
} as const;

export function Txt({
  size = 'body',
  color = 'text',
  style,
  ...rest
}: TextProps & { size?: keyof typeof SIZES; color?: keyof Colors }) {
  const { colors } = useTheme();
  return <Text {...rest} style={[SIZES[size], { color: colors[color] }, style]} />;
}
