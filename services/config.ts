import { Platform } from 'react-native';

// Android emulator can't reach the host machine via localhost — 10.0.2.2 is
// the documented alias for it. Physical devices need EXPO_PUBLIC_API_URL set
// to the dev machine's LAN IP.
const DEV_DEFAULT = Platform.OS === 'android' ? 'http://10.0.2.2:3001' : 'http://localhost:3001';

export const API_BASE_URL = process.env.EXPO_PUBLIC_API_URL ?? DEV_DEFAULT;

// Printed once on startup so a real device's Metro log always shows exactly
// which backend it's pointed at — the #1 thing to check when auth requests
// fail with no other explanation.
console.log('[config] API_BASE_URL =', API_BASE_URL);

// Google sign-in: the *Web application* OAuth client ID ("Chillmama Customer
// App (Server)" in Google Cloud). The app asks Google for an ID token issued
// to this client, and the backend only accepts tokens for it (env
// GOOGLE_CLIENT_IDS). Not a secret. The separate Android client ID is never
// referenced in code; Google matches it by package name + signing SHA-1.
export const GOOGLE_WEB_CLIENT_ID =
  process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ??
  '9416682934-8i1u027r1lknef0od490t4ohn249s64i.apps.googleusercontent.com';
