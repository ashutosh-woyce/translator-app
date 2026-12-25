import Clipboard from '@react-native-clipboard/clipboard';
import { act, fireEvent, screen } from '@testing-library/react-native';
import React from 'react';
import { AccessibilityInfo, Platform, StyleSheet, Text } from 'react-native';
import { ERROR_CODES } from '../../src/api/errors';
import { Attribution } from '../../src/components/Attribution';
import { Button } from '../../src/components/Button';
import { Chip } from '../../src/components/Chip';
import { ErrorNotice } from '../../src/components/ErrorNotice';
import { Header } from '../../src/components/Header';
import { LanguageBar } from '../../src/components/LanguageBar';
import { MicButton } from '../../src/components/MicButton';
import { ResultCard } from '../../src/components/ResultCard';
import { Screen } from '../../src/components/Screen';
import { SettingRow } from '../../src/components/SettingRow';
import { en } from '../../src/localization/en';
import { renderApp } from '../../testing/render';

afterEach(() => {
  jest.useRealTimers();
  jest.restoreAllMocks();
  jest.clearAllMocks();
});

const onAndroid = () => jest.replaceProperty(Platform, 'OS', 'android');

const card = (props: Partial<React.ComponentProps<typeof ResultCard>> = {}) => (
  <ResultCard lang="es" text="Hola" playing={false} saved={false} onPlay={jest.fn()} onSave={jest.fn()} {...props} />
);

describe('ResultCard', () => {
  test('plays and saves', async () => {
    const [onPlay, onSave] = [jest.fn(), jest.fn()];
    await renderApp(card({ onPlay, onSave }));
    await fireEvent.press(screen.getByRole('button', { name: 'Play' }));
    await fireEvent.press(screen.getByRole('button', { name: 'Save' }));
    expect(onPlay).toHaveBeenCalledTimes(1);
    expect(onSave).toHaveBeenCalledTimes(1);
  });

  test('copies, and says so for 2 seconds', async () => {
    jest.useFakeTimers();
    await renderApp(card());
    await fireEvent.press(screen.getByRole('button', { name: 'Copy' }));
    expect(Clipboard.setString).toHaveBeenCalledWith('Hola');
    expect(screen.getByRole('button', { name: 'Copied' })).toBeTruthy();
    await act(async () => jest.advanceTimersByTime(1999));
    expect(screen.queryByRole('button', { name: 'Copied' })).toBeTruthy();
    await act(async () => jest.advanceTimersByTime(1));
    expect(screen.getByRole('button', { name: 'Copy' })).toBeTruthy();
  });

  test('shows when it is playing and saved', async () => {
    await renderApp(card({ playing: true, saved: true }));
    expect(screen.getByText('Playing…')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Stop playing' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Saved' })).toBeSelected();
  });

  test.each([
    [true, 1],
    [false, 0],
  ])('announce=%s tells screen readers %i times', async (announce, times) => {
    const spy = jest.spyOn(AccessibilityInfo, 'announceForAccessibility').mockImplementation(() => {});
    const { update } = await renderApp(card({ announce }));
    await update(card({ announce, saved: true }));
    expect(spy).toHaveBeenCalledTimes(times);
    if (times) expect(spy).toHaveBeenCalledWith('Hola');
  });
});

describe('Attribution', () => {
  test('shows on Android', async () => {
    onAndroid();
    await renderApp(<Attribution />);
    expect(screen.getByLabelText('Powered by Google Translate')).toBeTruthy();
  });

  test('is absent on iOS', async () => {
    await renderApp(<Attribution />);
    expect(screen.queryByLabelText('Powered by Google Translate')).toBeNull();
  });
});

test.each(ERROR_CODES.filter(code => code !== 'cancelled'))('ErrorNotice explains %s', async code => {
  const onAction = jest.fn();
  await renderApp(<ErrorNotice code={code} lang="es" onAction={onAction} />);
  expect(screen.getByText(en.error[code].message.replace('{{language}}', 'Spanish'))).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: en.error[code].action }));
  expect(onAction).toHaveBeenCalledTimes(1);
});

test.each(['ios', 'android'] as const)('every control on %s has a name and is big enough to touch', async os => {
  if (os === 'android') onAndroid();
  await renderApp(
    <>
      <Header title="VozPuente" onSettings={jest.fn()} />
      <Header title="Settings" onBack={jest.fn()} />
      <LanguageBar from="en" onSwap={jest.fn()} />
      <Button label="Primary" lang="es" onPress={jest.fn()} />
      <Button label="Neutral" onPress={jest.fn()} />
      <Button label="Wide" kind="wide" onPress={jest.fn()} />
      <Chip label="Chip" onPress={jest.fn()} />
      <MicButton lang="en" listening={false} onPress={jest.fn()} />
      <SettingRow label="Row" onPress={jest.fn()} />
      {card()}
    </>,
  );
  const controls = screen.getAllByRole('button');
  expect(controls).toHaveLength(12);
  controls.forEach(control => {
    const style = StyleSheet.flatten(control.props.style);
    expect(control).toHaveAccessibleName();
    expect(style.minHeight ?? style.height).toBeGreaterThanOrEqual(os === 'android' ? 48 : 44);
  });
});

test('a switch row reports its state', async () => {
  await renderApp(<SettingRow label="Speak slowly" value={true} onPress={jest.fn()} />);
  expect(screen.getByRole('switch', { name: 'Speak slowly' })).toBeChecked();
});

test('the language bar names the direction and swaps', async () => {
  const onSwap = jest.fn();
  await renderApp(<LanguageBar from="es" onSwap={onSwap} />);
  expect(screen.getByLabelText('From Spanish to English')).toBeTruthy();
  await fireEvent.press(screen.getByRole('button', { name: 'Swap languages' }));
  expect(onSwap).toHaveBeenCalledTimes(1);
});

test('content is at most 600 points wide', async () => {
  await renderApp(
    <Screen>
      <Text>Hello</Text>
    </Screen>,
  );
  expect(screen.getByTestId('screen-content')).toHaveStyle({ maxWidth: 600, alignSelf: 'center' });
});

test('language names stop growing before they break in the middle', async () => {
  await renderApp(<LanguageBar from="en" onSwap={jest.fn()} />);
  for (const name of ['English', 'Spanish']) {
    expect(screen.getByText(name).props.maxFontSizeMultiplier).toBeLessThanOrEqual(1.6);
  }
});
