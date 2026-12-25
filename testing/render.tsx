import { NavigationContext, NavigationRouteContext } from '@react-navigation/native';
import { render } from '@testing-library/react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import React, { type ComponentType, type ReactElement } from 'react';
import { createFakePlayback, createFakeSpeech, createFakeTranslator } from '../src/api/fakes';
import { AppServicesProvider } from '../src/services/appServices';
import { ThemeProvider } from '../src/theme/ThemeProvider';

export function createFakeServices() {
  return { speech: createFakeSpeech(), translator: createFakeTranslator(), playback: createFakePlayback() };
}

/** Renders with the providers every screen needs, over fake native modules. */
export async function renderApp(ui: ReactElement, services = createFakeServices()) {
  const wrap = (child: ReactElement) => (
    <GestureHandlerRootView>
      <ThemeProvider preference="light">
        <AppServicesProvider services={services}>{child}</AppServicesProvider>
      </ThemeProvider>
    </GestureHandlerRootView>
  );
  const view = await render(wrap(ui));
  return { ...view, services, update: (next: ReactElement) => view.rerender(wrap(next)) };
}

/** Renders one screen with a stand-in navigator. */
export async function renderScreen(
  Component: ComponentType,
  { params, services }: { params?: object; services?: ReturnType<typeof createFakeServices> } = {},
) {
  const handlers: Record<string, Array<() => void>> = {};
  let focused = true;
  const navigation = {
    /** Fires 'focus' or 'blur', as switching tabs does. */
    emit: (event: 'focus' | 'blur') => {
      focused = event === 'focus';
      handlers[event]?.forEach(handler => handler());
    },
    navigate: jest.fn(),
    goBack: jest.fn(),
    setParams: jest.fn(),
    isFocused: () => focused,
    addListener: (event: string, handler: () => void) => {
      (handlers[event] ??= []).push(handler);
      return () => {
        handlers[event] = handlers[event].filter(other => other !== handler);
      };
    },
  };
  const view = await renderApp(
    <NavigationContext.Provider value={navigation as never}>
      <NavigationRouteContext.Provider value={{ key: 'test', name: 'test', params } as never}>
        <Component />
      </NavigationRouteContext.Provider>
    </NavigationContext.Provider>,
    services,
  );
  return { ...view, navigation };
}
