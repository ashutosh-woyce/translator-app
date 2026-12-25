import React, { useRef, useState } from 'react';
import { StyleSheet, TextInput, View, type TextInputProps } from 'react-native';
import { AuthError, type AuthErrorCode } from '../api/auth';
import { Button } from '../components/Button';
import { Header } from '../components/Header';
import { Screen } from '../components/Screen';
import { Txt } from '../components/Txt';
import { useT } from '../localization';
import { useSession } from '../store/session';
import { useTheme } from '../theme/ThemeProvider';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
type Input = React.ComponentRef<typeof TextInput>;
type Problem = AuthErrorCode | 'email_missing' | 'email_invalid' | 'password_missing';

function check(email: string, password: string): Problem | undefined {
  if (!email.trim()) return 'email_missing';
  if (!EMAIL.test(email.trim())) return 'email_invalid';
  return password ? undefined : 'password_missing';
}

export function LoginScreen() {
  const t = useT();
  const logIn = useSession(session => session.logIn);
  const ended = useSession(session => session.ended);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [problem, setProblem] = useState<Problem | undefined>(ended);
  const [busy, setBusy] = useState(false);
  const passwordInput = useRef<Input>(null);

  async function submit() {
    if (busy) return;
    const found = check(email, password);
    setProblem(found);
    if (found) return;
    setBusy(true);
    try {
      await logIn(email, password);
    } catch (error) {
      setProblem(error instanceof AuthError ? error.code : 'server');
    }
    setBusy(false);
  }

  const change = (set: (text: string) => void) => (text: string) => {
    set(text);
    setProblem(undefined);
  };

  return (
    <Screen scroll header={<Header title={t('login.title')} />}>
      <Txt color="textSecondary">{t('login.message')}</Txt>
      <Field
        label={t('login.email')}
        value={email}
        onChangeText={change(setEmail)}
        keyboardType="email-address"
        autoComplete="email"
        textContentType="username"
        returnKeyType="next"
        submitBehavior="submit"
        onSubmitEditing={() => passwordInput.current?.focus()}
      />
      <Field
        ref={passwordInput}
        label={t('login.password')}
        value={password}
        onChangeText={change(setPassword)}
        secureTextEntry={!visible}
        autoComplete="current-password"
        textContentType="password"
        returnKeyType="go"
        onSubmitEditing={() => {
          submit();
        }}
      />
      <View style={styles.show}>
        <Button label={t(visible ? 'login.hide' : 'login.show')} onPress={() => setVisible(!visible)} />
      </View>
      {problem && (
        <Txt color="danger" accessibilityRole="alert" accessibilityLiveRegion="polite">
          {t(`login.problem.${problem}`)}
        </Txt>
      )}
      <Button
        kind="wide"
        label={t(busy ? 'login.busy' : 'login.submit')}
        disabled={busy}
        onPress={() => {
          submit();
        }}
      />
    </Screen>
  );
}

function Field({ label, ref, ...input }: TextInputProps & { label: string; ref?: React.Ref<Input> }) {
  const { colors, radius } = useTheme();
  return (
    <View style={styles.field}>
      <Txt size="label" color="textSecondary">
        {label}
      </Txt>
      <TextInput
        {...input}
        ref={ref}
        accessibilityLabel={label}
        autoCapitalize="none"
        autoCorrect={false}
        selectionColor={colors.enText}
        style={[
          styles.input,
          { color: colors.text, backgroundColor: colors.card, borderColor: colors.border, borderRadius: radius.row },
        ]}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  field: { gap: 6 },
  input: { minHeight: 52, borderWidth: 1, paddingHorizontal: 16, paddingVertical: 12, fontSize: 17 },
  show: { alignItems: 'flex-start' },
});
