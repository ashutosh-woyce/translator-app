import { act, fireEvent, screen } from '@testing-library/react-native';
import { Alert, Platform } from 'react-native';
import { AppError } from '../../src/api/errors';
import { SAMPLES } from '../../src/constants/samples';
import { usePhrases } from '../../src/store/phrases';
import { DEFAULT_SETTINGS, useSettings } from '../../src/store/settings';
import { TypeScreen } from '../../src/screens/TypeScreen';
import { createFakeServices, renderScreen } from '../../testing/render';

beforeEach(() => {
  useSettings.setState({ ...DEFAULT_SETTINGS, from: 'en' });
  usePhrases.setState({ saved: [], recent: [] });
});
afterEach(() => jest.restoreAllMocks());

const box = () => screen.getByLabelText(/^Type in/);
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const type = (text: string) => fireEvent.changeText(box(), text);
const press = (name: string | RegExp) => fireEvent.press(button(name));

function deferred() {
  let resolve!: (value: string) => void;
  const promise = new Promise<string>(done => {
    resolve = done;
  });
  return { promise, resolve };
}

test('counts characters and stops at 500', async () => {
  await renderScreen(TypeScreen);
  await type('Hello');
  expect(screen.getByText('5 of 500 characters')).toBeTruthy();
  await type('x'.repeat(600));
  expect(box().props.value).toHaveLength(500);
  expect(screen.getByText('500 of 500 characters')).toBeTruthy();
});

test.each(['', '   '])('Translate is off for %j', async text => {
  const { services } = await renderScreen(TypeScreen);
  await type(text);
  expect(button('Translate')).toBeDisabled();
  await press('Translate');
  expect(services.translator.calls).toEqual([]);
});

test('a sample fills the box without translating', async () => {
  const { services } = await renderScreen(TypeScreen);
  await press(SAMPLES.en[2]);
  expect(box().props.value).toBe(SAMPLES.en[2]);
  expect(services.translator.calls).toEqual([]);
});

test('translating shows the result, records it in Recent and plays it', async () => {
  const { services } = await renderScreen(TypeScreen);
  await type(' Hello ');
  await press('Translate');
  expect(screen.getByText('[en-es] Hello')).toBeTruthy();
  expect(usePhrases.getState().recent).toMatchObject([{ en: 'Hello', es: '[en-es] Hello' }]);
  expect(services.playback.calls).toEqual(['speak:es-MX:1:[en-es] Hello']);
  await press('Stop playing');
  expect(services.playback.calls.at(-1)).toBe('stop');
  expect(button('Play')).toBeTruthy();
});

test('stays quiet when automatic playback is off', async () => {
  useSettings.setState({ autoPlay: false });
  const { services } = await renderScreen(TypeScreen);
  await type('Hello');
  await press('Translate');
  expect(services.playback.calls).toEqual([]);
});

test('saves and unsaves the result', async () => {
  await renderScreen(TypeScreen);
  await type('Hello');
  await press('Translate');
  await press('Save');
  expect(usePhrases.getState().saved).toMatchObject([{ en: 'Hello', es: '[en-es] Hello' }]);
  await press('Saved');
  expect(usePhrases.getState().saved).toEqual([]);
});

test('editing clears the result', async () => {
  await renderScreen(TypeScreen);
  await type('Hello');
  await press('Translate');
  await type('Hello!');
  expect(screen.queryByText('[en-es] Hello')).toBeNull();
});

test('clear empties the box and the result', async () => {
  await renderScreen(TypeScreen);
  await type('Hello');
  await press('Translate');
  await press('Clear');
  expect(box().props.value).toBe('');
  expect(screen.queryByText('[en-es] Hello')).toBeNull();
});

test('swapping moves the result into the box', async () => {
  await renderScreen(TypeScreen);
  await type('Hello');
  await press('Translate');
  await press('Swap languages');
  expect(useSettings.getState().from).toBe('es');
  expect(screen.getByLabelText('Type in Spanish').props.value).toBe('[en-es] Hello');
  expect(screen.queryByRole('button', { name: 'Play' })).toBeNull();
});

test('swapping without a result keeps the text', async () => {
  await renderScreen(TypeScreen);
  await type('Hola');
  await press('Swap languages');
  expect(box().props.value).toBe('Hola');
});

test('a direction changed on another tab is treated as a swap', async () => {
  await renderScreen(TypeScreen);
  await type('Hello');
  await press('Translate');
  await act(async () => useSettings.getState().update({ from: 'es' }));
  expect(box().props.value).toBe('[en-es] Hello');
});

test.each([
  ['swapping', () => press('Swap languages')],
  ['editing', () => type('Hello again')],
  ['clearing', () => press('Clear')],
])('%s before the translation arrives drops it', async (_name, change) => {
  const { services } = await renderScreen(TypeScreen);
  const reply = deferred();
  services.translator.respond = () => reply.promise;
  await type('Hello');
  await press('Translate');
  expect(screen.getByLabelText('Translating…')).toBeTruthy();
  await change();
  await act(async () => reply.resolve('Hola'));
  expect(screen.queryByText('Hola')).toBeNull();
  expect(screen.queryByLabelText('Translating…')).toBeNull();
  expect(usePhrases.getState().recent).toEqual([]);
  expect(services.playback.calls).toEqual([]);
});

test('a phrase opens with its stored translation, without translating or playing again', async () => {
  const phrase = { en: 'Hello', es: 'Hola guardada' };
  const { services } = await renderScreen(TypeScreen, { params: { phrase } });
  expect(box().props.value).toBe('Hello');
  expect(screen.getByText('Hola guardada')).toBeTruthy();
  expect(services.translator.calls).toEqual([]);
  expect(services.playback.calls).toEqual([]);
});

test('a phrase opens in the current direction', async () => {
  useSettings.setState({ from: 'es' });
  await renderScreen(TypeScreen, { params: { phrase: { en: 'Hello', es: 'Hola' } } });
  expect(box().props.value).toBe('Hola');
  expect(screen.getByText('Hello')).toBeTruthy();
});

test('a failed translation keeps the text and can be tried again', async () => {
  const { services } = await renderScreen(TypeScreen);
  const { respond } = services.translator;
  services.translator.respond = async () => {
    throw new Error('boom');
  };
  await type('Hello');
  await press('Translate');
  expect(screen.getByText(/That didn’t translate/)).toBeTruthy();
  expect(box().props.value).toBe('Hello');
  services.translator.respond = respond;
  await press('Try again');
  expect(screen.getByText('[en-es] Hello')).toBeTruthy();
});

function withoutLanguages() {
  const services = createFakeServices();
  const { translator } = services;
  translator.statusValue = 'downloadable';
  translator.respond = async (text, from, to) => {
    if (translator.statusValue !== 'installed') throw new AppError('translation_language_missing');
    return `[${from}-${to}] ${text}`;
  };
  return services;
}

test('a missing language can be downloaded, and the text is then translated', async () => {
  const { services } = await renderScreen(TypeScreen, { services: withoutLanguages() });
  await type('Hello');
  await press('Translate');
  await press('Download');
  expect(services.translator.calls).toContain('download:false');
  expect(screen.getByText('[en-es] Hello')).toBeTruthy();
});

test('mobile data is used only after a yes', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  const services = withoutLanguages();
  const { download } = services.translator;
  services.translator.download = async allowCellular => {
    if (!allowCellular) throw new AppError('needs_wifi');
    await download(allowCellular);
  };
  await renderScreen(TypeScreen, { services });
  await type('Hello');
  await press('Translate');
  await press('Download');
  await press('Use mobile data');
  expect(services.translator.calls).not.toContain('download:true');
  const yes = alert.mock.calls[0][2]!.find(choice => choice.text === 'Use mobile data')!;
  await act(async () => yes.onPress!());
  expect(services.translator.calls).toContain('download:true');
  expect(screen.getByText('[en-es] Hello')).toBeTruthy();
});

test('a missing voice explains how to add one, and keeps the text', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  const { services } = await renderScreen(TypeScreen);
  services.playback.locales = ['en-US'];
  await type('Hello');
  await press('Translate');
  expect(screen.queryByText(/no offline voice/)).toBeNull();
  await press('Play');
  expect(screen.getByText('This phone has no offline voice for Spanish.')).toBeTruthy();
  // Below the result it would be off screen on a phone, and Play would seem to do nothing.
  const [notice, result] = screen.getAllByText(/no offline voice|\[en-es\] Hello/);
  expect(notice).toHaveTextContent(/no offline voice/);
  expect(result).toHaveTextContent('[en-es] Hello');
  await press('Add a voice');
  expect(services.playback.calls).toEqual(['installer']);
  expect(alert).toHaveBeenCalledTimes(1);
});

test('Android names Google on the button and beside the result', async () => {
  jest.replaceProperty(Platform, 'OS', 'android');
  await renderScreen(TypeScreen);
  await type('Hello');
  await press('Translate with Google');
  expect(screen.getByLabelText('Powered by Google Translate')).toBeTruthy();
});
