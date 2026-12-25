import React, { memo } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import ReanimatedSwipeable from 'react-native-gesture-handler/ReanimatedSwipeable';
import { useT } from '../localization';
import type { Phrase } from '../store/phrases';
import { useTheme } from '../theme/ThemeProvider';
import { Attribution } from './Attribution';
import { Txt } from './Txt';

/** Swipe left to delete. Screen readers get the same as an action on the row. */
function Row({
  phrase,
  onOpen,
  onDelete,
}: {
  phrase: Phrase;
  onOpen: (phrase: Phrase) => void;
  onDelete: (phrase: Phrase) => void;
}) {
  const t = useT();
  const { colors, radius, lift, minTouch } = useTheme();
  return (
    <ReanimatedSwipeable
      friction={2}
      rightThreshold={60}
      overshootRight={false}
      onSwipeableOpen={() => onDelete(phrase)}
      renderRightActions={() => (
        <View style={[styles.delete, { backgroundColor: colors.danger, borderRadius: radius.row }]}>
          <Txt color="card" style={styles.deleteLabel}>
            {t('common.delete')}
          </Txt>
        </View>
      )}
    >
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`${phrase.en}. ${phrase.es}`}
        accessibilityHint={t('phrases.openHint')}
        accessibilityActions={[{ name: 'delete', label: t('common.delete') }]}
        onAccessibilityAction={({ nativeEvent }) => {
          if (nativeEvent.actionName === 'delete') onDelete(phrase);
        }}
        onPress={() => onOpen(phrase)}
        style={({ pressed }) => [
          styles.row,
          lift,
          {
            minHeight: minTouch,
            borderRadius: radius.row,
            backgroundColor: pressed ? colors.neutral : colors.card,
          },
        ]}
      >
        <Txt size="small" color="textSecondary">
          {phrase.en}
        </Txt>
        <Txt style={styles.spanish}>{phrase.es}</Txt>
        <Attribution />
      </Pressable>
    </ReanimatedSwipeable>
  );
}

export const PhraseRow = memo(Row);

const styles = StyleSheet.create({
  row: { paddingHorizontal: 16, paddingVertical: 14, gap: 4 },
  spanish: { fontSize: 18, lineHeight: 24, fontWeight: '600' },
  delete: { width: 110, marginLeft: 8, alignItems: 'center', justifyContent: 'center' },
  deleteLabel: { fontWeight: '600' },
});
