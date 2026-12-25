import { useIsFocused } from '@react-navigation/native';
import React, { useEffect } from 'react';
import { AccessibilityInfo, ScrollView, StyleSheet, View } from 'react-native';
import type { Lang } from '../api/types';
import { Attribution } from '../components/Attribution';
import { Button } from '../components/Button';
import { ErrorNotice } from '../components/ErrorNotice';
import { MainHeader } from '../components/MainHeader';
import { MicButton } from '../components/MicButton';
import { Screen } from '../components/Screen';
import { Skeleton } from '../components/Skeleton';
import { Txt } from '../components/Txt';
import { useConversation, type ConversationHook } from '../hooks/useConversation';
import { useConversationProblem } from '../hooks/useConversationProblem';
import { useKeepAwake } from '../hooks/useKeepAwake';
import { useShortScreen } from '../hooks/useShortScreen';
import { LanguageProvider, useT } from '../localization';
import { useSettings } from '../store/settings';
import { useTheme } from '../theme/ThemeProvider';

/** Two people share one phone: Spanish on top, turned around, and English below. */
export function FaceToFaceScreen() {
  const conversation = useConversation();
  const { setFocused, phase, target } = conversation;
  const focused = useIsFocused();
  const autoPlay = useSettings(settings => settings.autoPlay);

  useKeepAwake(focused);
  useEffect(() => setFocused(focused), [focused, setFocused]);

  // Screen readers say a new translation, unless the app is about to play it.
  useEffect(() => {
    if (phase === 'result' && !autoPlay) AccessibilityInfo.announceForAccessibility(target);
  }, [autoPlay, phase, target]);

  return (
    <Screen header={<MainHeader />}>
      {(['es', 'en'] as const).map(lang => (
        <LanguageProvider key={lang} value={lang}>
          <Half lang={lang} conversation={conversation} />
        </LanguageProvider>
      ))}
    </Screen>
  );
}

/** Labels stop growing here, so that the words get the room at the largest text sizes. */
const LABEL_GROWTH = 1.3;
/** Longer than this, words are shown a size smaller. */
const LONG = 80;

/** One person's side. Everything in it is in that person's language, whatever the app language is. */
function Half({ lang, conversation }: { lang: Lang; conversation: ConversationHook }) {
  const t = useT();
  const { colors, radius, spacing } = useTheme();
  const { phase, from, source, target, playing, error, start, stop, togglePlay } = conversation;
  const speaker = from === lang;
  const listening = speaker && phase === 'listening';
  const words = speaker ? source : target;
  // A missing voice concerns the person who asked to hear it, anything else the one who spoke.
  const problemHere = error !== undefined && (error === 'voice_missing' ? !speaker : speaker);
  const language = t(`language.${lang}`);
  const short = useShortScreen();
  const padding = short ? 12 : spacing.card;
  const label = (
    <Txt
      size="label"
      color={`${lang}Text`}
      maxFontSizeMultiplier={LABEL_GROWTH}
      style={[!listening && styles.capital, short && styles.beside]}
    >
      {listening ? t('speak.listening', { language }) : language}
    </Txt>
  );

  return (
    <View
      testID={`half-${lang}`}
      style={[
        styles.half,
        {
          padding,
          borderRadius: radius.card,
          backgroundColor: colors[lang === 'es' ? 'halfEs' : 'halfEn'],
        },
        lang === 'es' && styles.turned,
      ]}
    >
      {!short && label}
      <ScrollView testID={`words-${lang}`} style={styles.words} contentContainerStyle={styles.wordsContent}>
        {phase === 'idle' && (
          <Txt color="textSecondary" style={styles.centered}>
            {t('speak.tapToSpeak', { language })}
          </Txt>
        )}
        {words !== '' && (
          <Txt
            size={words.length > LONG ? 'source' : 'target'}
            style={[styles.centered, styles.strong]}
            accessibilityLanguage={lang === 'es' ? 'es-MX' : 'en-US'}
          >
            {words}
          </Txt>
        )}
        {phase === 'listening' && words === '' && <Txt size="target">…</Txt>}
        {!speaker && target !== '' && <Attribution />}
        {!speaker && phase === 'translating' && target === '' && (
          <View style={styles.wide}>
            <Skeleton />
          </View>
        )}
        {problemHere && <Problem conversation={conversation} />}
      </ScrollView>
      <View style={styles.controls}>
        <View style={styles.side}>
          {!speaker && phase === 'result' && (
            <Button
              maxFontSizeMultiplier={LABEL_GROWTH}
              label={playing ? t('common.playing') : t('common.play')}
              accessibilityLabel={playing ? t('common.stopPlaying') : t('common.play')}
              onPress={() => {
                togglePlay();
              }}
            />
          )}
        </View>
        <MicButton size="small" lang={lang} listening={listening} onPress={listening ? stop : () => start(lang)} />
        <View style={styles.side}>{short && label}</View>
      </View>
    </View>
  );
}

function Problem({ conversation }: { conversation: ConversationHook }) {
  const t = useT();
  const { code, lang, downloading, fix, alternative } = useConversationProblem(conversation);
  if (downloading) {
    return (
      <View style={styles.wide}>
        <Txt color="textSecondary">{t('common.downloading')}</Txt>
        <Skeleton />
      </View>
    );
  }
  return code ? (
    <View style={styles.wide}>
      <ErrorNotice code={code} lang={lang} onAction={fix} alternative={alternative} />
    </View>
  ) : null;
}

const styles = StyleSheet.create({
  half: { flex: 1, alignItems: 'center', gap: 8 },
  turned: { transform: [{ rotate: '180deg' }] },
  capital: { textTransform: 'capitalize' },
  words: { flex: 1, alignSelf: 'stretch' },
  wordsContent: { flexGrow: 1, alignItems: 'center', justifyContent: 'center', gap: 10 },
  centered: { textAlign: 'center' },
  strong: { fontWeight: '600' },
  beside: { alignSelf: 'flex-end' },
  wide: { alignSelf: 'stretch' },
  controls: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  side: { flex: 1, alignItems: 'flex-start' },
});
