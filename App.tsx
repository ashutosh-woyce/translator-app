import React, { useEffect, useState } from 'react';
import { StatusBar, StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { setAppLanguage } from './src/localization';
import { RootNavigator } from './src/navigation/RootNavigator';
import { AppServicesProvider } from './src/services/appServices';
import { createNativeServices } from './src/services/nativeServices';
import { useSession } from './src/store/session';
import { useSettings } from './src/store/settings';
import { ThemeProvider, useTheme } from './src/theme/ThemeProvider';

setAppLanguage(useSettings.getState().appLanguage);
useSettings.subscribe((now, before) => {
  if (now.appLanguage !== before.appLanguage) setAppLanguage(now.appLanguage);
});

function ThemedStatusBar() {
  return <StatusBar barStyle={useTheme().isDark ? 'light-content' : 'dark-content'} />;
}

export default function App() {
  const preference = useSettings(settings => settings.theme);
  const [services] = useState(createNativeServices);
  const restore = useSession(session => session.restore);
  useEffect(() => {
    restore();
  }, [restore]);
  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <ThemeProvider preference={preference}>
          <AppServicesProvider services={services}>
            <ThemedStatusBar />
            <RootNavigator />
          </AppServicesProvider>
        </ThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({ root: { flex: 1 } });
