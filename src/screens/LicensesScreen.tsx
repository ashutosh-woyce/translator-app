import { useNavigation } from '@react-navigation/native';
import React, { useState } from 'react';
import { FlatList, Linking, View } from 'react-native';
import licenses from '../assets/licenses.json';
import { Header } from '../components/Header';
import { Screen } from '../components/Screen';
import { SettingRow } from '../components/SettingRow';
import { Txt } from '../components/Txt';
import { useT } from '../localization';
import { useTheme } from '../theme/ThemeProvider';

export function LicensesScreen() {
  const t = useT();
  const navigation = useNavigation();
  const { android, spacing } = useTheme();
  const [open, setOpen] = useState<string>();
  return (
    <Screen header={<Header title={t('settings.licenses')} onBack={navigation.goBack} />}>
      <FlatList
        data={licenses}
        extraData={open}
        initialNumToRender={licenses.length}
        keyExtractor={item => item.name}
        contentContainerStyle={{ gap: spacing.small, paddingBottom: spacing.screen }}
        ListHeaderComponent={
          android ? (
            <SettingRow
              label="Google ML Kit Translation"
              detail={t('settings.mlKitTerms')}
              onPress={() => {
                Linking.openURL('https://developers.google.com/ml-kit/terms').catch(() => {});
              }}
            />
          ) : undefined
        }
        renderItem={({ item }) => (
          <View>
            <SettingRow
              label={item.name}
              detail={`${item.version} · ${item.license}`}
              onPress={() => setOpen(open === item.name ? undefined : item.name)}
            />
            {open === item.name && (
              <Txt size="small" color="textSecondary" style={{ padding: spacing.gap }} accessibilityLanguage="en-US">
                {item.text}
              </Txt>
            )}
          </View>
        )}
      />
    </Screen>
  );
}
