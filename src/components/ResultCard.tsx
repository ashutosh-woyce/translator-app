import Clipboard from '@react-native-clipboard/clipboard';
import React, { useEffect, useState } from 'react';
import { AccessibilityInfo, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown } from 'react-native-reanimated';
import type { Lang } from '../api/types';
import { useT } from '../localization';
import { Attribution } from './Attribution';
import { Button } from './Button';
import { Card } from './Card';
import { Txt } from './Txt';

const COPIED_MS = 2000;

export function ResultCard({
  lang,
  text,
  playing,
  saved,
  announce = false,
  onPlay,
  onSave,
}: {
  /** The language of the translation. */
  lang: Lang;
  text: string;
  playing: boolean;
  saved: boolean;
  /** Reads a new translation aloud to screen reader users. Leave off when it will be played. */
  announce?: boolean;
  onPlay: () => void;
  onSave: () => void;
}) {
  const t = useT();
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    setCopied(false);
    if (announce) AccessibilityInfo.announceForAccessibility(text);
  }, [announce, text]);

  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), COPIED_MS);
    return () => clearTimeout(timer);
  }, [copied]);

  return (
    <Animated.View entering={FadeInDown.duration(200)}>
      <Card style={styles.card}>
        <Txt size="label" color={`${lang}Text`} style={styles.language}>
          {t(`language.${lang}`)}
        </Txt>
        <Txt size="target" selectable accessibilityLanguage={lang === 'es' ? 'es-MX' : 'en-US'}>
          {text}
        </Txt>
        <Attribution />
        <View style={styles.actions}>
          <Button
            lang={lang}
            label={playing ? t('common.playing') : t('common.play')}
            accessibilityLabel={playing ? t('common.stopPlaying') : t('common.play')}
            onPress={onPlay}
          />
          <Button
            label={copied ? t('common.copied') : t('common.copy')}
            onPress={() => {
              Clipboard.setString(text);
              setCopied(true);
            }}
          />
          <Button label={saved ? t('common.saved') : t('common.save')} selected={saved} onPress={onSave} />
        </View>
      </Card>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  card: { gap: 10 },
  language: { textTransform: 'capitalize' },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: 10, marginTop: 4 },
});
