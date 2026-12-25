import { DarkTheme, DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import React, { useMemo } from 'react';
import { LicensesScreen } from '../screens/LicensesScreen';
import { LoginScreen } from '../screens/LoginScreen';
import { SettingsScreen } from '../screens/SettingsScreen';
import { SetupScreen } from '../screens/SetupScreen';
import { useSession } from '../store/session';
import { useSettings } from '../store/settings';
import { useTheme } from '../theme/ThemeProvider';
import { Tabs } from './Tabs';
import type { RootParams } from './types';

const Stack = createNativeStackNavigator<RootParams>();

export function RootNavigator() {
  const { isDark, colors } = useTheme();
  const setupDone = useSettings(settings => settings.setupDone);
  const status = useSession(session => session.status);
  const theme = useMemo(() => {
    const base = isDark ? DarkTheme : DefaultTheme;
    return { ...base, colors: { ...base.colors, background: colors.background, text: colors.text } };
  }, [isDark, colors]);
  if (status === 'loading') return null; // only for the moment it takes to read the stored session
  return (
    <NavigationContainer theme={theme}>
      <Stack.Navigator screenOptions={{ headerShown: false, statusBarStyle: isDark ? 'light' : 'dark' }}>
        {status === 'signedOut' ? (
          <Stack.Screen name="Login" component={LoginScreen} options={{ statusBarStyle: 'light' }} />
        ) : setupDone ? (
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
