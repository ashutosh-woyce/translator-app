import { useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import React, { useEffect } from 'react';
import { Alert, Keyboard, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { Chip } from '../components/Chip';
import { ErrorNotice } from '../components/ErrorNotice';
import { LanguageBar } from '../components/LanguageBar';
import { MainHeader } from '../components/MainHeader';
import { ResultCard } from '../components/ResultCard';
import { Screen } from '../components/Screen';
import { Skeleton } from '../components/Skeleton';
import { Txt } from '../components/Txt';
import { LIMITS } from '../constants/limits';
import { SAMPLES } from '../constants/samples';
import { useAddVoice } from '../hooks/useAddVoice';
import { useT } from '../localization';
import type { TabParams } from '../navigation/types';
import { otherLang } from '../services/conversation';
import { useTypedTranslation } from '../services/typedTranslation';
import { usePhrases } from '../store/phrases';
import { useSettings } from '../store/settings';
import { useTheme } from '../theme/ThemeProvider';

const DOWNLOAD_ERRORS = ['translation_language_missing', 'offline', 'low_storage', 'download_failed'];

export function TypeScreen() {
  const t = useT();
  const { colors, android, spacing } = useTheme();
  const navigation = useNavigation();
  const { params } = useRoute<RouteProp<TabParams, 'Type'>>();
  const from = useSettings(settings => settings.from);
  const autoPlay = useSettings(settings => settings.autoPlay);
  const addVoice = useAddVoice();
  const typed = useTypedTranslation();
  const { draft, result, status, error, open, stopPlaying, downloadThenTranslate } = typed;
  const to = otherLang(from);

  const phrase = params?.phrase;
  useEffect(() => {
    if (phrase) open(phrase);
  }, [open, phrase]);

  useEffect(() => navigation.addListener('blur', stopPlaying), [navigation, stopPlaying]);

  const pair = from === 'en' ? ([draft.trim(), result] as const) : ([result, draft.trim()] as const);
  const saved = usePhrases(phrases => result !== '' && phrases.isSaved(...pair));
  const toggleSaved = usePhrases(phrases => phrases.toggleSaved);

  const translate = () => {
    Keyboard.dismiss();
    typed.translate();
  };

  const fix = () => {
    if (error === 'voice_missing') {
      addVoice(to);
    } else if (error === 'needs_wifi') {
      Alert.alert(t('mobileData.title'), t('mobileData.message'), [
        { text: t('common.cancel'), style: 'cancel' },
        { text: t('mobileData.confirm'), onPress: () => downloadThenTranslate(true) },
      ]);
    } else if (error && DOWNLOAD_ERRORS.includes(error)) {
      downloadThenTranslate(false);
    } else {
      translate();
    }
  };

  return (
    <Screen
      scroll
      header={
        <>
          <MainHeader />
          <LanguageBar from={from} onSwap={typed.swap} />
        </>
      }
    >
      <Card tone="source">
        <Txt size="label" color="textSecondary">
          {t('type.label', { language: t(`language.${from}`) })}
        </Txt>
        <TextInput
          accessibilityLabel={t('type.label', { language: t(`language.${from}`) })}
          multiline
          scrollEnabled={false}
          value={draft}
          onChangeText={typed.setDraft}
          // A longer phrase opened from Recent must not be cut by the field itself.
          maxLength={Math.max(LIMITS.typeMax, draft.length)}
          selectionColor={colors[`${from}Text`]}
          style={[styles.input, { color: colors.text }]}
        />
        <View style={styles.row}>
          <Txt size="label" color="textSecondary" style={styles.count}>
            {t('type.characters', { used: draft.length, max: LIMITS.typeMax })}
          </Txt>
          <Button label={t('common.clear')} onPress={typed.clear} disabled={draft === ''} />
        </View>
      </Card>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        style={[styles.samples, { marginHorizontal: -spacing.screen }]}
        contentContainerStyle={{ gap: spacing.small, paddingHorizontal: spacing.screen }}
      >
        {SAMPLES[from].map(sample => (
          <Chip key={sample} label={sample} onPress={() => typed.setDraft(sample)} />
        ))}
      </ScrollView>

      <Button
        kind="wide"
        label={t(android ? 'type.translateWithGoogle' : 'type.translate')}
        disabled={draft.trim() === '' || status === 'translating' || status === 'downloading'}
        onPress={translate}
      />

      {(status === 'translating' || status === 'downloading') && (
        <Card>
          {status === 'downloading' && <Txt color="textSecondary">{t('common.downloading')}</Txt>}
          <Skeleton />
        </Card>
      )}
      {error && <ErrorNotice code={error} lang={to} onAction={fix} />}
      {status === 'done' && (
        <ResultCard
          lang={to}
          text={result}
          playing={typed.playing}
          saved={saved}
          announce={typed.fresh && !autoPlay}
          onPlay={typed.togglePlay}
          onSave={() => toggleSaved(...pair)}
        />
      )}
      {status === 'idle' && (
        <Txt color="textSecondary" style={styles.hint}>
          {t('type.empty')}
        </Txt>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  input: { minHeight: 112, marginTop: 4, padding: 0, fontSize: 21, lineHeight: 28, textAlignVertical: 'top' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  count: { flex: 1 },
  samples: { flexGrow: 0 },
  hint: { textAlign: 'center', paddingVertical: 16 },
});
