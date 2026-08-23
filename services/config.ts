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
