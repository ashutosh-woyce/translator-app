import React from 'react';
import { StyleSheet, View } from 'react-native';
import type { ErrorCode } from '../api/errors';
import type { Lang } from '../api/types';
import { useT } from '../localization';
import { Button } from './Button';
import { Card } from './Card';
import { Txt } from './Txt';

/** Says what went wrong and offers the next step. */
export function ErrorNotice({
  code,
  lang,
  onAction,
  alternative,
}: {
  code: ErrorCode;
  /** The language the problem is about. */
  lang: Lang;
  onAction: () => void;
  alternative?: { label: string; onPress: () => void };
}) {
  const t = useT();
  return (
    <Card style={styles.card} accessibilityLiveRegion="polite">
      <Txt accessibilityRole="alert">{t(`error.${code}.message`, { language: t(`language.${lang}`) })}</Txt>
      <View style={styles.actions}>
        <Button label={t(`error.${code}.action`)} onPress={onAction} />
        {alternative && <Button label={alternative.label} onPress={alternative.onPress} />}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { gap: 12 },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
});
