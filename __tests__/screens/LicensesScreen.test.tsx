import { fireEvent, screen } from '@testing-library/react-native';
import { Platform } from 'react-native';
import licenses from '../../src/assets/licenses.json';
import { LicensesScreen } from '../../src/screens/LicensesScreen';
import { renderScreen } from '../../testing/render';

const { dependencies } = require('../../package.json');

afterEach(() => jest.restoreAllMocks());

test('the generated list matches what the app uses (npm run licenses updates it)', () => {
  const installed = Object.keys(dependencies).map(name => ({
    name,
    version: require(`../../node_modules/${name}/package.json`).version,
  }));
  expect(licenses.map(({ name, version }) => ({ name, version }))).toEqual(installed);
  licenses.forEach(({ text }) => expect(text).toMatch(/Permission is hereby granted|MIT/));
});

test('opens and closes a license', async () => {
  await renderScreen(LicensesScreen);
  const row = () => screen.getByRole('button', { name: /^zustand/ });
  expect(screen.queryByText(/Permission is hereby granted/)).toBeNull();
  await fireEvent.press(row());
  expect(screen.getByText(/Permission is hereby granted/)).toBeTruthy();
  await fireEvent.press(row());
  expect(screen.queryByText(/Permission is hereby granted/)).toBeNull();
});

test('names Google’s library on Android only', async () => {
  const view = await renderScreen(LicensesScreen);
  expect(screen.queryByText(/ML Kit/)).toBeNull();
  await view.unmount();
  jest.replaceProperty(Platform, 'OS', 'android');
  await renderScreen(LicensesScreen);
  expect(screen.getByRole('button', { name: /ML Kit/ })).toBeTruthy();
});
