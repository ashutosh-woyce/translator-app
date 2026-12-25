import { act, fireEvent, screen } from '@testing-library/react-native';
import { Alert, Linking, Platform } from 'react-native';
import { AppError } from '../../src/api/errors';
import { SettingsScreen } from '../../src/screens/SettingsScreen';
import { usePhrases } from '../../src/store/phrases';
import { DEFAULT_SETTINGS, useSettings } from '../../src/store/settings';
import { deviceStorage } from '../../src/store/storage';
import { createFakeServices, renderScreen } from '../../testing/render';

beforeEach(() => {
  useSettings.setState({ ...DEFAULT_SETTINGS });
  usePhrases.setState({ saved: [], recent: [] });
});
afterEach(() => jest.restoreAllMocks());

const press = (role: 'button' | 'switch' | 'radio', name: string | RegExp) =>
  fireEvent.press(screen.getByRole(role, { name }));
const stored = () => JSON.parse(deviceStorage.getString('settings')!).data;

/** Presses a button of the last system alert. */
const answer = (alert: jest.SpyInstance, label: string) =>
  act(async () => alert.mock.calls.at(-1)[2].find((button: { text: string }) => button.text === label).onPress?.());

test.each([
  ['switch', /^Speak slowly/, { slow: true }],
  ['switch', /^Play translations automatically/, { autoPlay: false }],
  ['switch', /^Save history/, { keepHistory: false }],
  ['radio', /^Spain/, { spanishVoice: 'es-ES' }],
  ['radio', 'Español', { appLanguage: 'es' }],
  ['radio', 'Dark', { theme: 'dark' }],
  ['radio', 'Light', { theme: 'light' }],
] as const)('%s %s changes and keeps its value', async (role, name, expected) => {
  await renderScreen(SettingsScreen);
  await press(role, name);
  expect(useSettings.getState()).toMatchObject(expected);
  expect(stored()).toMatchObject(expected);
});

test('shows the current choices', async () => {
  await renderScreen(SettingsScreen);
  expect(screen.getByRole('radio', { name: /^Mexico/ })).toBeChecked();
  expect(screen.getByRole('radio', { name: /^Spain/ })).not.toBeChecked();
  expect(screen.getByRole('radio', { name: 'System' })).toBeChecked();
  expect(screen.getByRole('switch', { name: /^Speak slowly/ })).not.toBeChecked();
});

test('the app language does not change the direction of translation', async () => {
  useSettings.setState({ from: 'en' });
  await renderScreen(SettingsScreen);
  await press('radio', 'Español');
  expect(useSettings.getState().from).toBe('en');
});

describe('Spanish voice', () => {
  test('marks missing voices and names the one in use', async () => {
    const services = createFakeServices();
    services.playback.locales = ['en-US', 'es-ES'];
    await renderScreen(SettingsScreen, { services });
    expect(screen.getByRole('radio', { name: 'Mexico, Not on this phone' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'United States, Not on this phone' })).toBeTruthy();
    expect(screen.getByRole('radio', { name: 'Spain, In use' })).toBeTruthy();
  });

  test('names a voice from another country', async () => {
    const services = createFakeServices();
    services.playback.locales = ['en-US', 'es-AR'];
    await renderScreen(SettingsScreen, { services });
    expect(screen.getByText(/es-AR/)).toBeTruthy();
  });
});

describe('history', () => {
  test.each([
    ['Delete', 0],
    ['Keep', 1],
  ])('turning it off can %s what is there', async (label, left) => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    usePhrases.getState().recordRecent('Hello', 'Hola');
    await renderScreen(SettingsScreen);
    await press('switch', /^Save history/);
    expect(useSettings.getState().keepHistory).toBe(false);
    await answer(alert, label);
    expect(usePhrases.getState().recent).toHaveLength(left);
  });

  test('asks nothing when there is nothing to delete, or when turned on', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    await renderScreen(SettingsScreen);
    await press('switch', /^Save history/);
    await press('switch', /^Save history/);
    expect(useSettings.getState().keepHistory).toBe(true);
    expect(alert).not.toHaveBeenCalled();
  });
});

describe('offline languages', () => {
  test('shows each status', async () => {
    const services = createFakeServices();
    services.speech.statuses = { 'en-US': 'manual', 'es-MX': 'unsupported', 'es-US': 'unsupported', 'es-ES': 'unsupported' };
    services.translator.statusValue = 'downloadable';
    services.playback.locales = ['en-US'];
    await renderScreen(SettingsScreen, { services });
    expect(screen.getByLabelText('Translation, Not downloaded')).toBeTruthy();
    expect(screen.getByLabelText('Speech in English, Add it in your phone’s settings')).toBeTruthy();
    expect(screen.getByLabelText('Speech in Spanish, Not available on this phone')).toBeTruthy();
    expect(screen.getByLabelText('Voice in English, Ready')).toBeTruthy();
    expect(screen.getByLabelText('Voice in Spanish, Not on this phone')).toBeTruthy();
  });

  test('downloads, explains a failure and tries again', async () => {
    const services = createFakeServices();
    services.translator.statusValue = 'downloadable';
    services.translator.downloadError = new AppError('offline');
    await renderScreen(SettingsScreen, { services });
    await press('button', 'Download, Translation');
    expect(screen.getByText(/You’re offline/)).toBeTruthy();
    services.translator.downloadError = undefined;
    await press('button', 'Try again, Translation');
    expect(screen.getByLabelText('Translation, Ready')).toBeTruthy();
    expect(screen.queryByText(/You’re offline/)).toBeNull();
  });

  test('downloads speech for the right language', async () => {
    const services = createFakeServices();
    services.speech.statuses = { 'en-US': 'downloadable' };
    await renderScreen(SettingsScreen, { services });
    await press('button', 'Download, Speech in English');
    expect(services.speech.calls).toContain('download:en-US');
  });

  test('explains what has to be added by hand', async () => {
    const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
    const services = createFakeServices();
    services.speech.statuses = { 'en-US': 'manual' };
    services.playback.locales = ['en-US'];
    await renderScreen(SettingsScreen, { services });
    await press('button', 'How to add, Speech in English');
    expect(alert.mock.calls[0][1]).toMatch(/Dictation/);
    await press('button', 'Add a voice, Voice in Spanish');
    expect(services.playback.calls).toContain('installer');
  });
});

describe('about', () => {
  test('shows the version and opens the licenses', async () => {
    const { navigation } = await renderScreen(SettingsScreen);
    expect(screen.getByText(/^Version \d/)).toBeTruthy();
    await press('button', 'Open-source licenses');
    expect(navigation.navigate).toHaveBeenCalledWith('Licenses');
  });

  test('Google’s disclaimer and link are on Android', async () => {
    jest.replaceProperty(Platform, 'OS', 'android');
    const open = jest.spyOn(Linking, 'openURL').mockResolvedValue(undefined);
    await renderScreen(SettingsScreen);
    expect(screen.getByText(/^THIS SERVICE MAY CONTAIN TRANSLATIONS POWERED BY GOOGLE\./)).toBeTruthy();
    await press('button', 'Google Translate');
    expect(open).toHaveBeenCalledWith('https://translate.google.com');
  });

  test('and not on iOS, which uses Apple’s translator', async () => {
    await renderScreen(SettingsScreen);
    expect(screen.queryByText(/GOOGLE/i)).toBeNull();
  });
});
