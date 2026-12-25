import { useNavigation } from '@react-navigation/native';
import React from 'react';
import { EmptyState } from '../components/EmptyState';
import { Header } from '../components/Header';
import { Screen } from '../components/Screen';
import { useT } from '../localization';

/** Temporary: Task 11 builds this screen. */
export function SettingsScreen() {
  const t = useT();
  const navigation = useNavigation();
  return (
    <Screen header={<Header title={t('common.settings')} onBack={navigation.goBack} />}>
      <EmptyState icon="settings" message="Not built yet (task 11)" />
    </Screen>
  );
}
