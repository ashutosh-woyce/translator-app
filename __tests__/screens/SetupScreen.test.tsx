import { act, fireEvent, screen } from '@testing-library/react-native';
import { Alert, Platform } from 'react-native';
import { AppError } from '../../src/api/errors';
import { SetupScreen } from '../../src/screens/SetupScreen';
import { DEFAULT_SETTINGS, useSettings } from '../../src/store/settings';
import { createFakeServices, renderScreen } from '../../testing/render';

beforeEach(() => useSettings.setState({ ...DEFAULT_SETTINGS }));
afterEach(() => jest.restoreAllMocks());

const press = (name: string | RegExp) => fireEvent.press(screen.getByRole('button', { name }));

async function open(services = createFakeServices()) {
  await renderScreen(SetupScreen, { services });
  return services;
}

test('the phone’s language is already chosen', async () => {
  useSettings.setState({ appLanguage: 'es', from: 'es' });
  await open();
  expect(screen.getByRole('radio', { name: 'Español' })).toBeChecked();
  expect(screen.getByRole('radio', { name: 'English' })).not.toBeChecked();
});

test('choosing a language sets the interface and the direction', async () => {
  await open();
  await fireEvent.press(screen.getByRole('radio', { name: 'Español' }));
  expect(useSettings.getState()).toMatchObject({ appLanguage: 'es', from: 'es' });
});

test('asks for the microphone only when told to, then goes on', async () => {
  const services = createFakeServices();
  services.speech.permissionValue = 'undetermined';
  await open(services);
  await press('Continue');
  expect(services.speech.calls).toEqual([]);
  await press('Allow microphone');
  expect(services.speech.calls).toEqual(['requestPermission']);
  expect(screen.getByText('Step 3 of 3')).toBeTruthy();
});

test('“Not now” goes on without asking', async () => {
  const services = createFakeServices();
  services.speech.permissionValue = 'undetermined';
  await open(services);
  await press('Continue');
  await press('Not now');
  expect(services.speech.calls).toEqual([]);
  expect(screen.getByText('Step 3 of 3')).toBeTruthy();
});

test('does not ask again when the microphone is already allowed', async () => {
  await open();
  await press('Continue');
  expect(screen.queryByRole('button', { name: 'Allow microphone' })).toBeNull();
  await press('Continue');
  expect(screen.getByText('Step 3 of 3')).toBeTruthy();
});

test('setup ends only when the last step is left', async () => {
  const services = createFakeServices();
  services.translator.statusValue = 'downloadable';
  await open(services);
  await press('Continue');
  await press('Continue');
  expect(useSettings.getState().setupDone).toBe(false);
  await press('Continue without');
  expect(useSettings.getState().setupDone).toBe(true);
});

test('when everything is ready it says so', async () => {
  await open();
  await press('Continue');
  await press('Continue');
  await press('Start translating');
  expect(useSettings.getState().setupDone).toBe(true);
});

test('can go back a step', async () => {
  await open();
  await press('Continue');
  await press('Back');
  expect(screen.getByText('Step 1 of 3')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Back' })).toBeNull();
});

test('mobile data is used only after a clear yes', async () => {
  jest.replaceProperty(Platform, 'OS', 'android');
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  const services = createFakeServices();
  services.translator.statusValue = 'downloadable';
  services.translator.downloadError = new AppError('needs_wifi');
  await open(services);
  await press('Continue');
  await press('Continue');
  await press('Download, Translation');
  expect(services.translator.calls).toEqual(['download:false']);
  await press('Use mobile data, Translation');
  expect(services.translator.calls).toEqual(['download:false']);
  services.translator.downloadError = undefined;
  await act(async () => alert.mock.calls[0][2]?.find(({ text }) => text === 'Use mobile data')?.onPress?.());
  expect(services.translator.calls).toEqual(['download:false', 'download:true']);
  expect(screen.getByLabelText('Translation, Ready')).toBeTruthy();
});
