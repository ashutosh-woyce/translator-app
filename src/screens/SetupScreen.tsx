import React, { useEffect, useState } from 'react';
import { BackHandler, StyleSheet, View } from 'react-native';
import { Button } from '../components/Button';
import { Header } from '../components/Header';
import { LanguageStatus } from '../components/LanguageStatus';
import { Screen } from '../components/Screen';
import { SettingRow } from '../components/SettingRow';
import { Txt } from '../components/Txt';
import { APP_LANGUAGES } from '../constants/languages';
import { useT } from '../localization';
import { useReadiness, useServices } from '../services/appServices';
import { useSettings } from '../store/settings';

const STEPS = ['language', 'microphone', 'languages'] as const;

/** First run only. Every step can be skipped, and anything skipped is offered again when it is needed. */
export function SetupScreen() {
  const t = useT();
  const { speech } = useServices();
  const { readiness, refresh } = useReadiness();
  const appLanguage = useSettings(settings => settings.appLanguage);
  const update = useSettings(settings => settings.update);
  const [index, setIndex] = useState(0);
  const step = STEPS[index];
  const next = () => setIndex(now => Math.min(now + 1, STEPS.length - 1));
  const back = () => setIndex(now => Math.max(now - 1, 0));

  useEffect(() => {
    if (index === 0) return;
    const press = BackHandler.addEventListener('hardwareBackPress', () => {
      setIndex(index - 1);
      return true;
    });
    return () => press.remove();
  }, [index]);

  async function allowMicrophone() {
    await speech.requestPermission().catch(() => {});
    refresh();
    next();
  }

  const allowed = readiness.permission === 'granted';
  const ready =
    readiness.translation === 'installed' &&
    readiness.speech.en === 'installed' &&
    readiness.speech.es === 'installed';

  return (
    <Screen scroll header={<Header title={t(`setup.${step}.title`)} onBack={index > 0 ? back : undefined} />}>
      <Txt size="label" color="textSecondary">
        {t('setup.step', { step: index + 1, total: STEPS.length })}
      </Txt>
      <Txt>{t(step === 'microphone' && allowed ? 'setup.microphone.allowed' : `setup.${step}.message`)}</Txt>

      {step === 'language' && (
        <View style={styles.group}>
          {APP_LANGUAGES.map(({ lang, name }) => (
            <SettingRow
              key={lang}
              label={name}
              selected={appLanguage === lang}
              onPress={() => update({ appLanguage: lang, from: lang })}
            />
          ))}
        </View>
      )}
      {step === 'languages' && <LanguageStatus />}

      <View style={styles.group}>
        {step === 'microphone' && !allowed ? (
          <>
            <Button kind="wide" label={t('setup.microphone.allow')} onPress={allowMicrophone} />
            <Button label={t('setup.microphone.notNow')} onPress={next} />
          </>
        ) : step === 'languages' ? (
          <Button
            kind="wide"
            label={t(ready ? 'setup.languages.start' : 'setup.languages.without')}
            onPress={() => update({ setupDone: true })}
          />
        ) : (
          <Button kind="wide" label={t('common.continue')} onPress={next} />
        )}
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({ group: { gap: 10 } });
