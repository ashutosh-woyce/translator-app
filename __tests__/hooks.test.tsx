import { act, renderHook } from '@testing-library/react-native';
import React, { type ReactNode } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { useConversation } from '../src/hooks/useConversation';
import { AppServicesProvider } from '../src/services/appServices';
import { createFakeServices } from '../testing/render';

test('useConversation follows the app state and cleans up when it goes away', async () => {
  const handlers = new Set<(state: AppStateStatus) => void>();
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, handler) => {
    handlers.add(handler);
    return { remove: () => handlers.delete(handler) };
  });
  const services = createFakeServices();
  const { speech } = services;
  const wrapper = ({ children }: { children: ReactNode }) => (
    <AppServicesProvider services={services}>{children}</AppServicesProvider>
  );
  const { result, unmount } = await renderHook(() => useConversation(), { wrapper });

  await act(async () => result.current.start('en'));
  expect(result.current.phase).toBe('listening');
  await act(async () => speech.emit({ type: 'partial', sessionId: speech.sessionId, text: 'Hello' }));
  await act(async () => handlers.forEach(handler => handler('background')));
  expect(result.current.error).toBe('interrupted');
  await act(async () => handlers.forEach(handler => handler('active')));
  expect(result.current).toMatchObject({ phase: 'result', source: 'Hello' });

  await unmount();
  expect(speech.listenerCount()).toBe(0);
  expect(handlers.size).toBe(0);
  jest.restoreAllMocks();
});
