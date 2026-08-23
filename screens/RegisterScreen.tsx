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
import { register, AuthApiError } from '../services/authApi';
import { SsoButtons } from '../components/SsoButtons';
import { validatePassword, PASSWORD_HINT } from '../services/passwordValidation';

type Props = NativeStackScreenProps<AuthStackParamList, 'Register'>;

export function RegisterScreen({ navigation }: Props) {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    setError('');
    if (!firstName.trim() || !lastName.trim() || !email.trim() || !password) {
      setError('Fill in your first name, last name, email, and password.');
      return;
    }

    const passwordError = validatePassword(password);
    if (passwordError) {
      setError(passwordError);
      return;
    }

    setLoading(true);
    try {
      const result = await register({
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: email.trim(),
        password,
      });
      navigation.navigate('Otp', { email: result.email, debugOtp: result.debugOtp });
    } catch (err) {
      setError(err instanceof AuthApiError ? err.message : 'Something went wrong. Please try again.');
    } finally {
      setLoading(false);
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
            <Text style={styles.title}>Create your account</Text>
            <Text style={styles.subtitle}>Just a few details to get started.</Text>
          </View>

          {error ? <Text style={styles.errorText}>{error}</Text> : null}

          <View style={styles.box}>
            <View style={styles.field}>
              <Text style={styles.label}>First name</Text>
              <TextInput
                testID="register-first-name-input"
                style={styles.input}
                value={firstName}
                onChangeText={setFirstName}
                placeholder="Jane"
                placeholderTextColor={colors.dim}
                autoComplete="given-name"
                editable={!loading}
              />
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Last name</Text>
              <TextInput
                testID="register-last-name-input"
                style={styles.input}
                value={lastName}
                onChangeText={setLastName}
                placeholder="Doe"
                placeholderTextColor={colors.dim}
                autoComplete="family-name"
                editable={!loading}
              />
            </View>

            <View style={styles.field}>
              <Text style={styles.label}>Email address</Text>
              <TextInput
                testID="register-email-input"
                style={styles.input}
                value={email}
                onChangeText={setEmail}
                placeholder="you@example.com"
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
                testID="register-password-input"
                style={styles.input}
                value={password}
                onChangeText={(text) => setPassword(text.slice(0, 16))}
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
              testID="register-submit-button"
              style={[styles.primaryButton, loading && styles.primaryButtonDisabled]}
              onPress={handleSubmit}
              disabled={loading}
            >
              {loading ? (
                <ActivityIndicator color={colors.box} />
              ) : (
                <Text style={styles.primaryButtonText}>Create account</Text>
              )}
            </Pressable>
          </View>

          <SsoButtons />

          <Pressable
            testID="register-goto-login"
            style={styles.footerLink}
            onPress={() => navigation.replace('Login')}
          >
            <Text style={styles.footerLinkText}>
              Already have an account? <Text style={styles.footerLinkTextBold}>Log in</Text>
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
    fontSize: 26,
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
    gap: 14,
  },
  field: {
    gap: 6,
  },
  label: {
    fontFamily: fonts.bodyExtraBold,
    fontSize: 12,
    color: colors.line,
  },
  hintText: {
    fontFamily: fonts.bodyRegular,
    fontSize: 11.5,
    color: colors.dim,
    lineHeight: 15,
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
