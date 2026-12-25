import { act, fireEvent, render, screen } from '@testing-library/react-native';
import React from 'react';
import App from '../App';
import { useSession } from '../src/store/session';
import { useSettings } from '../src/store/settings';

jest.mock('../src/services/nativeServices', () => ({
  createNativeServices: () => require('../testing/render').createFakeServices(),
}));

const user = { id: '1', email: 'someone@example.com', name: 'Someone' };

beforeEach(() => {
  useSettings.setState({ setupDone: true });
  // Restoring is tested with the session itself.
  useSession.setState({ status: 'signedIn', user, restore: async () => {} });
});

test('without a session only Login opens, before setup, and nothing offers registration', async () => {
  useSession.setState({ status: 'signedOut', user: undefined });
  useSettings.setState({ setupDone: false });
  await render(<App />);
  expect(screen.getByRole('header', { name: 'Log in' })).toBeTruthy();
  expect(screen.queryByText('Step 1 of 3')).toBeNull();
  expect(screen.queryByText(/sign up|register|create.*account/i)).toBeNull();
});

test('logging in opens Speak, and an ended session returns to Login', async () => {
  useSession.setState({ status: 'signedOut', user: undefined });
  await render(<App />);
  await act(async () => useSession.setState({ status: 'signedIn', user }));
  expect(screen.getByRole('button', { name: 'Start speaking English' })).toBeTruthy();
  await act(async () => useSession.setState({ status: 'signedOut', user: undefined }));
  expect(screen.getByRole('header', { name: 'Log in' })).toBeTruthy();
});

test('shows neither Login nor the app while the session is read', async () => {
  useSession.setState({ status: 'loading', user: undefined });
  await render(<App />);
  expect(screen.queryByRole('button')).toBeNull();
});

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
