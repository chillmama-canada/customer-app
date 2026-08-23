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
import { verifyOtp, resendOtp, AuthApiError } from '../services/authApi';
import { saveTokens } from '../services/tokenStorage';
import { useAuth } from '../contexts/AuthContext';

type Props = NativeStackScreenProps<AuthStackParamList, 'Otp'>;

const RESEND_COOLDOWN_SECONDS = 60;

export function OtpScreen({ navigation, route }: Props) {
  const { email } = route.params;
  const { signIn } = useAuth();
  const [otp, setOtp] = useState('');
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [verifying, setVerifying] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(RESEND_COOLDOWN_SECONDS);
  // Only ever set when the backend is outside its production environment —
  // see debugOtpField() in the webapp's src/lib/auth/otp.ts. __DEV__ is a
  // second, independent gate so this can never surface in a release build.
  const [devOtp, setDevOtp] = useState(route.params.debugOtp);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setTimeout(() => setCooldown((seconds) => seconds - 1), 1000);
    return () => clearTimeout(timer);
  }, [cooldown]);

  const handleVerify = async () => {
    setError('');
    setInfo('');
    if (otp.length !== 6) {
      setError('Enter the 6-digit code.');
      return;
    }

    setVerifying(true);
    try {
      const result = await verifyOtp({ email, otp });
      await saveTokens(result.accessToken, result.refreshToken);
      signIn(result.customer);
    } catch (err) {
      setError(err instanceof AuthApiError ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setVerifying(false);
    }
  };

  const handleResend = async () => {
    setError('');
    setInfo('');
    setResending(true);
    try {
      const result = await resendOtp({ email });
      setInfo('A new code is on its way.');
      setCooldown(RESEND_COOLDOWN_SECONDS);
      setDevOtp(result.debugOtp);
    } catch (err) {
      setError(err instanceof AuthApiError ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setResending(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          <View style={styles.brandCircle}>
            <Image source={require('../assets/mascot.png')} style={styles.brandImage} resizeMode="contain" />
          </View>

          <View style={styles.titleGroup}>
            <Text style={styles.title}>Verify your email</Text>
            <Text style={styles.subtitle}>
              We sent a 6-digit code to <Text style={styles.emailText}>{email}</Text>. Enter it below
              to finish creating your account.
            </Text>
          </View>

          {error ? <Text style={styles.errorText}>{error}</Text> : null}
          {info ? <Text style={styles.infoText}>{info}</Text> : null}

          {__DEV__ && devOtp ? (
            <Pressable
              testID="otp-dev-fill-button"
              style={styles.devBanner}
              onPress={() => setOtp(devOtp)}
            >
              <Text style={styles.devBannerText}>
                Dev mode — no email is actually sent. Code: <Text style={styles.devBannerCode}>{devOtp}</Text>{' '}
                (tap to fill)
              </Text>
            </Pressable>
          ) : null}

          <View style={styles.box}>
            <View style={styles.field}>
              <Text style={styles.label}>Verification code</Text>
              <TextInput
                testID="otp-code-input"
                style={styles.otpInput}
                value={otp}
                onChangeText={(text) => setOtp(text.replace(/[^0-9]/g, '').slice(0, 6))}
                placeholder="000000"
                placeholderTextColor={colors.dim}
                keyboardType="number-pad"
                maxLength={6}
                editable={!verifying}
              />
            </View>

            <Pressable
              testID="otp-verify-button"
              style={[styles.primaryButton, (verifying || otp.length !== 6) && styles.primaryButtonDisabled]}
              onPress={handleVerify}
              disabled={verifying || otp.length !== 6}
            >
              {verifying ? (
                <ActivityIndicator color={colors.box} />
              ) : (
                <Text style={styles.primaryButtonText}>Verify</Text>
              )}
            </Pressable>
          </View>

          <Pressable
            testID="otp-resend-button"
            style={styles.linkRow}
            onPress={handleResend}
            disabled={resending || cooldown > 0}
          >
            <Text style={styles.linkText}>
              {cooldown > 0 ? (
                `Resend code in ${cooldown}s`
              ) : resending ? (
                'Sending...'
              ) : (
                <>
                  Didn't get it? <Text style={styles.linkTextBold}>Resend code</Text>
                </>
              )}
            </Text>
          </Pressable>

          <Pressable
            testID="otp-goto-register"
            style={styles.linkRow}
            onPress={() => navigation.goBack()}
          >
            <Text style={styles.linkText}>Wrong email? Go back</Text>
          </Pressable>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.screenBg,
  },
  flex: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingTop: 34,
    paddingBottom: 30,
    gap: 16,
  },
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
    alignSelf: 'center',
  },
  brandImage: {
    width: 58,
    height: 58,
  },
  titleGroup: {
    gap: 4,
    alignItems: 'center',
  },
  title: {
    fontFamily: fonts.heading,
    fontSize: 26,
    color: colors.line,
  },
  subtitle: {
    fontFamily: fonts.bodyRegular,
    fontSize: 13,
    color: colors.muted,
    lineHeight: 19,
    textAlign: 'center',
  },
  emailText: {
    fontFamily: fonts.bodyBold,
    color: colors.line,
  },
  errorText: {
    fontFamily: fonts.bodyBold,
    fontSize: 13,
    color: '#c0405a',
    textAlign: 'center',
  },
  infoText: {
    fontFamily: fonts.bodyBold,
    fontSize: 13,
    color: colors.brandDark,
    textAlign: 'center',
  },
  devBanner: {
    borderWidth: 1.5,
    borderColor: colors.line,
    borderRadius: 16,
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: colors.butter,
  },
  devBannerText: {
    fontFamily: fonts.bodySemiBold,
    fontSize: 12,
    color: colors.line,
    lineHeight: 17,
  },
  devBannerCode: {
    fontFamily: fonts.bodyExtraBold,
    color: colors.brandDark,
  },
  box: {
    backgroundColor: colors.box,
    borderWidth: 1.5,
    borderColor: colors.line,
    borderRadius: 26,
    padding: 16,
    gap: 12,
  },
  field: {
    gap: 6,
  },
  label: {
    fontFamily: fonts.bodyExtraBold,
    fontSize: 12,
    color: colors.line,
  },
  otpInput: {
    borderRadius: 20,
    borderWidth: 1.5,
    borderColor: colors.line,
    paddingHorizontal: 14,
    paddingVertical: 14,
    fontFamily: fonts.bodyExtraBold,
    fontSize: 28,
    letterSpacing: 12,
    textAlign: 'center',
    color: colors.line,
    backgroundColor: colors.screenBg,
  },
  primaryButton: {
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: colors.line,
    backgroundColor: colors.brand,
    paddingVertical: 13,
    alignItems: 'center',
  },
  primaryButtonDisabled: {
    opacity: 0.7,
  },
  primaryButtonText: {
    fontFamily: fonts.heading,
    fontSize: 16,
    color: colors.box,
  },
  linkRow: {
    alignItems: 'center',
  },
  linkText: {
    fontFamily: fonts.bodyRegular,
    fontSize: 12.5,
    color: colors.muted,
  },
  linkTextBold: {
    fontFamily: fonts.bodyExtraBold,
    color: colors.muted,
  },
});
