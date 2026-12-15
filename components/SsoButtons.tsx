import { useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Path } from 'react-native-svg';
import { colors } from '../theme/colors';
import { fonts } from '../theme/typography';
import { useAuth } from '../contexts/AuthContext';
import { oauthSignIn, AuthApiError } from '../services/authApi';
import { saveTokens } from '../services/tokenStorage';
import { signInWithGoogle, GoogleSignInError } from '../services/googleSignIn';

// Full-width "Continue with …" buttons in each provider's own colours.
// Google is live (POST /api/mobile/auth/oauth). Apple and Facebook are shown
// (so customers know they're coming) but marked "Soon" until their developer
// accounts exist — the backend already supports them.
type ProviderKey = 'google' | 'apple' | 'facebook';

const PROVIDERS: {
  key: ProviderKey;
  label: string;
  name: string;
  live: boolean;
  bg: string;
  fg: string;
}[] = [
  { key: 'google', label: 'Continue with Google', name: 'Google', live: true, bg: '#FFFFFF', fg: colors.line },
  { key: 'apple', label: 'Continue with Apple', name: 'Apple', live: false, bg: '#000000', fg: '#FFFFFF' },
  { key: 'facebook', label: 'Continue with Facebook', name: 'Facebook', live: false, bg: '#1877F2', fg: '#FFFFFF' },
];

function GoogleLogo({ size = 20 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 48 48">
      <Path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <Path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <Path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <Path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </Svg>
  );
}

interface Props {
  // Where the "or" divider goes: 'above' when the buttons follow an email
  // form (Login/Register), 'below' when they come first (welcome screen).
  divider?: 'above' | 'below' | 'none';
}

export function SsoButtons({ divider = 'above' }: Props) {
  const { signIn } = useAuth();
  const [busy, setBusy] = useState<ProviderKey | null>(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const handleGoogle = async () => {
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

  const handlePress = (provider: (typeof PROVIDERS)[number]) => {
    if (busy) return;
    setError('');
    setNotice('');
    if (provider.live) {
      handleGoogle();
      return;
    }
    setNotice(`${provider.name} sign-in is coming soon. Use Google or your email for now.`);
  };

  const dividerRow = (
    <View style={styles.dividerRow}>
      <View style={styles.dividerLine} />
      <Text style={styles.dividerText}>or</Text>
      <View style={styles.dividerLine} />
    </View>
  );

  return (
    <View>
      {divider === 'above' ? dividerRow : null}

      <View style={styles.stack}>
        {PROVIDERS.map((provider) => (
          <Pressable
            key={provider.key}
            testID={`sso-${provider.key}-button`}
            accessibilityRole="button"
            accessibilityLabel={provider.live ? provider.label : `${provider.label} (coming soon)`}
            style={({ pressed }) => [
              styles.button,
              { backgroundColor: provider.bg },
              !provider.live && styles.buttonSoon,
              pressed && styles.buttonPressed,
            ]}
            onPress={() => handlePress(provider)}
            disabled={busy !== null}
          >
            <View style={styles.iconSlot}>
              {busy === provider.key ? (
                <ActivityIndicator color={provider.fg} />
              ) : provider.key === 'google' ? (
                <GoogleLogo />
              ) : (
                <Ionicons
                  name={provider.key === 'apple' ? 'logo-apple' : 'logo-facebook'}
                  size={21}
                  color={provider.fg}
                />
              )}
            </View>
            <Text style={[styles.buttonText, { color: provider.fg }]} numberOfLines={1}>
              {provider.label}
            </Text>
            <View style={styles.iconSlot}>
              {!provider.live ? (
                <View style={styles.soonPill}>
                  <Text style={styles.soonText}>Soon</Text>
                </View>
              ) : null}
            </View>
          </Pressable>
        ))}
      </View>

      {error ? (
        <Text testID="sso-error" style={styles.errorText}>
          {error}
        </Text>
      ) : null}
      {notice ? (
        <Text testID="sso-notice" style={styles.noticeText}>
          {notice}
        </Text>
      ) : null}

      {divider === 'below' ? dividerRow : null}
    </View>
  );
}

const styles = StyleSheet.create({
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginVertical: 16,
  },
  dividerLine: {
    flex: 1,
    height: 1.5,
    backgroundColor: colors.line,
    opacity: 0.18,
  },
  dividerText: {
    fontFamily: fonts.bodyBold,
    fontSize: 12,
    color: colors.muted,
  },
  stack: {
    gap: 10,
  },
  button: {
    height: 50,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: colors.line,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
  },
  buttonSoon: {
    opacity: 0.6,
  },
  buttonPressed: {
    opacity: 0.8,
  },
  // Equal-width slots either side keep the label centred on the button.
  iconSlot: {
    width: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonText: {
    flex: 1,
    textAlign: 'center',
    fontFamily: fonts.bodyExtraBold,
    fontSize: 15,
  },
  soonPill: {
    backgroundColor: 'rgba(255,255,255,0.25)',
    borderRadius: 999,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  soonText: {
    fontFamily: fonts.bodyExtraBold,
    fontSize: 10,
    color: '#FFFFFF',
  },
  errorText: {
    fontFamily: fonts.bodyBold,
    fontSize: 13,
    color: '#c0405a',
    textAlign: 'center',
    marginTop: 12,
  },
  noticeText: {
    fontFamily: fonts.bodyBold,
    fontSize: 13,
    color: colors.muted,
    textAlign: 'center',
    marginTop: 12,
  },
});
