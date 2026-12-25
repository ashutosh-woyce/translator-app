import React, { useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Path } from 'react-native-svg';
import { AuthError, type AuthErrorCode } from '../api/auth';
import { Button } from '../components/Button';
import { Card } from '../components/Card';
import { KeyboardSpace } from '../components/KeyboardSpace';
import { Logo } from '../components/Logo';
import { FieldError, TextField, type TextFieldInput } from '../components/TextField';
import { Txt } from '../components/Txt';
import { OWNER, OWNER_EMAIL } from '../constants/owner';
import { useKeyboardOpen } from '../hooks/useKeyboardOpen';
import { useShortScreen } from '../hooks/useShortScreen';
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

/** From this window height, the app's name still fits above the form while the keyboard is open. */
const ROOM_FOR_NAME = 760;

export function LoginScreen() {
  const t = useT();
  const { colors, spacing } = useTheme();
  const { height } = useWindowDimensions();
  const short = useShortScreen();
  const typing = useKeyboardOpen(); // the header then shrinks, so that the whole form stays in view
  const insets = useSafeAreaInsets();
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
    <View style={[styles.fill, { backgroundColor: colors.background }]}>
      <KeyboardSpace>
        <ScrollView
          testID="login-scroll"
          bounces={false}
          keyboardShouldPersistTaps="handled"
          automaticallyAdjustKeyboardInsets
          contentContainerStyle={[styles.content, { paddingBottom: insets.bottom + spacing.screen }]}
        >
          <View
            style={[
              styles.hero,
              { paddingTop: insets.top + (typing ? 10 : Math.min(height * 0.05, 64)) },
              short && styles.heroShort,
              typing && styles.heroTyping,
            ]}
          >
            {!typing && <Arches />}
            {(!typing || height >= ROOM_FOR_NAME) && (
              <>
                <Logo size={typing ? 38 : short ? 60 : 96} bare />
                <Text maxFontSizeMultiplier={typing ? 1.2 : 1.4} style={[styles.name, typing && styles.nameTyping]}>
                  VozPuente
                </Text>
              </>
            )}
          </View>

          <View
            style={[
              styles.form,
              { paddingLeft: spacing.screen + insets.left, paddingRight: spacing.screen + insets.right },
            ]}
          >
            <Card style={[styles.card, short && styles.cardShort]}>
              <Text
                accessibilityRole="header"
                maxFontSizeMultiplier={1.4}
                style={[styles.title, { color: colors.text }]}
              >
                {t('login.title')}
              </Text>
              <TextField
                testID="login-email"
                icon="mail"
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
                icon="lock"
                ref={passwordInput}
                label={t('login.password')}
                error={passwordError}
                action={{
                  icon: visible ? 'hide' : 'show',
                  label: t(visible ? 'login.hide' : 'login.show'),
                  onPress: () => setVisible(!visible),
                }}
                placeholder={t('login.passwordHint')}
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
          </View>

          {!typing && (
            <View style={styles.footer}>
              <Txt size="label" color="textSecondary" style={styles.footerText}>
                {`© ${new Date().getFullYear()} ${OWNER}`}
              </Txt>
              <Txt size="label" color="textSecondary" style={styles.footerText} selectable>
                {OWNER_EMAIL}
              </Txt>
            </View>
          )}
        </ScrollView>
      </KeyboardSpace>
      {/* Keeps the clock and battery readable when the form scrolls. */}
      <View pointerEvents="none" style={[styles.statusBar, { height: insets.top }]} />
    </View>
  );
}

/** The bridge from the logo, faint and larger than the screen. */
function Arches() {
  return (
    <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={styles.arches}>
      <Svg width="100%" height="100%" viewBox="0 0 400 300" preserveAspectRatio="xMidYMax slice" fill="none">
        {[90, 140, 190, 240].map((radius, index) => (
          <Path
            key={radius}
            d={`M${200 - radius} 300A${radius} ${radius} 0 0 1 ${200 + radius} 300`}
            stroke="#FFFFFF"
            strokeOpacity={0.09 - index * 0.015}
            strokeWidth={18}
          />
        ))}
      </Svg>
    </View>
  );
}

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { flexGrow: 1 },
  // The same navy as the app icon, in both themes.
  hero: {
    alignItems: 'center',
    gap: 8,
    paddingBottom: 92,
    backgroundColor: '#14202B',
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
    overflow: 'hidden',
  },
  heroShort: { gap: 4, paddingBottom: 68 },
  heroTyping: { flexDirection: 'row', justifyContent: 'center', gap: 10, paddingBottom: 74 },
  statusBar: { position: 'absolute', top: 0, left: 0, right: 0, backgroundColor: '#14202B' },
  arches: { ...StyleSheet.absoluteFill },
  name: { color: '#FFFFFF', fontSize: 32, fontWeight: '700', letterSpacing: -0.6 },
  nameTyping: { fontSize: 22, letterSpacing: -0.4 },
  form: { marginTop: -56, width: '100%', maxWidth: 520, alignSelf: 'center' },
  card: { gap: 16, padding: 20 },
  cardShort: { gap: 12, padding: 16 },
  title: { fontSize: 24, fontWeight: '700', letterSpacing: -0.4 },
  footer: { alignItems: 'center', gap: 2, marginTop: 'auto', paddingTop: 28, paddingHorizontal: 20 },
  footerText: { textAlign: 'center', fontWeight: '400' },
});
