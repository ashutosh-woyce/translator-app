import { useNavigation } from '@react-navigation/native';
import React from 'react';
import { Header } from '../components/Header';
import { Screen } from '../components/Screen';
import { useT } from '../localization';
import { ProofScreen } from './ProofScreen';

/** Temporary: shows the speech test tools until Task 11 builds this screen. */
export function SettingsScreen() {
  const t = useT();
  const navigation = useNavigation();
  return (
    <Screen header={<Header title={t('common.settings')} onBack={navigation.goBack} />}>
      <ProofScreen />
    </Screen>
  );
}
