import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../theme/colors';
import { fonts } from '../theme/typography';

// Providers are UI-only for now — there's no backend OAuth token-exchange
// endpoint yet (see WEBAPP-CHANGES-NEEDED.md). Swap handlePress for the real
// sign-in flow once that's wired up. Circle fills match the design
// reference's three pastel tiles (pink / lilac / mint), one per provider.
const PROVIDERS = [
  { key: 'google', label: 'Continue with Google', icon: 'logo-google', bg: colors.pastelPink },
  { key: 'apple', label: 'Continue with Apple', icon: 'logo-apple', bg: colors.lilac },
  { key: 'facebook', label: 'Continue with Facebook', icon: 'logo-facebook', bg: colors.mint },
] as const;

export function SsoButtons() {
  const handlePress = (label: string) => {
    Alert.alert('Coming soon', `${label} isn't available yet — use email and password for now.`);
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
            onPress={() => handlePress(provider.label)}
          >
            <Ionicons name={provider.icon} size={22} color={colors.line} />
          </Pressable>
        ))}
      </View>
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
