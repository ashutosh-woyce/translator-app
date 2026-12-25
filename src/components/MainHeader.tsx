import { useNavigation } from '@react-navigation/native';
import React from 'react';
import { Header } from './Header';

/** The header of every tab, with the way to Settings. */
export function MainHeader({ title = 'VozPuente' }: { title?: string }) {
  const navigation = useNavigation();
  return <Header title={title} onSettings={() => navigation.navigate('Settings')} />;
}
