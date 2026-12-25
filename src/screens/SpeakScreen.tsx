import { useNavigation } from '@react-navigation/native';
import React, { useEffect, useRef } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Attribution } from '../components/Attribution';
import { Card } from '../components/Card';
import { EmptyState } from '../components/EmptyState';
import { ErrorNotice } from '../components/ErrorNotice';
import { LanguageBar } from '../components/LanguageBar';
import { LevelBars } from '../components/LevelBars';
import { MainHeader } from '../components/MainHeader';
import { MicButton } from '../components/MicButton';
import { ResultCard } from '../components/ResultCard';
import { Screen } from '../components/Screen';
import { Skeleton } from '../components/Skeleton';
import { Txt } from '../components/Txt';
import { useConversation } from '../hooks/useConversation';
import { useConversationProblem } from '../hooks/useConversationProblem';
import { useKeepAwake } from '../hooks/useKeepAwake';
import { useT } from '../localization';
import { otherLang } from '../services/conversation';
import { usePhrases } from '../store/phrases';
import { useSettings } from '../store/settings';
import { useTheme } from '../theme/ThemeProvider';

export function SpeakScreen() {
  const t = useT();
  const { spacing } = useTheme();
  const navigation = useNavigation();
  const from = useSettings(settings => settings.from);
  const autoPlay = useSettings(settings => settings.autoPlay);
  const updateSettings = useSettings(settings => settings.update);
  const conversation = useConversation();
  const { phase, source, target, playing, start, stop, cancel, togglePlay, onLevel, setFocused } = conversation;
  const problem = useConversationProblem(conversation);
  const to = otherLang(from);
  const listening = phase === 'listening';
  const names = { from: t(`language.${from}`), to: t(`language.${to}`) };

  // The direction is shared with Type. What is on screen belongs to the old one.
  const shownFrom = useRef(from);
  useEffect(() => {
    if (shownFrom.current === from) return;
    shownFrom.current = from;
    cancel();
  }, [cancel, from]);

  useEffect(() => navigation.addListener('blur', () => setFocused(false)), [navigation, setFocused]);
  useEffect(() => navigation.addListener('focus', () => setFocused(true)), [navigation, setFocused]);

  useKeepAwake(listening);

  // Long sentences push the translation off small screens. While listening, the newest words stay in view.
  const words = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const translationTop = useRef(0);
  const follow = () => {
    if (listening) words.current?.scrollToEnd({ animated: false });
    else if (phase === 'result') words.current?.scrollTo({ y: translationTop.current });
  };

  const pair = from === 'en' ? ([source, target] as const) : ([target, source] as const);
  const saved = usePhrases(phrases => phase === 'result' && phrases.isSaved(...pair));
  const toggleSaved = usePhrases(phrases => phrases.toggleSaved);

  return (
    <Screen
      header={
        <>
          <MainHeader />
          <LanguageBar from={from} onSwap={() => updateSettings({ from: to })} />
        </>
      }
    >
      <ScrollView
        ref={words}
        onContentSizeChange={follow}
        style={[styles.words, { marginHorizontal: -spacing.screen }]}
        contentContainerStyle={{ gap: spacing.gap, paddingHorizontal: spacing.screen, paddingBottom: spacing.gap }}
      >
        {phase === 'idle' && <EmptyState icon="speak" message={t('speak.empty', names)} />}
        {(listening || source !== '') && (
          <Card tone="source">
            <Txt size="label" color={listening ? `${from}Text` : 'textSecondary'}>
              {t(listening ? 'speak.listening' : 'speak.youSaid', { language: names.from })}
            </Txt>
            <Txt size={listening ? 'live' : 'source'} style={styles.source}>
              {source || '…'}
            </Txt>
          </Card>
        )}
        {listening && target !== '' && (
          <Card style={styles.live}>
            <Txt size="label" color={`${to}Text`}>
              {t('speak.live', { language: names.to })}
            </Txt>
            <Txt size="live" color="textSecondary">
              {target}
            </Txt>
            <Attribution />
          </Card>
        )}
        {(phase === 'translating' || problem.downloading) && (
          <Card>
            {problem.downloading && <Txt color="textSecondary">{t('common.downloading')}</Txt>}
            <Skeleton />
          </Card>
        )}
        {problem.code && !problem.downloading && (
          <ErrorNotice
            code={problem.code}
            lang={problem.lang}
            onAction={problem.fix}
            alternative={problem.alternative}
          />
        )}
        {phase === 'result' && (
          <View
            onLayout={({ nativeEvent }) => {
              translationTop.current = nativeEvent.layout.y;
              follow();
            }}
          >
            <ResultCard
              lang={to}
              text={target}
              playing={playing}
              saved={saved}
              announce={!autoPlay}
              onPlay={togglePlay}
              onSave={() => toggleSaved(...pair)}
            />
          </View>
        )}
      </ScrollView>
      <View style={styles.controls}>
        {listening && <LevelBars onLevel={onLevel} lang={from} />}
        <MicButton lang={from} listening={listening} onPress={listening ? stop : () => start(from)} />
        <Txt size="small" color="textSecondary" maxFontSizeMultiplier={1.4} style={styles.caption}>
          {listening ? t('speak.tapWhenDone') : t('speak.tapToSpeak', { language: names.from })}
        </Txt>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  words: { flex: 1 },
  source: { marginTop: 8 },
  live: { gap: 8 },
  controls: { alignItems: 'center', gap: 8 },
  caption: { textAlign: 'center' },
});
