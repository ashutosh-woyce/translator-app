import { act, renderHook } from '@testing-library/react-native';
import React, { type ReactNode } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { AppError } from '../../src/api/errors';
import type { SpeechLocale } from '../../src/api/types';
import { AppServicesProvider, useReadiness } from '../../src/services/appServices';
import { createLanguages } from '../../src/services/languages';
import { DEFAULT_SETTINGS } from '../../src/store/settings';
import { createFakeServices } from '../../testing/render';

function setup() {
  const services = createFakeServices();
  const languages = createLanguages({ ...services, settings: () => DEFAULT_SETTINGS });
  return { ...services, languages, readiness: () => languages.getState().readiness };
}

test('reports what is ready for each language', async () => {
  const { languages, speech, translator, playback, readiness } = setup();
  speech.permissionValue = 'undetermined';
  speech.statuses = { 'es-MX': 'unsupported', 'es-US': 'downloadable', 'es-ES': 'unsupported' };
  translator.statusValue = 'downloadable';
  playback.locales = ['en-US'];
  await languages.refresh();
  expect(readiness()).toEqual({
    permission: 'undetermined',
    translation: 'downloadable',
    speech: { en: 'installed', es: 'downloadable' },
    voice: { en: 'en-US', es: null },
    voices: ['en-US'],
  });
});

test('shows downloading, then installed', async () => {
  const { languages, translator, readiness } = setup();
  translator.statusValue = 'downloadable';
  await languages.refresh();
  let finish!: () => void;
  const { download: install } = translator;
  translator.download = async allowCellular => {
    await new Promise<void>(resolve => {
      finish = resolve;
    });
    await install(allowCellular);
  };
  const download = languages.downloadTranslation(false);
  expect(readiness().translation).toBe('downloading');
  await languages.refresh();
  expect(readiness().translation).toBe('downloading');
  finish();
  expect(await download).toBe(true);
  expect(readiness().translation).toBe('installed');
  expect(translator.calls).toEqual(['download:false']);
});

test('a failed download gives its reason and can be tried again', async () => {
  const { languages, translator, readiness } = setup();
  translator.statusValue = 'downloadable';
  translator.downloadError = new AppError('low_storage');
  expect(await languages.downloadTranslation(false)).toBe(false);
  expect(languages.getState().error).toBe('low_storage');
  expect(readiness().translation).toBe('downloadable');
  translator.downloadError = undefined;
  expect(await languages.downloadTranslation(true)).toBe(true);
  expect(languages.getState().error).toBeUndefined();
  expect(readiness().translation).toBe('installed');
});

test('two taps on download start one download', async () => {
  const { languages, translator } = setup();
  await Promise.all([languages.downloadTranslation(false), languages.downloadTranslation(false)]);
  expect(translator.calls).toEqual(['download:false']);
});

test('dismissing the system prompt is not an error', async () => {
  const { languages, speech } = setup();
  speech.statuses = { 'en-US': 'downloadable' };
  speech.downloadError = new AppError('cancelled');
  await languages.downloadSpeech('en');
  expect(languages.getState().error).toBeUndefined();
  expect(languages.getState().readiness.speech.en).toBe('downloadable');
});

test('downloads the Spanish the phone supports', async () => {
  const { languages, speech } = setup();
  const statuses: Array<[SpeechLocale, 'unsupported' | 'downloadable']> = [
    ['es-MX', 'unsupported'],
    ['es-US', 'downloadable'],
    ['es-ES', 'downloadable'],
  ];
  speech.statuses = Object.fromEntries(statuses);
  await languages.downloadSpeech('es');
  expect(speech.calls).toEqual(['download:es-US']);
  expect(languages.getState().readiness.speech.es).toBe('installed');
});

test('notices a permission changed in system settings when the app returns', async () => {
  const handlers: Array<(state: AppStateStatus) => void> = [];
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_type, handler) => {
    handlers.push(handler);
    return { remove: jest.fn() };
  });
  const services = createFakeServices();
  const wrapper = ({ children }: { children: ReactNode }) => (
    <AppServicesProvider services={services}>{children}</AppServicesProvider>
  );
  const { result } = await renderHook(() => useReadiness(), { wrapper });
  expect(result.current.readiness.permission).toBe('granted');
  services.speech.permissionValue = 'blocked';
  await act(async () => handlers.forEach(handler => handler('active')));
  expect(result.current.readiness.permission).toBe('blocked');
  jest.restoreAllMocks();
});
