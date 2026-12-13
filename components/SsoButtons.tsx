import { useState } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme/colors';
import { fonts } from '../theme/typography';
import { useAuth } from '../contexts/AuthContext';
import { oauthSignIn, AuthApiError } from '../services/authApi';
import { saveTokens } from '../services/tokenStorage';
import { signInWithGoogle, GoogleSignInError } from '../services/googleSignIn';

// Google is live (POST /api/mobile/auth/oauth). Apple and Facebook still
// show "coming soon" until their developer accounts exist — the backend
// already supports them. Circle fills match the design reference's three
// pastel tiles (pink / lilac / mint), one per provider.
const PROVIDERS = [
  { key: 'google', label: 'Continue with Google', icon: 'logo-google', bg: colors.pastelPink },
  { key: 'apple', label: 'Continue with Apple', icon: 'logo-apple', bg: colors.lilac },
  { key: 'facebook', label: 'Continue with Facebook', icon: 'logo-facebook', bg: colors.mint },
] as const;

export function SsoButtons() {
  const { signIn } = useAuth();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState('');

  const handleGoogle = async () => {
    setError('');
    setBusy('google');
    try {
      const credential = await signInWithGoogle();
      if (!credential) return; // customer backed out of the account picker
      const result = await oauthSignIn({ provider: 'google', ...credential });
      await saveTokens(result.accessToken, result.refreshToken);
      signIn(result.customer);
    } catch (err) {
      setError(
        err instanceof GoogleSignInError || err instanceof AuthApiError
          ? err.message
          : 'Something went wrong. Please try again.'
      );
    } finally {
      setBusy(null);
    }
  };

  const handlePress = (key: string, label: string) => {
    if (busy) return;
    if (key === 'google') {
      handleGoogle();
      return;
    }
    Alert.alert('Coming soon', `${label} isn't available yet — use Google or your email for now.`);
  };

  return (
    <View>
      <View style={styles.dividerRow}>
        <View style={styles.dividerLine} />
        <Text style={styles.dividerText}>or</Text>
        <View style={styles.dividerLine} />
      </View>

      <View style={styles.row}>
        {PROVIDERS.map((provider) => (
          <Pressable
            key={provider.key}
            testID={`sso-${provider.key}-button`}
            accessibilityLabel={provider.label}
            style={[styles.button, { backgroundColor: provider.bg }]}
            onPress={() => handlePress(provider.key, provider.label)}
            disabled={busy !== null}
          >
            {busy === provider.key ? (
              <ActivityIndicator color={colors.line} />
            ) : (
              <Ionicons name={provider.icon} size={22} color={colors.line} />
            )}
          </Pressable>
        ))}
      </View>

      {error ? (
        <Text testID="sso-error" style={styles.errorText}>
          {error}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 16,
  },
  dividerLine: {
    flex: 1,
    height: 1.5,
    backgroundColor: colors.line,
    opacity: 0.18,
  },
  dividerText: {
    fontFamily: fonts.bodyBold,
    fontSize: 11,
    color: colors.muted,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 12,
  },
  errorText: {
    fontFamily: fonts.bodyBold,
    fontSize: 12.5,
    color: '#c0405a',
    textAlign: 'center',
    marginTop: 12,
  },
  button: {
    width: 54,
    height: 54,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
