import React, { useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { AuthError, type AuthErrorCode } from '../api/auth';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { Logo } from '../components/Logo';
import { Screen } from '../components/Screen';
import { FieldError, TextField, type TextFieldInput } from '../components/TextField';
import { Txt } from '../components/Txt';
import { useT } from '../localization';
import { useSession } from '../store/session';
import { useTheme } from '../theme/ThemeProvider';

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
type Problem = AuthErrorCode | 'email_missing' | 'email_invalid' | 'password_missing';

function check(email: string, password: string): Problem | undefined {
  if (!email.trim()) return 'email_missing';
  if (!EMAIL.test(email.trim())) return 'email_invalid';
  return password ? undefined : 'password_missing';
}

export function LoginScreen() {
  const t = useT();
  const { colors } = useTheme();
  const logIn = useSession(session => session.logIn);
  const ended = useSession(session => session.ended);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [problem, setProblem] = useState<Problem | undefined>(ended);
  const [busy, setBusy] = useState(false);
  const passwordInput = useRef<TextFieldInput>(null);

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

  const at = (field: string) => (problem?.startsWith(field) ? t(`login.problem.${problem}`) : undefined);
  const emailError = at('email_');
  const passwordError = at('password_');

  return (
    <Screen scroll centered>
      <View style={styles.brand}>
        <Logo />
        <Text maxFontSizeMultiplier={1.4} style={[styles.name, { color: colors.text }]}>
          VozPuente
        </Text>
        <Txt color="textSecondary" style={styles.center}>
          {t('login.tagline')}
        </Txt>
      </View>

      <Card style={styles.form}>
        <Text accessibilityRole="header" maxFontSizeMultiplier={1.4} style={[styles.title, { color: colors.text }]}>
          {t('login.title')}
        </Text>
        <TextField
          testID="login-email"
          label={t('login.email')}
          error={emailError}
          placeholder={t('login.emailHint')}
          value={email}
          onChangeText={change(setEmail)}
          autoCapitalize="none"
          autoCorrect={false}
          keyboardType="email-address"
          autoComplete="email"
          textContentType="username"
          returnKeyType="next"
          submitBehavior="submit"
          onSubmitEditing={() => passwordInput.current?.focus()}
        />
        <TextField
          testID="login-password"
          ref={passwordInput}
          label={t('login.password')}
          error={passwordError}
          action={{
            icon: visible ? 'hide' : 'show',
            label: t(visible ? 'login.hide' : 'login.show'),
            onPress: () => setVisible(!visible),
          }}
          value={password}
          onChangeText={change(setPassword)}
          secureTextEntry={!visible}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="current-password"
          textContentType="password"
          returnKeyType="go"
          onSubmitEditing={() => {
            submit();
          }}
        />
        {problem && !emailError && !passwordError && <FieldError>{t(`login.problem.${problem}`)}</FieldError>}
        <Button
          kind="wide"
          label={t(busy ? 'login.busy' : 'login.submit')}
          busy={busy}
          onPress={() => {
            submit();
          }}
        />
      </Card>

      <Txt size="small" color="textSecondary" style={styles.center}>
        {t('login.message')}
      </Txt>
    </Screen>
  );
}

const styles = StyleSheet.create({
  brand: { alignItems: 'center', gap: 6, marginBottom: 14 },
  name: { fontSize: 30, fontWeight: '700', letterSpacing: -0.6, marginTop: 8 },
  title: { fontSize: 22, fontWeight: '700', letterSpacing: -0.3 },
  center: { textAlign: 'center' },
  form: { gap: 16 },
});
