import { useNavigation } from '@react-navigation/native';
import React, { type ReactNode } from 'react';
import { Alert, Linking, StyleSheet, View } from 'react-native';
import { Card } from '../components/Card';
import { Header } from '../components/Header';
import { LanguageStatus } from '../components/LanguageStatus';
import { Screen } from '../components/Screen';
import { SettingRow } from '../components/SettingRow';
import { Txt } from '../components/Txt';
import { APP_LANGUAGES } from '../constants/languages';
import { APP_VERSION } from '../constants/version';
import { useT } from '../localization';
import { useReadiness } from '../services/appServices';
import { SPANISH_VOICES } from '../services/voices';
import { usePhrases } from '../store/phrases';
import { useSettings } from '../store/settings';
import { useTheme } from '../theme/ThemeProvider';

const THEMES = ['system', 'light', 'dark'] as const;

/** Google's required wording, which must not be changed or translated. */
const GOOGLE_DISCLAIMER =
  'THIS SERVICE MAY CONTAIN TRANSLATIONS POWERED BY GOOGLE. GOOGLE DISCLAIMS ALL WARRANTIES RELATED TO THE TRANSLATIONS, EXPRESS OR IMPLIED, INCLUDING ANY WARRANTIES OF ACCURACY, RELIABILITY, AND ANY IMPLIED WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT.';

export function SettingsScreen() {
  const t = useT();
  const navigation = useNavigation();
  const { android } = useTheme();
  const settings = useSettings();
  const { checked, readiness } = useReadiness();
  const clearRecent = usePhrases(phrases => phrases.clearRecent);
  const { update } = settings;

  const voice = readiness.voice.es;
  const fromElsewhere = voice !== null && !SPANISH_VOICES.some(locale => locale === voice);

  function toggleHistory() {
    const keepHistory = !settings.keepHistory;
    update({ keepHistory });
    if (keepHistory || usePhrases.getState().recent.length === 0) return;
    Alert.alert(t('settings.deleteTitle'), t('settings.deleteMessage'), [
      { text: t('settings.keep'), style: 'cancel' },
      { text: t('common.delete'), style: 'destructive', onPress: clearRecent },
    ]);
  }

  return (
    <Screen scroll header={<Header title={t('common.settings')} onBack={navigation.goBack} />}>
      <Section title={t('settings.spanishVoice')}>
        {SPANISH_VOICES.map(locale => {
          const missing = checked && !readiness.voices.includes(locale);
          return (
            <SettingRow
              key={locale}
              label={t(`settings.voice.${locale}`)}
              detail={missing ? t('readiness.notOnPhone') : voice === locale ? t('settings.inUse') : undefined}
              selected={settings.spanishVoice === locale}
              onPress={() => update({ spanishVoice: locale })}
            />
          );
        })}
        {fromElsewhere && <Txt color="textSecondary">{t('settings.otherVoice', { locale: voice })}</Txt>}
      </Section>

      <Section title={t('settings.playback')}>
        <SettingRow label={t('settings.slow')} value={settings.slow} onPress={() => update({ slow: !settings.slow })} />
        <SettingRow
          label={t('settings.autoPlay')}
          value={settings.autoPlay}
          onPress={() => update({ autoPlay: !settings.autoPlay })}
        />
      </Section>

      <Section title={t('settings.history')}>
        <SettingRow label={t('settings.keepHistory')} value={settings.keepHistory} onPress={toggleHistory} />
      </Section>

      <Section title={t('settings.languages')}>
        <LanguageStatus />
      </Section>

      <Section title={t('settings.appLanguage')}>
        {APP_LANGUAGES.map(({ lang, name }) => (
          <SettingRow
            key={lang}
            label={name}
            selected={settings.appLanguage === lang}
            onPress={() => update({ appLanguage: lang })}
          />
        ))}
      </Section>

      <Section title={t('settings.theme')}>
        {THEMES.map(theme => (
          <SettingRow
            key={theme}
            label={t(`settings.themes.${theme}`)}
            selected={settings.theme === theme}
            onPress={() => update({ theme })}
          />
        ))}
      </Section>

      <Section title={t('settings.about')}>
        <Card style={styles.about}>
          <Txt>{t('settings.version', { version: APP_VERSION })}</Txt>
          <Txt color="textSecondary">{t('settings.privacy')}</Txt>
          {android && <Txt color="textSecondary">{t('settings.privacyAndroid')}</Txt>}
          {android && (
            <Txt size="small" color="textSecondary" accessibilityLanguage="en-US">
              {GOOGLE_DISCLAIMER}
            </Txt>
          )}
        </Card>
        <SettingRow label={t('settings.licenses')} onPress={() => navigation.navigate('Licenses')} />
        {android && (
          <SettingRow
            label="Google Translate"
            onPress={() => {
              Linking.openURL('https://translate.google.com').catch(() => {});
            }}
          />
        )}
      </Section>
    </Screen>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Txt size="label" color="textSecondary" accessibilityRole="header">
        {title}
      </Txt>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 8, marginBottom: 12 },
  about: { gap: 10 },
});
