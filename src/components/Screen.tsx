import { BottomTabBarHeightContext } from '@react-navigation/bottom-tabs';
import React, { useContext, type ReactNode } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '../theme/ThemeProvider';
import { KeyboardSpace } from './KeyboardSpace';

/** Background, safe area and the 600-point content width that tablets need. */
export function Screen({
  header,
  scroll = false,
  children,
}: {
  header?: ReactNode;
  scroll?: boolean;
  children: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const { colors, spacing } = useTheme();
  // The tab bar already covers the system bar. Other screens have to stay clear of it themselves.
  const inTabs = useContext(BottomTabBarHeightContext) !== undefined;
  const padding = {
    paddingHorizontal: spacing.screen,
    paddingTop: spacing.gap,
    paddingBottom: spacing.gap + (inTabs ? 0 : insets.bottom),
    gap: spacing.gap,
  };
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
      <KeyboardSpace>
        <View testID="screen-content" style={styles.content}>
          {header}
          {scroll ? (
            <ScrollView
              testID="screen-scroll"
              contentContainerStyle={padding}
              keyboardShouldPersistTaps="handled"
              automaticallyAdjustKeyboardInsets
            >
              {children}
            </ScrollView>
          ) : (
            <View style={[styles.fill, padding]}>{children}</View>
          )}
        </View>
      </KeyboardSpace>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { flex: 1, width: '100%', maxWidth: 600, alignSelf: 'center' },
});
