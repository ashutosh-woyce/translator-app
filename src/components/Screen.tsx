import React, { type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeProvider';

/** Background, safe area and the 600-point content width that tablets need. */
export function Screen({
  header,
  scroll = false,
  centered = false,
  children,
}: {
  header?: ReactNode;
  scroll?: boolean;
  /** With `scroll`: centers content shorter than the screen. */
  centered?: boolean;
  children: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const { colors, spacing } = useTheme();
  const padding = { paddingHorizontal: spacing.screen, paddingVertical: spacing.gap, gap: spacing.gap };
  return (
    <View
      style={[
        styles.fill,
        {
          backgroundColor: colors.background,
          paddingTop: insets.top,
          paddingLeft: insets.left,
          paddingRight: insets.right,
        },
      ]}
    >
      <View testID="screen-content" style={styles.content}>
        {header}
        {scroll ? (
          <ScrollView
            contentContainerStyle={[padding, centered && styles.centered]}
            keyboardShouldPersistTaps="handled"
            automaticallyAdjustKeyboardInsets
          >
            {children}
          </ScrollView>
        ) : (
          <View style={[styles.fill, padding]}>{children}</View>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  centered: { flexGrow: 1, justifyContent: 'center' },
  content: { flex: 1, width: '100%', maxWidth: 600, alignSelf: 'center' },
});
