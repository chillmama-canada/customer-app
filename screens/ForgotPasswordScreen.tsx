import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { AuthStackParamList } from '../navigation/AuthStack';
import { colors } from '../theme/colors';
import { fonts } from '../theme/typography';
import { forgotPassword, resetPassword, AuthApiError } from '../services/authApi';
import { saveTokens } from '../services/tokenStorage';
import { useAuth } from '../contexts/AuthContext';
import { validatePassword, PASSWORD_HINT } from '../services/passwordValidation';

type Props = NativeStackScreenProps<AuthStackParamList, 'ForgotPassword'>;

const RESEND_COOLDOWN_SECONDS = 60;
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const messageOf = (err: unknown) =>
  err instanceof AuthApiError ? err.message : 'Something went wrong. Please try again.';

// Two steps on one screen: (1) email → reset code is sent, (2) code + new
// password → signed straight in. Same 6-digit-code pattern as registration,
// so there are no email deep links to set up.
export function ForgotPasswordScreen({ navigation, route }: Props) {
  const { signIn } = useAuth();
  const [step, setStep] = useState<'email' | 'reset'>('email');
  const [email, setEmail] = useState(route.params?.email ?? '');
  const [otp, setOtp] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [loading, setLoading] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((seconds) => seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const sendCode = async () => {
    setError('');
    setInfo('');
    if (!EMAIL_PATTERN.test(email.trim())) {
      setError('Enter the email address you registered with.');
      return;
    }
    setLoading(true);
    try {
      await forgotPassword({ email });
      setStep('reset');
      setCooldown(RESEND_COOLDOWN_SECONDS);
      setInfo('If an account exists for this email, a 6-digit code is on its way.');
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setLoading(false);
    }
  };

  const submitReset = async () => {
    setError('');
    setInfo('');
    if (otp.length !== 6) {
      setError('Enter the 6-digit code from the email.');
      return;
    }
    const passwordError = validatePassword(newPassword);
    if (passwordError) {
      setError(passwordError);
      return;
    }
    setLoading(true);
    try {
      const result = await resetPassword({ email, otp, newPassword });
      await saveTokens(result.accessToken, result.refreshToken);
      signIn(result.customer);
    } catch (err) {
      setError(messageOf(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          <View style={styles.brandCircle}>
            <Image source={require('../assets/mascot.png')} style={styles.brandImage} resizeMode="contain" />
          </View>

          <View style={styles.titleGroup}>
            <Text style={styles.title}>{step === 'email' ? 'Forgot password?' : 'Set a new password'}</Text>
            <Text style={styles.subtitle}>
              {step === 'email' ? (
                "Enter your email and we'll send you a code to reset it."
              ) : (
                <>
                  Enter the code we sent to <Text style={styles.emailText}>{email.trim()}</Text> and choose a new
                  password.
                </>
              )}
            </Text>
          </View>

          {error ? <Text style={styles.errorText}>{error}</Text> : null}
          {info ? <Text style={styles.infoText}>{info}</Text> : null}

          <View style={styles.box}>
            {step === 'email' ? (
              <>
                <View style={styles.field}>
                  <Text style={styles.label}>Email</Text>
                  <TextInput
                    testID="forgot-email-input"
                    style={styles.input}
                    value={email}
                    onChangeText={setEmail}
                    placeholder="you@email.com"
                    placeholderTextColor={colors.dim}
                    autoCapitalize="none"
                    autoComplete="email"
                    keyboardType="email-address"
                    editable={!loading}
                  />
                </View>
                <Pressable
                  testID="forgot-send-code-button"
                  style={[styles.primaryButton, loading && styles.primaryButtonDisabled]}
                  onPress={sendCode}
                  disabled={loading}
                >
                  {loading ? (
                    <ActivityIndicator color={colors.box} />
                  ) : (
                    <Text style={styles.primaryButtonText}>Send code</Text>
                  )}
                </Pressable>
              </>
            ) : (
              <>
                <View style={styles.field}>
                  <Text style={styles.label}>Reset code</Text>
                  <TextInput
                    testID="forgot-code-input"
                    style={styles.input}
                    value={otp}
                    onChangeText={(text) => setOtp(text.replace(/[^0-9]/g, '').slice(0, 6))}
                    placeholder="000000"
                    placeholderTextColor={colors.dim}
                    keyboardType="number-pad"
                    autoComplete="one-time-code"
                    maxLength={6}
                    editable={!loading}
                  />
                </View>
                <View style={styles.field}>
                  <Text style={styles.label}>New password</Text>
                  <TextInput
                    testID="forgot-new-password-input"
                    style={styles.input}
                    value={newPassword}
                    onChangeText={(text) => setNewPassword(text.slice(0, 16))}
                    placeholder="e.g. Chillmama1!"
                    placeholderTextColor={colors.dim}
                    secureTextEntry
                    autoComplete="password-new"
                    maxLength={16}
                    editable={!loading}
                  />
                  <Text style={styles.hintText}>{PASSWORD_HINT}</Text>
                </View>
                <Pressable
                  testID="forgot-reset-button"
                  style={[styles.primaryButton, loading && styles.primaryButtonDisabled]}
                  onPress={submitReset}
                  disabled={loading}
                >
                  {loading ? (
                    <ActivityIndicator color={colors.box} />
                  ) : (
                    <Text style={styles.primaryButtonText}>Reset password</Text>
                  )}
                </Pressable>
                <Pressable
                  testID="forgot-resend-button"
                  style={styles.secondaryLink}
                  onPress={sendCode}
                  disabled={loading || cooldown > 0}
                >
                  <Text style={[styles.secondaryLinkText, cooldown > 0 && styles.disabledText]}>
                    {cooldown > 0 ? `Resend code in ${cooldown}s` : 'Resend code'}
                  </Text>
                </Pressable>
              </>
            )}
          </View>

          <Pressable testID="forgot-back-to-login" style={styles.footerLink} onPress={() => navigation.goBack()}>
            <Text style={styles.footerLinkText}>
              Remembered it? <Text style={styles.footerLinkTextBold}>Back to sign in</Text>
            </Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: colors.screenBg },
  flex: { flex: 1 },
  scrollContent: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 34, paddingBottom: 30, gap: 16 },
  brandCircle: {
    width: 58,
    height: 58,
    borderRadius: 999,
    backgroundColor: colors.brand,
    borderWidth: 1.5,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  brandImage: { width: 58, height: 58 },
  titleGroup: { gap: 4 },
  title: { fontFamily: fonts.heading, fontSize: 28, color: colors.line },
  subtitle: { fontFamily: fonts.bodyRegular, fontSize: 13, color: colors.muted, lineHeight: 18 },
  emailText: { fontFamily: fonts.bodyExtraBold, color: colors.line },
  errorText: { fontFamily: fonts.bodyBold, fontSize: 13, color: '#c0405a' },
  infoText: { fontFamily: fonts.bodyBold, fontSize: 13, color: colors.line },
  box: {
    backgroundColor: colors.box,
    borderWidth: 1.5,
    borderColor: colors.line,
    borderRadius: 26,
    padding: 16,
    gap: 12,
  },
  field: { gap: 6 },
  label: { fontFamily: fonts.bodyExtraBold, fontSize: 12, color: colors.line },
  hintText: { fontFamily: fonts.bodyRegular, fontSize: 11.5, color: colors.dim, lineHeight: 15 },
  input: {
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: colors.line,
    paddingHorizontal: 15,
    paddingVertical: 11,
    fontFamily: fonts.bodyRegular,
    fontSize: 13.5,
    backgroundColor: colors.screenBg,
    color: colors.line,
  },
  primaryButton: {
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: colors.line,
    backgroundColor: colors.brand,
    paddingVertical: 13,
    alignItems: 'center',
  },
  primaryButtonDisabled: { opacity: 0.7 },
  primaryButtonText: { fontFamily: fonts.heading, fontSize: 16, color: colors.box },
  secondaryLink: { alignItems: 'center', paddingVertical: 4 },
  secondaryLinkText: { fontFamily: fonts.bodyBold, fontSize: 12.5, color: colors.line },
  disabledText: { color: colors.dim },
  footerLink: { alignItems: 'center' },
  footerLinkText: { fontFamily: fonts.bodyRegular, fontSize: 12.5, color: colors.muted },
  footerLinkTextBold: { fontFamily: fonts.bodyExtraBold, color: colors.muted },
});
