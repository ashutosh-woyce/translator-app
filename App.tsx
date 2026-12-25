import React from 'react';
import { StatusBar, StyleSheet, Text } from 'react-native';
import { SafeAreaProvider, SafeAreaView } from 'react-native-safe-area-context';
import NativeSpeech from './src/api/specs/NativeSpeech';
import { ProofScreen } from './src/screens/ProofScreen';

export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar />
      <SafeAreaView style={styles.container}>
        <Text style={styles.title}>VozPuente</Text>
        {NativeSpeech ? <ProofScreen /> : null}
      </SafeAreaView>
    </SafeAreaProvider>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20 },
  title: { fontSize: 30, fontWeight: '700' },
});
