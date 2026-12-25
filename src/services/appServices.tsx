import React, { createContext, useContext, useEffect, useState, useSyncExternalStore, type ReactNode } from 'react';
import { AppState } from 'react-native';
import type { PlaybackApi, SpeechApi, TranslatorApi } from '../api/types';
import { usePhrases } from '../store/phrases';
import { useSettings } from '../store/settings';
import { createConversation } from './conversation';
import { createLanguages } from './languages';

export interface NativeServices {
  speech: SpeechApi;
  translator: TranslatorApi;
  playback: PlaybackApi;
}

function createAppServices(native: NativeServices) {
  const deps = {
    ...native,
    settings: useSettings.getState,
    recordRecent: usePhrases.getState().recordRecent,
  };
  return {
    ...deps,
    languages: createLanguages(deps),
    createConversation: () => createConversation(deps),
  };
}

export type AppServices = ReturnType<typeof createAppServices>;

const ServicesContext = createContext<AppServices | null>(null);

export function AppServicesProvider({ services, children }: { services: NativeServices; children: ReactNode }) {
  const [app] = useState(() => createAppServices(services));
  const { languages } = app;

  // Permissions, languages and voices can change in system settings while the app is away.
  useEffect(() => {
    languages.refresh();
    const appState = AppState.addEventListener('change', next => {
      if (next === 'active') languages.refresh();
    });
    const settings = useSettings.subscribe((now, before) => {
      if (now.spanishVoice !== before.spanishVoice) languages.refresh();
    });
    return () => {
      appState.remove();
      settings();
    };
  }, [languages]);

  return <ServicesContext.Provider value={app}>{children}</ServicesContext.Provider>;
}

export function useServices(): AppServices {
  const services = useContext(ServicesContext);
  if (!services) throw new Error('useServices needs an AppServicesProvider');
  return services;
}

export function useReadiness() {
  const { languages } = useServices();
  const { refresh, downloadTranslation, downloadSpeech } = languages;
  return {
    ...useSyncExternalStore(languages.subscribe, languages.getState),
    refresh,
    downloadTranslation,
    downloadSpeech,
  };
}
