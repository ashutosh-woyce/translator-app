import { act, fireEvent, screen } from '@testing-library/react-native';
import { Alert, Platform } from 'react-native';
import { PhrasesScreen } from '../../src/screens/PhrasesScreen';
import { usePhrases } from '../../src/store/phrases';
import { DEFAULT_SETTINGS, useSettings } from '../../src/store/settings';
import { renderScreen } from '../../testing/render';

const phrase = (id: string, en: string, es: string) => ({ id, en, es, createdAt: Number(id) });
const SAVED = [phrase('2', 'Where is it?', '¿Dónde está?'), phrase('1', 'Thank you', 'Gracias')];
const RECENT = [phrase('3', 'Good morning', 'Buenos días')];

beforeEach(() => {
  useSettings.setState({ ...DEFAULT_SETTINGS, from: 'en' });
  usePhrases.setState({ saved: SAVED, recent: RECENT });
});
afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
});

const button = (name: string | RegExp) => screen.getByRole('button', { name });
const press = (name: string | RegExp) => fireEvent.press(button(name));
const search = (text: string) => fireEvent.changeText(screen.getByLabelText('Search phrases'), text);
const remove = (name: RegExp) =>
  fireEvent(button(name), 'accessibilityAction', { nativeEvent: { actionName: 'delete' } });

test('the chips switch between Saved and Recent', async () => {
  await renderScreen(PhrasesScreen);
  expect(button('Saved')).toBeSelected();
  expect(screen.getByText('Gracias')).toBeTruthy();
  expect(screen.queryByText('Buenos días')).toBeNull();
  await press('Recent');
  expect(button('Recent')).toBeSelected();
  expect(screen.getByText('Buenos días')).toBeTruthy();
  expect(screen.queryByText('Gracias')).toBeNull();
});

test('search ignores accents and explains when nothing matches', async () => {
  await renderScreen(PhrasesScreen);
  await search('donde');
  expect(screen.getByText('¿Dónde está?')).toBeTruthy();
  expect(screen.queryByText('Gracias')).toBeNull();
  await search('hospital');
  expect(screen.getByText('No phrases match “hospital”.')).toBeTruthy();
});

test('tapping a phrase opens it in Type', async () => {
  const { navigation } = await renderScreen(PhrasesScreen);
  await press(/Thank you/);
  expect(navigation.navigate).toHaveBeenCalledWith('Type', { phrase: { en: 'Thank you', es: 'Gracias' } });
});

test('delete can be undone', async () => {
  await renderScreen(PhrasesScreen);
  await remove(/Where is it/);
  expect(screen.queryByText('¿Dónde está?')).toBeNull();
  expect(screen.getByText('Phrase deleted')).toBeTruthy();
  await press('Undo');
  expect(usePhrases.getState().saved).toEqual(SAVED);
  expect(screen.queryByText('Phrase deleted')).toBeNull();
});

test('undo goes away after a while', async () => {
  jest.useFakeTimers();
  await renderScreen(PhrasesScreen);
  await remove(/Where is it/);
  await act(async () => jest.advanceTimersByTime(6000));
  expect(screen.queryByText('Phrase deleted')).toBeNull();
});

test('undo still works after switching lists', async () => {
  await renderScreen(PhrasesScreen);
  await remove(/Where is it/);
  await press('Recent');
  await press('Undo');
  expect(usePhrases.getState().saved).toEqual(SAVED);
  expect(usePhrases.getState().recent).toEqual(RECENT);
});

test('Clear history asks first and leaves Saved alone', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  await renderScreen(PhrasesScreen);
  expect(screen.queryByRole('button', { name: 'Clear history' })).toBeNull();
  await press('Recent');
  await press('Clear history');
  expect(usePhrases.getState().recent).toEqual(RECENT);
  const yes = alert.mock.calls[0][2]!.find(choice => choice.style === 'destructive')!;
  await act(async () => yes.onPress!());
  expect(usePhrases.getState()).toMatchObject({ recent: [], saved: SAVED });
});

test('each empty list says why', async () => {
  usePhrases.setState({ saved: [], recent: [] });
  await renderScreen(PhrasesScreen);
  expect(screen.getByText(/Nothing saved yet/)).toBeTruthy();
  await press('Recent');
  expect(screen.getByText(/Nothing here yet/)).toBeTruthy();
  await act(async () => useSettings.getState().update({ keepHistory: false }));
  expect(screen.getByText(/History is off/)).toBeTruthy();
});

test('rows name Google on Android only', async () => {
  const { unmount } = await renderScreen(PhrasesScreen);
  expect(screen.queryAllByLabelText('Powered by Google Translate')).toHaveLength(0);
  await unmount();
  jest.replaceProperty(Platform, 'OS', 'android');
  await renderScreen(PhrasesScreen);
  expect(screen.getAllByLabelText(/Powered by Google Translate/)).toHaveLength(SAVED.length);
});
