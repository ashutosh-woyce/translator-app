import { DarkTheme, DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import React, { useMemo } from 'react';
import { LicensesScreen } from '../screens/LicensesScreen';
import { SettingsScreen } from '../screens/SettingsScreen';
import { SetupScreen } from '../screens/SetupScreen';
import { useSettings } from '../store/settings';
import { useTheme } from '../theme/ThemeProvider';
import { Tabs } from './Tabs';
import type { RootParams } from './types';

const Stack = createNativeStackNavigator<RootParams>();

export function RootNavigator() {
  const { isDark, colors } = useTheme();
  const setupDone = useSettings(settings => settings.setupDone);
  const theme = useMemo(() => {
    const base = isDark ? DarkTheme : DefaultTheme;
    return { ...base, colors: { ...base.colors, background: colors.background, text: colors.text } };
  }, [isDark, colors]);
  return (
    <NavigationContainer theme={theme}>
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {setupDone ? (
          <>
            <Stack.Screen name="Tabs" component={Tabs} />
            <Stack.Screen name="Settings" component={SettingsScreen} />
            <Stack.Screen name="Licenses" component={LicensesScreen} />
          </>
        ) : (
          <Stack.Screen name="Setup" component={SetupScreen} />
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}
