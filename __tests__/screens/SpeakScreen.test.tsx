import { act, fireEvent, screen } from '@testing-library/react-native';
import React, { Profiler } from 'react';
import { Alert, Linking, Platform } from 'react-native';
import { AppError } from '../../src/api/errors';
import { SAMPLES } from '../../src/constants/samples';
import { SpeakScreen } from '../../src/screens/SpeakScreen';
import { usePhrases } from '../../src/store/phrases';
import { DEFAULT_SETTINGS, useSettings } from '../../src/store/settings';
import { createFakeServices, renderScreen } from '../../testing/render';

beforeEach(() => {
  useSettings.setState({ ...DEFAULT_SETTINGS, from: 'en' });
  usePhrases.setState({ saved: [], recent: [] });
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

type Services = ReturnType<typeof createFakeServices>;

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const press = (name: string | RegExp) => fireEvent.press(button(name));
const START = /^Start speaking/;
const STOP = 'Stop and translate';

const hear = ({ speech }: Services, type: 'partial' | 'final', text: string) =>
  act(async () => {
    speech.emit({ type, sessionId: speech.sessionId, text });
    await new Promise<void>(resolve => setTimeout(() => resolve(), 0));
  });

async function speakAndTranslate(services: Services, text = 'Hello') {
  await press(START);
  await hear(services, 'final', text);
}

test('first use explains what to do and shows no made-up translation', async () => {
  await renderScreen(SpeakScreen);
  expect(screen.getByText(/translation appears here/)).toBeTruthy();
  expect(screen.getByText('Tap and speak English')).toBeTruthy();
  expect(screen.queryByText(SAMPLES.en[0])).toBeNull();
  expect(screen.queryByRole('button', { name: 'Play' })).toBeNull();
});

test('listening shows the words and the live translation', async () => {
  const { services } = await renderScreen(SpeakScreen);
  await press(START);
  expect(screen.getByText('Listening · English')).toBeTruthy();
  expect(screen.getByText('Tap when you finish')).toBeTruthy();
  await hear(services, 'partial', 'Where is');
  expect(screen.getByText('Where is')).toBeTruthy();
  expect(screen.getByText('Spanish · live')).toBeTruthy();
  expect(screen.getByText('[en-es] Where is')).toBeTruthy();
});

test('stop translates, records and plays', async () => {
  const { services } = await renderScreen(SpeakScreen);
  await press(START);
  await press(STOP);
  expect(services.speech.calls).toContain('stop');
  await hear(services, 'final', 'Hello');
  expect(screen.getByText('You said · English')).toBeTruthy();
  expect(screen.getByText('[en-es] Hello')).toBeTruthy();
  expect(usePhrases.getState().recent).toMatchObject([{ en: 'Hello', es: '[en-es] Hello' }]);
  expect(services.playback.calls).toEqual(['speak:es-MX:1:[en-es] Hello']);
  expect(button('Stop playing')).toBeTruthy();
});

test('saves a Spanish phrase in the right order', async () => {
  useSettings.setState({ from: 'es' });
  const { services } = await renderScreen(SpeakScreen);
  await speakAndTranslate(services, 'Hola');
  await press('Save');
  expect(usePhrases.getState().saved).toMatchObject([{ en: '[es-en] Hola', es: 'Hola' }]);
  expect(button('Saved')).toBeSelected();
});

test('swapping while listening cancels the recording', async () => {
  const { services } = await renderScreen(SpeakScreen);
  await press(START);
  await hear(services, 'partial', 'Hello');
  await press('Swap languages');
  expect(services.speech.calls).toContain('cancel');
  expect(useSettings.getState().from).toBe('es');
  expect(screen.getByText('Tap and speak Spanish')).toBeTruthy();
  expect(screen.queryByText('Hello')).toBeNull();
  expect(usePhrases.getState().recent).toEqual([]);
});

test('a direction changed on another tab clears the old result', async () => {
  const { services } = await renderScreen(SpeakScreen);
  await speakAndTranslate(services);
  await act(async () => useSettings.getState().update({ from: 'es' }));
  expect(screen.queryByText('[en-es] Hello')).toBeNull();
});

test('keeps the screen awake only while listening', async () => {
  const { services } = await renderScreen(SpeakScreen);
  const awake = () => services.speech.calls.filter(call => call.startsWith('keepAwake'));
  expect(awake()).toEqual([]);
  await press(START);
  expect(awake()).toEqual(['keepAwake:true']);
  await hear(services, 'final', 'Hello');
  expect(awake()).toEqual(['keepAwake:true', 'keepAwake:false']);
});

test('leaving the tab stops listening', async () => {
  const { services, navigation } = await renderScreen(SpeakScreen);
  await press(START);
  await act(async () => navigation.emit('blur'));
  expect(services.speech.calls).toContain('cancel');
  expect(button(START)).toBeTruthy();
});

describe('problems', () => {
  test('permission is asked for the first time the microphone is used', async () => {
    const services = createFakeServices();
    services.speech.permissionValue = 'undetermined';
    await renderScreen(SpeakScreen, { services });
    expect(services.speech.calls).not.toContain('requestPermission');
    await press(START);
    const calls = services.speech.calls.filter(call => !call.startsWith('keepAwake'));
    expect(calls.slice(0, 2)).toEqual(['requestPermission', 'start:en-US']);
  });

  test('a blocked microphone offers settings or typing', async () => {
    const openSettings = jest.spyOn(Linking, 'openSettings').mockResolvedValue();
    const services = createFakeServices();
    services.speech.permissionValue = 'blocked';
    services.speech.requestResult = 'blocked';
    const { navigation } = await renderScreen(SpeakScreen, { services });
    await press(START);
    await press('Open settings');
    expect(openSettings).toHaveBeenCalledTimes(1);
    await press('Use typing instead');
    expect(navigation.navigate).toHaveBeenCalledWith('Type');
  });

  test('a language that must be added by hand shows the steps', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    const services = createFakeServices();
    services.speech.statuses = { 'en-US': 'manual' };
    services.speech.startError = new AppError('speech_language_missing');
    await renderScreen(SpeakScreen, { services });
    await press(START);
    await press('Get the language');
    expect(alert.mock.calls[0][1]).toMatch(/Dictation/);
    expect(services.speech.calls).not.toContain('download:en-US');
  });

  test('a downloadable language is downloaded, and the microphone is ready again', async () => {
    const services = createFakeServices();
    services.speech.statuses = { 'en-US': 'downloadable' };
    services.speech.startError = new AppError('speech_language_missing');
    await renderScreen(SpeakScreen, { services });
    await press(START);
    services.speech.startError = undefined;
    await press('Get the language');
    expect(services.speech.calls).toContain('download:en-US');
    expect(screen.queryByText(/doesn’t have offline speech/)).toBeNull();
    expect(services.speech.calls.filter(call => call.startsWith('start'))).toHaveLength(1);
  });

  test('a download that finishes late leaves a new recording alone', async () => {
    const services = createFakeServices();
    let finishDownload = () => {};
    services.speech.statuses = { 'en-US': 'downloadable' };
    services.speech.startError = new AppError('speech_language_missing');
    services.speech.download = () => new Promise<void>(resolve => (finishDownload = resolve));
    await renderScreen(SpeakScreen, { services });
    await press(START);
    services.speech.startError = undefined;
    await press('Get the language');
    await press('Swap languages');
    await press(START);
    await act(async () => finishDownload());
    expect(services.speech.calls).not.toContain('cancel');
    expect(screen.getByText('Listening · Spanish')).toBeTruthy();
    expect(screen.queryByText('Downloading languages…')).toBeNull();
  });

  test('a phone that cannot recognize speech points to Type', async () => {
    const services = createFakeServices();
    services.speech.statuses = { 'en-US': 'unsupported' };
    services.speech.startError = new AppError('speech_language_missing');
    const { navigation } = await renderScreen(SpeakScreen, { services });
    await press(START);
    expect(screen.getByText(/You can type instead/)).toBeTruthy();
    await press('Type instead');
    expect(navigation.navigate).toHaveBeenCalledWith('Type');
  });

  test('missing translation languages are downloaded, then the kept words are translated', async () => {
    const services = createFakeServices();
    const { translator } = services;
    translator.statusValue = 'downloadable';
    translator.downloadError = new AppError('offline');
    translator.respond = async text => {
      if (translator.statusValue !== 'installed') throw new AppError('translation_language_missing');
      return `ok ${text}`;
    };
    await renderScreen(SpeakScreen, { services });
    await speakAndTranslate(services);
    expect(screen.getByText('Hello')).toBeTruthy();
    await press('Download');
    expect(screen.getByText(/You’re offline/)).toBeTruthy();
    translator.downloadError = undefined;
    await press('Try again');
    expect(screen.getByText('ok Hello')).toBeTruthy();
    expect(services.speech.calls.filter(call => call.startsWith('start'))).toHaveLength(1);
  });

  test('a new recording clears an old download problem', async () => {
    const services = createFakeServices();
    services.translator.downloadError = new AppError('offline');
    services.translator.respond = async () => {
      throw new AppError('translation_language_missing');
    };
    await renderScreen(SpeakScreen, { services });
    await speakAndTranslate(services);
    await press('Download');
    await press(START);
    expect(screen.queryByText(/You’re offline/)).toBeNull();
  });

  test('silence says so and can be tried again', async () => {
    const { services } = await renderScreen(SpeakScreen);
    await press(START);
    await press(STOP);
    await hear(services, 'final', '');
    expect(screen.getByText(/didn’t hear anything/)).toBeTruthy();
    await press('Try again');
    expect(screen.getByText('Listening · English')).toBeTruthy();
  });
});

test('Android names Google beside live and final translations', async () => {
  jest.replaceProperty(Platform, 'OS', 'android');
  const { services } = await renderScreen(SpeakScreen);
  await press(START);
  await hear(services, 'partial', 'Hello');
  expect(screen.getByLabelText('Powered by Google Translate')).toBeTruthy();
  await hear(services, 'final', 'Hello');
  expect(screen.getByLabelText('Powered by Google Translate')).toBeTruthy();
});

test('microphone levels never redraw the screen, but words do', async () => {
  const drawn = jest.fn();
  const Profiled = () => (
    <Profiler id="speak" onRender={drawn}>
      <SpeakScreen />
    </Profiler>
  );
  const services = createFakeServices();
  await renderScreen(Profiled, { services });
  await press(START);
  drawn.mockClear();
  const { speech } = services;
  await act(async () => {
    for (let step = 0; step < 50; step++) {
      speech.emit({ type: 'level', sessionId: speech.sessionId, level: step / 50 });
    }
  });
  expect(drawn).not.toHaveBeenCalled();
  await hear(services, 'partial', 'Hello');
  expect(drawn).toHaveBeenCalled();
});
