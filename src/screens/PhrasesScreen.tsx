import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import { useNavigation } from '@react-navigation/native';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, FlatList, StyleSheet, TextInput, View } from 'react-native';
import { Button } from '../components/Button';
import { Chip } from '../components/Chip';
import { EmptyState } from '../components/EmptyState';
import { MainHeader } from '../components/MainHeader';
import { PhraseRow } from '../components/PhraseRow';
import { Screen } from '../components/Screen';
import { Txt } from '../components/Txt';
import { useT } from '../localization';
import type { TabParams } from '../navigation/types';
import { usePhrases, type Phrase, type PhraseList } from '../store/phrases';
import { useSettings } from '../store/settings';
import { useTheme } from '../theme/ThemeProvider';
import { matchesSearch } from '../utils/text';

const UNDO_MS = 6000;

export function PhrasesScreen() {
  const t = useT();
  const { colors, radius, spacing, minTouch } = useTheme();
  const navigation = useNavigation<BottomTabNavigationProp<TabParams>>();
  const [list, setList] = useState<PhraseList>('saved');
  const [query, setQuery] = useState('');
  const [deleted, setDeleted] = useState<{ list: PhraseList; phrase: Phrase }>();
  const phrases = usePhrases(state => state[list]);
  const { remove, restore, clearRecent } = usePhrases.getState();
  const keepHistory = useSettings(settings => settings.keepHistory);

  const shown = useMemo(() => phrases.filter(phrase => matchesSearch(phrase, query)), [phrases, query]);

  useEffect(() => {
    if (!deleted) return;
    const timer = setTimeout(() => setDeleted(undefined), UNDO_MS);
    return () => clearTimeout(timer);
  }, [deleted]);

  const onOpen = useCallback(({ en, es }: Phrase) => navigation.navigate('Type', { phrase: { en, es } }), [navigation]);
  const onDelete = useCallback(
    ({ id }: Phrase) => {
      const phrase = remove(list, id);
      if (phrase) setDeleted({ list, phrase });
    },
    [list, remove],
  );

  const confirmClear = () =>
    Alert.alert(t('phrases.clearTitle'), t('phrases.clearMessage'), [
      { text: t('common.cancel'), style: 'cancel' },
      {
        text: t('phrases.clearHistory'),
        style: 'destructive',
        onPress: () => {
          clearRecent();
          setDeleted(undefined);
        },
      },
    ]);

  const emptyMessage = () => {
    if (phrases.length > 0) return t('phrases.noMatches', { query: query.trim() });
    if (list === 'saved') return t('phrases.emptySaved');
    return t(keepHistory ? 'phrases.emptyRecent' : 'phrases.historyOff');
  };

  return (
    <Screen header={<MainHeader title={t('phrases.title')} />}>
      <View style={[styles.row, { gap: spacing.small }]}>
        <Chip label={t('phrases.saved')} selected={list === 'saved'} onPress={() => setList('saved')} />
        <Chip label={t('phrases.recent')} selected={list === 'recent'} onPress={() => setList('recent')} />
      </View>
      <TextInput
        accessibilityLabel={t('phrases.search')}
        placeholder={t('phrases.search')}
        placeholderTextColor={colors.textSecondary}
        value={query}
        onChangeText={setQuery}
        autoCorrect={false}
        returnKeyType="search"
        clearButtonMode="while-editing"
        style={[
          styles.search,
          {
            minHeight: minTouch,
            borderRadius: radius.row,
            borderColor: colors.border,
            backgroundColor: colors.card,
            color: colors.text,
          },
        ]}
      />
      <FlatList
        style={styles.list}
        contentContainerStyle={styles.items}
        data={shown}
        keyExtractor={phrase => phrase.id}
        keyboardShouldPersistTaps="handled"
        automaticallyAdjustKeyboardInsets
        renderItem={({ item }) => <PhraseRow phrase={item} onOpen={onOpen} onDelete={onDelete} />}
        ListEmptyComponent={<EmptyState icon="saved" message={emptyMessage()} />}
        ListFooterComponent={
          list === 'recent' && phrases.length > 0 && query === '' ? (
            <Button label={t('phrases.clearHistory')} onPress={confirmClear} />
          ) : undefined
        }
      />
      {deleted && (
        <View
          accessibilityLiveRegion="polite"
          style={[styles.undo, { backgroundColor: colors.card, borderColor: colors.border, borderRadius: radius.row }]}
        >
          <Txt style={styles.undoText}>{t('phrases.deleted')}</Txt>
          <Button
            label={t('common.undo')}
            onPress={() => {
              restore(deleted.list, deleted.phrase);
              setDeleted(undefined);
            }}
          />
        </View>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap' },
  search: { fontSize: 16, paddingHorizontal: 16, borderWidth: 1 },
  // The shadow of each row needs room at the sides.
  list: { flex: 1, marginHorizontal: -20 },
  items: { gap: 10, paddingHorizontal: 20, paddingBottom: 8 },
  undo: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 8,
    paddingLeft: 16,
    paddingRight: 8,
    borderWidth: 1,
  },
  undoText: { flex: 1 },
});
