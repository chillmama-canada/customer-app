import { Image, Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { AuthStackParamList } from '../navigation/AuthStack';
import { colors } from '../theme/colors';
import { fonts } from '../theme/typography';

type Props = NativeStackScreenProps<AuthStackParamList, 'Auth'>;

export function AuthScreen({ navigation }: Props) {
  return (
    <SafeAreaView style={styles.safeArea}>
      <View style={styles.container}>
        <View style={styles.brandCircle}>
          <Image source={require('../assets/mascot.png')} style={styles.brandImage} resizeMode="contain" />
        </View>
        <Text style={styles.wordmark}>
          <Text style={styles.wordmarkInk}>Chill</Text>
          <Text style={styles.wordmarkBrand}>mama</Text>
        </Text>
        <Text style={styles.subtitle}>Log in or create an account to get started.</Text>

        <View style={styles.actions}>
          <Pressable
            testID="auth-login-button"
            style={styles.primaryButton}
            onPress={() => navigation.navigate('Login')}
          >
            <Text style={styles.primaryButtonText}>Log in</Text>
          </Pressable>
          <Pressable
            testID="auth-register-button"
            style={styles.secondaryButton}
            onPress={() => navigation.navigate('Register')}
          >
            <Text style={styles.secondaryButtonText}>Create account</Text>
          </Pressable>
        </View>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: colors.screenBg,
  },
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  brandCircle: {
    width: 96,
    height: 96,
    borderRadius: 999,
    backgroundColor: colors.brand,
    borderWidth: 1.5,
    borderColor: colors.line,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  brandImage: {
    width: 96,
    height: 96,
  },
  wordmark: {
    marginTop: 16,
    fontFamily: fonts.heading,
    fontSize: 24,
  },
  wordmarkInk: {
    color: colors.line,
  },
  wordmarkBrand: {
    color: colors.brand,
  },
  subtitle: {
    marginTop: 8,
    fontFamily: fonts.bodyRegular,
    fontSize: 14,
    color: colors.muted,
    textAlign: 'center',
  },
  actions: {
    marginTop: 32,
    width: '100%',
  },
  primaryButton: {
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: colors.line,
    backgroundColor: colors.brand,
    paddingVertical: 14,
    alignItems: 'center',
  },
  primaryButtonText: {
    fontFamily: fonts.heading,
    fontSize: 16,
    color: colors.box,
  },
  secondaryButton: {
    marginTop: 12,
    borderWidth: 1.5,
    borderColor: colors.line,
    borderRadius: 999,
    paddingVertical: 14,
    alignItems: 'center',
    backgroundColor: colors.box,
  },
  secondaryButtonText: {
    fontFamily: fonts.heading,
    fontSize: 16,
    color: colors.line,
  },
});
