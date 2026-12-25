import { act, fireEvent, screen, within } from '@testing-library/react-native';
import { AuthError, type AuthErrorCode } from '../../src/api/auth';
import { LoginScreen } from '../../src/screens/LoginScreen';
import { useSession } from '../../src/store/session';
import { renderScreen } from '../../testing/render';

const logIn = jest.fn();
beforeEach(() => {
  logIn.mockReset().mockResolvedValue(undefined);
  useSession.setState({ status: 'signedOut', user: undefined, ended: undefined, logIn });
});

const submit = () => fireEvent.press(screen.getByRole('button', { name: 'Log in' }));
async function fill(email: string, password: string) {
  await fireEvent.changeText(screen.getByLabelText('Email'), email);
  await fireEvent.changeText(screen.getByLabelText('Password'), password);
}

test('sends what was typed', async () => {
  await renderScreen(LoginScreen);
  await fill('a@b.co', 'secret');
  await submit();
  expect(logIn).toHaveBeenCalledWith('a@b.co', 'secret');
});

test.each([
  ['', 'secret', 'Enter your email.'],
  ['nonsense', 'secret', 'Enter a valid email, like name@example.com.'],
  ['a@b.co', '', 'Enter your password.'],
])('checks "%s" and "%s" before sending', async (email, password, message) => {
  await renderScreen(LoginScreen);
  await fill(email, password);
  await submit();
  expect(screen.getByRole('alert')).toHaveTextContent(message);
  expect(logIn).not.toHaveBeenCalled();
});

test.each([
  ['invalid_credentials', /email or password is wrong/],
  ['not_allowed', /can’t use VozPuente/],
  ['too_many_attempts', /Too many attempts/],
  ['offline', /You’re offline/],
  ['server', /isn’t responding/],
] as [AuthErrorCode, RegExp][])('explains %s', async (code, message) => {
  logIn.mockRejectedValue(new AuthError(code));
  await renderScreen(LoginScreen);
  await fill('a@b.co', 'secret');
  await submit();
  expect(screen.getByRole('alert')).toHaveTextContent(message);
  await fireEvent.changeText(screen.getByLabelText('Password'), 'secret2');
  expect(screen.queryByRole('alert')).toBeNull();
});

test('sends once while waiting', async () => {
  let finish!: () => void;
  logIn.mockImplementation(() => new Promise<void>(resolve => (finish = resolve)));
  await renderScreen(LoginScreen);
  await fill('a@b.co', 'secret');
  await submit();
  expect(screen.getByRole('button', { name: 'Logging in…' })).toBeDisabled();
  await fireEvent(screen.getByLabelText('Password'), 'submitEditing');
  expect(logIn).toHaveBeenCalledTimes(1);
  await act(async () => finish());
});

test('hides the password until asked', async () => {
  await renderScreen(LoginScreen);
  expect(screen.getByLabelText('Password').props.secureTextEntry).toBe(true);
  await fireEvent.press(screen.getByRole('button', { name: 'Show password' }));
  expect(screen.getByLabelText('Password').props.secureTextEntry).toBe(false);
});

test('says why the last session ended', async () => {
  useSession.setState({ ended: 'session_expired' });
  await renderScreen(LoginScreen);
  expect(screen.getByRole('alert')).toHaveTextContent(/session has ended/);
});

test('names the app and its owner', async () => {
  await renderScreen(LoginScreen);
  expect(screen.getByText('VozPuente')).toBeTruthy();
  expect(screen.getByText(`© ${new Date().getFullYear()} Sourav Mukherjee`)).toBeTruthy();
  expect(screen.getByText('sourav.techmail@gmail.com')).toBeTruthy();
});

test.each([
  ['', 'secret', 'login-email', 'login-password'],
  ['nonsense', 'secret', 'login-email', 'login-password'],
  ['a@b.co', '', 'login-password', 'login-email'],
])('shows the problem with "%s" and "%s" at its own field', async (email, password, wrong, right) => {
  await renderScreen(LoginScreen);
  await fill(email, password);
  await submit();
  expect(within(screen.getByTestId(wrong)).getByRole('alert')).toBeTruthy();
  expect(within(screen.getByTestId(right)).queryByRole('alert')).toBeNull();
});

test('shows progress while logging in', async () => {
  let finish!: () => void;
  logIn.mockImplementation(() => new Promise<void>(resolve => (finish = resolve)));
  await renderScreen(LoginScreen);
  await fill('a@b.co', 'secret');
  await submit();
  expect(screen.getByRole('button', { name: 'Logging in…' })).toBeBusy();
  await act(async () => finish());
  expect(screen.getByRole('button', { name: 'Log in' })).not.toBeBusy();
});

test('hints at what each field needs', async () => {
  await renderScreen(LoginScreen);
  expect(screen.getByLabelText('Email').props.placeholder).toBe('name@example.com');
  expect(screen.getByLabelText('Password').props.placeholder).toBe('Enter your password');
});
