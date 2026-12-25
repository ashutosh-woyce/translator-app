import { BottomTabBarHeightContext } from '@react-navigation/bottom-tabs';
import { act, screen } from '@testing-library/react-native';
import React from 'react';
import { Appearance, Dimensions, Keyboard, Text } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { Screen } from '../../src/components/Screen';
import { LoginScreen } from '../../src/screens/LoginScreen';
import { useSession } from '../../src/store/session';
import { ThemeProvider } from '../../src/theme/ThemeProvider';
import { renderApp, renderScreen } from '../../testing/render';

afterEach(() => jest.restoreAllMocks());

const insets = { top: 0, left: 0, right: 0, bottom: 34 };
const page = (
  <SafeAreaInsetsContext.Provider value={insets}>
    <Screen scroll>
      <Text>Hello</Text>
    </Screen>
  </SafeAreaInsetsContext.Provider>
);

test('a screen without tabs keeps its last item above the system bar', async () => {
  await renderApp(page);
  expect(screen.getByTestId('screen-scroll').props.contentContainerStyle).toMatchObject({ paddingBottom: 14 + 34 });
});

test('a tab leaves that space to the tab bar', async () => {
  await renderApp(<BottomTabBarHeightContext.Provider value={80}>{page}</BottomTabBarHeightContext.Provider>);
  expect(screen.getByTestId('screen-scroll').props.contentContainerStyle).toMatchObject({ paddingBottom: 14 });
});

test.each([
  ['dark', 'dark'],
  ['light', 'light'],
  ['system', 'auto'],
] as const)('the %s theme also applies to system dialogs and the keyboard', async (preference, expected) => {
  const set = jest.spyOn(Appearance, 'setColorScheme').mockImplementation(() => {});
  await renderApp(
    <ThemeProvider preference={preference}>
      <Text>Hello</Text>
    </ThemeProvider>,
  );
  expect(set).toHaveBeenCalledWith(expected);
});

const withKeyboard = async (height: number, check: () => void) => {
  const { fontScale, scale, width } = Dimensions.get('window');
  jest.spyOn(Dimensions, 'get').mockReturnValue({ fontScale, scale, width, height });
  const listeners: Record<string, () => void> = {};
  jest.spyOn(Keyboard, 'addListener').mockImplementation(((event: string, fn: () => void) => {
    listeners[event] = fn;
    return { remove: jest.fn() };
  }) as never);
  useSession.setState({ status: 'signedOut', ended: undefined });
  await renderScreen(LoginScreen);
  expect(screen.getByText('VozPuente')).toBeTruthy();
  expect(screen.getByText(/^©/)).toBeTruthy();
  await act(async () => (listeners.keyboardWillShow ?? listeners.keyboardDidShow)());
  expect(screen.getByRole('button', { name: 'Log in' })).toBeTruthy();
  expect(screen.queryByText(/^©/)).toBeNull();
  check();
  await act(async () => (listeners.keyboardWillHide ?? listeners.keyboardDidHide)());
  expect(screen.getByText('VozPuente')).toBeTruthy();
  expect(screen.getByText(/^©/)).toBeTruthy();
};

test('Log in keeps its name above the form while the keyboard is open', () =>
  withKeyboard(851, () => expect(screen.getByText('VozPuente')).toBeTruthy()));

test('on small phones the form gets all the room while the keyboard is open', () =>
  withKeyboard(667, () => expect(screen.queryByText('VozPuente')).toBeNull()));
