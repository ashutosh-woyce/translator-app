import React, { type ReactNode } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet } from 'react-native';

/**
 * Ends its content above the keyboard. Android draws the app behind the keyboard, so without this
 * fields and buttons there can't be reached. On iOS, scroll views make the room themselves.
 */
export function KeyboardSpace({ children }: { children: ReactNode }) {
  return (
    <KeyboardAvoidingView behavior="padding" enabled={Platform.OS === 'android'} style={styles.fill}>
      {children}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({ fill: { flex: 1 } });
