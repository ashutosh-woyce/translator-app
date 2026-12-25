import React from 'react';
import { StyleSheet, View } from 'react-native';
import { useTheme } from '../theme/ThemeProvider';
import { Icon, type IconName } from './Icon';
import { Txt } from './Txt';

export function EmptyState({ icon, message }: { icon: IconName; message: string }) {
  const { colors } = useTheme();
  return (
    <View style={styles.box}>
      <Icon name={icon} size={32} color={colors.textSecondary} />
      <Txt color="textSecondary" style={styles.message}>
        {message}
      </Txt>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { alignItems: 'center', gap: 12, paddingVertical: 32, paddingHorizontal: 24 },
  message: { textAlign: 'center' },
});
