import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { ErrorCode } from '../api/errors';
import type { Lang, ResourceStatus } from '../api/types';
import { useAddSpeech } from '../hooks/useAddSpeech';
import { useAddVoice } from '../hooks/useAddVoice';
import { useMobileDataPrompt } from '../hooks/useMobileDataPrompt';
import { useT } from '../localization';
import { useReadiness, useServices } from '../services/appServices';
import { Button } from './Button';
import { Card } from './Card';
import { Txt } from './Txt';

const LANGS: Lang[] = ['en', 'es'];
type Download = 'translation' | Lang;

/** What the phone has for offline use, and how to get the rest. */
export function LanguageStatus() {
  const t = useT();
  const { languages } = useServices();
  const { checked, readiness } = useReadiness();
  const askMobileData = useMobileDataPrompt();
  const addSpeech = useAddSpeech();
  const addVoice = useAddVoice();
  const [errors, setErrors] = useState<Partial<Record<Download, ErrorCode>>>({});

  async function get(item: Download, allowCellular = false) {
    setErrors(now => ({ ...now, [item]: undefined }));
    const ready = await (item === 'translation'
      ? languages.downloadTranslation(allowCellular)
      : languages.downloadSpeech(item));
    if (!ready) setErrors(now => ({ ...now, [item]: languages.getState().error }));
  }

  function row(item: Download, label: string, status: ResourceStatus) {
    const error = status === 'downloadable' ? errors[item] : undefined;
    let action: { label: string; run: () => void } | undefined;
    if (error) {
      action = {
        label: t(`error.${error}.action`),
        run: () => (error === 'needs_wifi' ? askMobileData(() => get(item, true)) : get(item)),
      };
    } else if (status === 'downloadable') {
      action = { label: t('readiness.download'), run: () => get(item) };
    } else if (status === 'manual' && item !== 'translation') {
      action = { label: t('readiness.howToAdd'), run: () => addSpeech(item) };
    }
    return <Row key={label} label={label} status={t(`readiness.${status}`)} problem={error && t(`error.${error}.message`)} action={action} />;
  }

  if (!checked) return <Txt color="textSecondary">{t('readiness.checking')}</Txt>;
  return (
    <Card style={styles.card}>
      {row('translation', t('readiness.translation'), readiness.translation)}
      {LANGS.map(lang => row(lang, t('readiness.speech', { language: t(`language.${lang}`) }), readiness.speech[lang]))}
      {LANGS.map(lang => (
        <Row
          key={`voice-${lang}`}
          label={t('readiness.voice', { language: t(`language.${lang}`) })}
          status={t(readiness.voice[lang] ? 'readiness.installed' : 'readiness.notOnPhone')}
          action={
            readiness.voice[lang] ? undefined : { label: t('error.voice_missing.action'), run: () => addVoice(lang) }
          }
        />
      ))}
    </Card>
  );
}

function Row({
  label,
  status,
  problem,
  action,
}: {
  label: string;
  status: string;
  problem?: string;
  action?: { label: string; run: () => void };
}) {
  return (
    <View style={styles.row}>
      <View style={styles.text} accessible accessibilityLabel={`${label}, ${status}`}>
        <Txt>{label}</Txt>
        <Txt size="small" color="textSecondary">
          {status}
        </Txt>
      </View>
      {action && (
        <Button
          label={action.label}
          accessibilityLabel={`${action.label}, ${label}`}
          onPress={() => {
            action.run();
          }}
        />
      )}
      {problem && (
        <Txt size="small" color="danger" accessibilityRole="alert" style={styles.problem}>
          {problem}
        </Txt>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { gap: 16 },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 10 },
  text: { flexGrow: 1, flexShrink: 1, flexBasis: 170 },
  problem: { width: '100%' },
});
