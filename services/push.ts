// Push notifications via Firebase Cloud Messaging (OPEN-QUESTIONS.md, decided
// 2026-12-13). The phone's FCM token is registered with the backend, which
// sends booking reminders; tapping one opens ChillChat.
//
// Until the Firebase project file (google-services.json) is added to the app
// build, getting a token fails — that's expected and silently ignored, and
// reminders still appear in ChillChat itself.
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import * as SecureStore from 'expo-secure-store';
import { api } from './api';

const TOKEN_KEY = 'chillmama_push_token';
export const BUTLER_CHANNEL_ID = 'butler';

// Show reminders as a banner even while the app is open.
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export async function registerForPush(): Promise<boolean> {
  try {
    if (Platform.OS === 'android') {
      await Notifications.setNotificationChannelAsync(BUTLER_CHANNEL_ID, {
        name: 'Booking reminders',
        importance: Notifications.AndroidImportance.HIGH,
      });
    }
    const current = await Notifications.getPermissionsAsync();
    const granted = current.granted || (await Notifications.requestPermissionsAsync()).granted;
    if (!granted) return false;

    const { data: token } = await Notifications.getDevicePushTokenAsync();
    if (typeof token !== 'string' || !token) return false;
    await api.post('/api/mobile/devices', { token, platform: Platform.OS === 'ios' ? 'ios' : 'android' });
    await SecureStore.setItemAsync(TOKEN_KEY, token).catch(() => {});
    return true;
  } catch {
    // Firebase not configured in this build yet, no Play services, offline…
    return false;
  }
}

// On logout: stop sending this account's reminders to this phone.
export async function unregisterPush(): Promise<void> {
  const token = await SecureStore.getItemAsync(TOKEN_KEY).catch(() => null);
  if (!token) return;
  await api.delete('/api/mobile/devices', { data: { token } }).catch(() => {});
  await SecureStore.deleteItemAsync(TOKEN_KEY).catch(() => {});
}

// Calls `open` when the customer taps a notification (including the one that
// launched the app). Returns an unsubscribe function.
export function onNotificationTap(open: (data: Record<string, unknown>) => void): () => void {
  Notifications.getLastNotificationResponseAsync()
    .then((response) => {
      if (response) open(response.notification.request.content.data ?? {});
    })
    .catch(() => {});
  const sub = Notifications.addNotificationResponseReceivedListener((response) =>
    open(response.notification.request.content.data ?? {})
  );
  return () => sub.remove();
}
