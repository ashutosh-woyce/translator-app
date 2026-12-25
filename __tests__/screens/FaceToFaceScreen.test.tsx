import { act, fireEvent, screen, within } from '@testing-library/react-native';
import { Platform, StyleSheet } from 'react-native';
import { AppError } from '../../src/api/errors';
import type { Lang } from '../../src/api/types';
import { setAppLanguage } from '../../src/localization';
import { FaceToFaceScreen } from '../../src/screens/FaceToFaceScreen';
import { usePhrases } from '../../src/store/phrases';
import { DEFAULT_SETTINGS, useSettings } from '../../src/store/settings';
import { createFakeServices, renderScreen } from '../../testing/render';

beforeEach(() => {
  useSettings.setState({ ...DEFAULT_SETTINGS, from: 'en' });
  usePhrases.setState({ saved: [], recent: [] });
});
afterEach(async () => {
  jest.restoreAllMocks();
  await act(async () => {
    await setAppLanguage('en');
  });
});

type Services = ReturnType<typeof createFakeServices>;

const half = (lang: Lang) => within(screen.getByTestId(`half-${lang}`));
const press = (lang: Lang, name: string | RegExp) => fireEvent.press(half(lang).getByRole('button', { name }));
const TALK = { en: /^Start speaking/, es: /^Empezar a hablar/ };
const STOP = { en: 'Stop and translate', es: 'Detener y traducir' };

const hear = ({ speech }: Services, type: 'partial' | 'final', text: string) =>
  act(async () => {
    speech.emit({ type, sessionId: speech.sessionId, text });
    await new Promise<void>(resolve => setTimeout(() => resolve(), 0));
  });

test.each(['en', 'es'] as const)('each half keeps its own language when the app is in %s', async appLang => {
  await setAppLanguage(appLang);
  await renderScreen(FaceToFaceScreen);
  expect(half('es').getByText('Toque y hable en español')).toBeTruthy();
  expect(half('en').getByText('Tap and speak English')).toBeTruthy();
  expect(half('es').getByRole('button', { name: TALK.es })).toBeTruthy();
  expect(half('en').getByRole('button', { name: TALK.en })).toBeTruthy();
});

test('the Spanish half is on top and turned to face the other person', async () => {
  await renderScreen(FaceToFaceScreen);
  const halves = screen.getAllByTestId(/^half-/);
  expect(halves.map(view => view.props.testID)).toEqual(['half-es', 'half-en']);
  expect(StyleSheet.flatten(halves[0].props.style).transform).toEqual([{ rotate: '180deg' }]);
  expect(StyleSheet.flatten(halves[1].props.style).transform).toBeUndefined();
});

test('a Spanish turn shows the words above and the translation below', async () => {
  const { services } = await renderScreen(FaceToFaceScreen);
  await press('es', TALK.es);
  expect(services.speech.calls).toContain('start:es-MX');
  expect(half('es').getByText('Escuchando · español')).toBeTruthy();
  await hear(services, 'partial', 'Hola');
  expect(half('es').getByText('Hola')).toBeTruthy();
  expect(half('en').getByText('[es-en] Hola')).toBeTruthy();
  await press('es', STOP.es);
  expect(services.speech.calls).toContain('stop');
  await hear(services, 'final', 'Hola amigo');
  expect(half('es').getByText('Hola amigo')).toBeTruthy();
  expect(half('en').getByText('[es-en] Hola amigo')).toBeTruthy();
  expect(usePhrases.getState().recent).toMatchObject([{ en: '[es-en] Hola amigo', es: 'Hola amigo' }]);
  expect(services.playback.calls).toEqual(['speak:en-US:1:[es-en] Hola amigo']);
});

test('an English turn is the other way around', async () => {
  const { services } = await renderScreen(FaceToFaceScreen);
  await press('en', TALK.en);
  await hear(services, 'final', 'Hello');
  expect(half('en').getByText('Hello')).toBeTruthy();
  expect(half('es').getByText('[en-es] Hello')).toBeTruthy();
  expect(usePhrases.getState().recent).toMatchObject([{ en: 'Hello', es: '[en-es] Hello' }]);
});

test('the other person can take over, and the first recording is dropped', async () => {
  const { services } = await renderScreen(FaceToFaceScreen);
  await press('en', TALK.en);
  await hear(services, 'partial', 'Hello');
  await press('es', TALK.es);
  const calls = services.speech.calls.filter(call => !call.startsWith('keepAwake'));
  expect(calls).toEqual(['start:en-US', 'cancel', 'start:es-MX']);
  expect(screen.queryByText('Hello')).toBeNull();
  expect(half('es').getByText('Escuchando · español')).toBeTruthy();
  expect(half('en').getByRole('button', { name: TALK.en })).toBeTruthy();
  expect(usePhrases.getState().recent).toEqual([]);
});

test('talking does not change the direction used by the other tabs', async () => {
  await renderScreen(FaceToFaceScreen);
  await press('es', TALK.es);
  expect(useSettings.getState().from).toBe('en');
});

test('long text scrolls inside its half, with the talk button outside the scroll area', async () => {
  const { services } = await renderScreen(FaceToFaceScreen);
  await press('en', TALK.en);
  await hear(services, 'final', 'word '.repeat(200).trim());
  for (const lang of ['en', 'es'] as const) {
    const scroll = within(screen.getByTestId(`words-${lang}`));
    expect(scroll.getByText(/word word/)).toBeTruthy();
    expect(scroll.queryByRole('button', { name: TALK[lang] })).toBeNull();
  }
});

test('at the largest text sizes the words keep the room: only they grow without a limit', async () => {
  const { services } = await renderScreen(FaceToFaceScreen);
  await press('en', TALK.en);
  await hear(services, 'final', 'Hello');
  const limit = (text: string) => screen.getByText(text).props.maxFontSizeMultiplier;
  expect(limit('VozPuente')).toBeLessThanOrEqual(1.4);
  expect(limit('español')).toBeLessThanOrEqual(1.3);
  expect(limit('English')).toBeLessThanOrEqual(1.3);
  expect(limit('Sonando…')).toBeLessThanOrEqual(1.3);
  expect(limit('Hello')).toBeUndefined();
});

test('plays the translation again from its own half', async () => {
  useSettings.setState({ autoPlay: false });
  const { services } = await renderScreen(FaceToFaceScreen);
  await press('en', TALK.en);
  await hear(services, 'final', 'Hello');
  expect(services.playback.calls).toEqual([]);
  expect(half('en').queryByRole('button', { name: 'Play' })).toBeNull();
  await press('es', 'Escuchar');
  expect(services.playback.calls).toEqual(['speak:es-MX:1:[en-es] Hello']);
});

test('keeps the screen awake while it is showing', async () => {
  const { services, navigation } = await renderScreen(FaceToFaceScreen);
  const awake = () => services.speech.calls.filter(call => call.startsWith('keepAwake'));
  expect(awake()).toEqual(['keepAwake:true']);
  await press('en', TALK.en);
  await hear(services, 'final', 'Hello');
  expect(awake()).toEqual(['keepAwake:true']);
  await act(async () => navigation.emit('blur'));
  expect(awake()).toEqual(['keepAwake:true', 'keepAwake:false']);
  await act(async () => navigation.emit('focus'));
  expect(awake().at(-1)).toBe('keepAwake:true');
});

test('leaving the tab stops listening', async () => {
  const { services, navigation } = await renderScreen(FaceToFaceScreen);
  await press('en', TALK.en);
  await act(async () => navigation.emit('blur'));
  expect(services.speech.calls).toContain('cancel');
});

describe('problems', () => {
  test('appear in the speaker’s half and language', async () => {
    const { services } = await renderScreen(FaceToFaceScreen);
    await press('es', TALK.es);
    await press('es', STOP.es);
    await hear(services, 'final', '');
    expect(half('es').getByRole('alert')).toHaveTextContent(/^No /);
    expect(half('en').queryByRole('alert')).toBeNull();
    await press('es', 'Reintentar');
    expect(half('es').getByText('Escuchando · español')).toBeTruthy();
  });

  test('a missing voice is explained where Play was pressed', async () => {
    const services = createFakeServices();
    services.playback.locales = ['en-US'];
    await renderScreen(FaceToFaceScreen, { services });
    await press('en', TALK.en);
    await hear(services, 'final', 'Hello');
    expect(screen.queryByRole('alert')).toBeNull();
    await press('es', 'Escuchar');
    expect(half('es').getByRole('alert')).toBeTruthy();
    expect(half('en').queryByRole('alert')).toBeNull();
    expect(half('es').getByText('[en-es] Hello')).toBeTruthy();
  });

  test('a blocked microphone still offers typing', async () => {
    const services = createFakeServices();
    services.speech.permissionValue = 'blocked';
    services.speech.requestResult = 'blocked';
    const { navigation } = await renderScreen(FaceToFaceScreen, { services });
    await press('en', TALK.en);
    await press('en', 'Use typing instead');
    expect(navigation.navigate).toHaveBeenCalledWith('Type');
  });

  test('a download that finishes late leaves the other person’s turn alone', async () => {
    const services = createFakeServices();
    let finishDownload = () => {};
    services.speech.statuses = { 'en-US': 'downloadable' };
    services.speech.startError = new AppError('speech_language_missing');
    services.speech.download = () => new Promise<void>(resolve => (finishDownload = resolve));
    await renderScreen(FaceToFaceScreen, { services });
    await press('en', TALK.en);
    services.speech.startError = undefined;
    await press('en', 'Get the language');
    await press('es', TALK.es);
    await act(async () => finishDownload());
    expect(half('es').getByText('Escuchando · español')).toBeTruthy();
  });
});

test('Android names Google beside the translation only', async () => {
  jest.replaceProperty(Platform, 'OS', 'android');
  const { services } = await renderScreen(FaceToFaceScreen);
  await press('en', TALK.en);
  await hear(services, 'final', 'Hello');
  expect(half('es').getByLabelText(/Google/)).toBeTruthy();
  expect(half('en').queryByLabelText(/Google/)).toBeNull();
});

test('long sentences are a size smaller, so that more of them fits', async () => {
  const { services } = await renderScreen(FaceToFaceScreen);
  await press('en', TALK.en);
  await hear(services, 'partial', 'Hello');
  const short = half('en').getByText('Hello');
  const long = 'My daughter has had a fever since last night and she is allergic to penicillin.'.repeat(2);
  const size = StyleSheet.flatten(short.props.style).fontSize;
  await hear(services, 'partial', long);
  expect(StyleSheet.flatten(half('en').getByText(long).props.style).fontSize).toBeLessThan(size);
});
