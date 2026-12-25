import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppError } from '../api/errors';
import { createPlaybackApi } from '../api/playback';
import { createSpeechApi } from '../api/speech';
import NativePlayback from '../api/specs/NativePlayback';
import NativeSpeech from '../api/specs/NativeSpeech';
import NativeTranslator from '../api/specs/NativeTranslator';
import { createTranslatorApi } from '../api/translator';
import type { Lang, SpeechLocale } from '../api/types';

/** Temporary: exercises each native module by hand. Removed in Task 11. */
export function ProofScreen() {
  const [from, setFrom] = useState<Lang>('en');
  const [log, setLog] = useState<string[]>([]);
  const [heard, setHeard] = useState('');
  const [level, setLevel] = useState(0);
  const counter = useRef(0);
  const api = useMemo(
    () => ({
      speech: createSpeechApi(NativeSpeech!),
      translator: createTranslatorApi(NativeTranslator!),
      playback: createPlaybackApi(NativePlayback!),
    }),
    [],
  );
  const to: Lang = from === 'en' ? 'es' : 'en';
  const localesOf = (lang: Lang): SpeechLocale[] => (lang === 'en' ? ['en-US'] : ['es-MX', 'es-US', 'es-ES']);
  /** The first installed variant, or else the first that can be obtained. */
  const speechLocale = async (lang: Lang) => {
    const options = localesOf(lang);
    const statuses = await Promise.all(options.map(l => api.speech.status(l)));
    const installed = statuses.indexOf('installed');
    const obtainable = statuses.findIndex(status => status !== 'unsupported');
    return options[installed >= 0 ? installed : Math.max(obtainable, 0)];
  };
  const speak = async (words: string, lang: Lang) => {
    const installed = await api.playback.installedLocales();
    const voice = localesOf(lang).find(l => installed.includes(l)) ?? installed.find(l => l.startsWith(lang));
    add(`voice: ${voice}`);
    return api.playback.speak(words, voice ?? localesOf(lang)[0], 1);
  };
  const add = (line: string) => setLog(lines => [`${new Date().toISOString().slice(14, 23)}  ${line}`, ...lines]);
  const act = (name: string, work: () => Promise<unknown>) => async () => {
    const began = Date.now();
    try {
      const result = await work();
      add(`${name}: ${JSON.stringify(result) ?? 'ok'} (${Date.now() - began} ms)`);
    } catch (error) {
      add(`${name}: ERROR ${error instanceof AppError ? `${error.code} ${error.message}` : String(error)}`);
    }
  };

  useEffect(
    () =>
      api.speech.subscribe(event => {
        if (event.type === 'level') return setLevel(event.level);
        if (event.type === 'error') return add(`event error: ${event.code}`);
        setHeard(event.text);
        add(`${event.type}: ${event.text}`);
      }),
    [api],
  );

  const sample = from === 'en' ? 'Where is the nearest train station?' : '¿Cuánto cuesta esto?';
  const text = heard || sample;
  const buttons: Array<[string, () => void]> = [
    [`Direction ${from} → ${to}`, () => { setFrom(to); setHeard(''); }],
    ['Permission', act('permission', () => api.speech.permission())],
    ['Ask permission', act('request', () => api.speech.requestPermission())],
    ['Speech status', act('speech status', async () => Promise.all(
      (['en-US', 'es-MX', 'es-US', 'es-ES'] as const).map(async l => `${l}=${await api.speech.status(l)}`)))],
    ['Get speech', act('speech download', async () => api.speech.download(await speechLocale(from)))],
    ['Translate status', act('translate status', () => api.translator.status())],
    ['Get translation', act('translate download', () => api.translator.download(false))],
    ['Voices', act('voices', async () => (await api.playback.installedLocales()).filter(l => /^(en|es)/.test(l)))],
    ['Start mic', act('start', async () => { setHeard(''); const locale = await speechLocale(from); add(`listening in ${locale}`); return api.speech.start(String(++counter.current), locale); })],
    ['Stop mic', act('stop', () => api.speech.stop())],
    ['Cancel mic', act('cancel', () => api.speech.cancel())],
    ['Translate', act('translate', () => api.translator.translate(text, from, to))],
    ['Translate + speak', act('speak', async () => {
      const result = await api.translator.translate(text, from, to);
      add(`translated: ${result}`);
      return speak(result, to);
    })],
    ['Speak sample', act('speak sample', () => speak(sample, from))],
    ['Stop voice', act('stop voice', () => api.playback.stop())],
  ];

  return (
    <SafeAreaView style={styles.screen}>
      <Text style={styles.text}>{text}</Text>
      <View style={[styles.level, { width: `${Math.round(level * 100)}%` }]} />
      <View style={styles.buttons}>
        {buttons.map(([label, onPress]) => (
          <Pressable key={label} accessibilityRole="button" onPress={onPress} style={styles.button}>
            <Text style={styles.label}>{label}</Text>
          </Pressable>
        ))}
      </View>
      <ScrollView style={styles.logBox}>
        {log.map((line, index) => (
          <Text key={log.length - index} selectable style={styles.log}>{line}</Text>
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  logBox: { flex: 1 },
  screen: { flex: 1, padding: 12, backgroundColor: '#FFFFFF' },
  text: { fontSize: 18, fontWeight: '600', color: '#14202B', minHeight: 48 },
  level: { height: 6, backgroundColor: '#1F4FD1', marginVertical: 6 },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: 8 },
  button: { backgroundColor: '#E6E9EF', borderRadius: 10, padding: 12 },
  label: { color: '#14202B', fontWeight: '600' },
  log: { color: '#14202B', fontSize: 13, marginBottom: 4 },
});
