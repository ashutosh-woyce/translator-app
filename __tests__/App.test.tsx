import { act, fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import App from '../App';
import { useSettings } from '../src/store/settings';

jest.mock('../src/services/nativeServices', () => ({
  createNativeServices: () => require('../testing/render').createFakeServices(),
}));

beforeEach(() => useSettings.setState({ setupDone: true }));

test('a first run starts with setup, and finishing it opens the tabs', async () => {
  useSettings.setState({ setupDone: false });
  await render(<App />);
  expect(screen.getByText('Step 1 of 3')).toBeTruthy();
  expect(screen.queryByLabelText(/^Face to face/)).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Continue' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Continue' }));
  await fireEvent.press(screen.getByRole('button', { name: 'Start translating' }));
  expect(screen.getByLabelText(/^Face to face/)).toBeTruthy();
});

test('shows the four tabs, and opens and closes Settings', async () => {
  await render(<App />);
  ['Speak', 'Type', 'Face to face', 'Saved'].forEach(name =>
    expect(screen.getByLabelText(new RegExp(`^${name}`))).toBeTruthy(),
  );
  await fireEvent.press(screen.getAllByRole('button', { name: 'Settings' })[0]);
  expect(screen.getByRole('header', { name: 'Settings' })).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Back' }));
  expect(screen.queryByRole('header', { name: 'Settings' })).toBeNull();
});

test('changes language without a restart', async () => {
  await render(<App />);
  await act(async () => useSettings.getState().update({ appLanguage: 'es' }));
  expect(screen.getByLabelText(/^Cara a cara/)).toBeTruthy();
  await act(async () => useSettings.getState().update({ appLanguage: 'en' }));
});
