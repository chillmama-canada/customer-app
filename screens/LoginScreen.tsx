import { useState } from 'react';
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
import { login, AuthApiError } from '../services/authApi';
import { saveTokens } from '../services/tokenStorage';
import { SsoButtons } from '../components/SsoButtons';
import { useAuth } from '../contexts/AuthContext';

type Props = NativeStackScreenProps<AuthStackParamList, 'Login'>;

export function LoginScreen({ navigation }: Props) {
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    setError('');
    if (!email.trim() || !password) {
      setError('Enter your email and password.');
      return;
    }

    setLoading(true);
    try {
      const result = await login({ email: email.trim(), password });
      await saveTokens(result.accessToken, result.refreshToken);
      signIn(result.customer);
    } catch (err) {
      setError(err instanceof AuthApiError ? err.message : 'Something went wrong. Please try again.');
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
            <Text style={styles.title}>Welcome back</Text>
            <Text style={styles.subtitle}>Sign in to pick up where you left off.</Text>
          </View>

          {error ? <Text style={styles.errorText}>{error}</Text> : null}

          <View style={styles.box}>
            <View style={styles.field}>
              <Text style={styles.label}>Email</Text>
              <TextInput
                testID="login-email-input"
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

            <View style={styles.field}>
              <Text style={styles.label}>Password</Text>
              <TextInput
                testID="login-password-input"
                style={styles.input}
                value={password}
                onChangeText={setPassword}
                placeholder="••••••••"
                placeholderTextColor={colors.dim}
                secureTextEntry
                autoComplete="password"
                editable={!loading}
              />
            </View>

            <Pressable
              testID="login-forgot-password"
              style={styles.forgotLink}
              onPress={() => navigation.navigate('ForgotPassword', { email: email.trim() || undefined })}
            >
              <Text style={styles.forgotLinkText}>Forgot password?</Text>
            </Pressable>

            <Pressable
              testID="login-submit-button"
              style={[styles.primaryButton, loading && styles.primaryButtonDisabled]}
              onPress={handleSubmit}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color={colors.box} />
              ) : (
                <Text style={styles.primaryButtonText}>Sign in</Text>
              )}
            </Pressable>
          </View>

          <SsoButtons />

          <Pressable
            testID="login-goto-register"
            style={styles.footerLink}
            onPress={() => navigation.replace('Register')}
          >
            <Text style={styles.footerLinkText}>
              New here? <Text style={styles.footerLinkTextBold}>Create an account</Text>
            </Text>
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
  },
  brandImage: {
    width: 58,
    height: 58,
  },
  titleGroup: {
    gap: 4,
  },
  title: {
    fontFamily: fonts.heading,
    fontSize: 28,
    color: colors.line,
  },
  subtitle: {
    fontFamily: fonts.bodyRegular,
    fontSize: 13,
    color: colors.muted,
  },
  errorText: {
    fontFamily: fonts.bodyBold,
    fontSize: 13,
    color: '#c0405a',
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
  forgotLink: {
    alignSelf: 'flex-end',
  },
  forgotLinkText: {
    fontFamily: fonts.bodyBold,
    fontSize: 12,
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
  primaryButtonDisabled: {
    opacity: 0.7,
  },
  primaryButtonText: {
    fontFamily: fonts.heading,
    fontSize: 16,
    color: colors.box,
  },
  footerLink: {
    alignItems: 'center',
  },
  footerLinkText: {
    fontFamily: fonts.bodyRegular,
    fontSize: 12.5,
    color: colors.muted,
  },
  footerLinkTextBold: {
    fontFamily: fonts.bodyExtraBold,
    color: colors.muted,
  },
});
