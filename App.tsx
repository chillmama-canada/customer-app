import { useEffect } from 'react';
import { NavigationContainer, createNavigationContainerRef } from '@react-navigation/native';
import { QueryClientProvider } from '@tanstack/react-query';
import { StatusBar } from 'expo-status-bar';
import * as ExpoSplashScreen from 'expo-splash-screen';
import { useFonts, Caprasimo_400Regular } from '@expo-google-fonts/caprasimo';
import {
  Figtree_400Regular,
  Figtree_600SemiBold,
  Figtree_700Bold,
  Figtree_800ExtraBold,
} from '@expo-google-fonts/figtree';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { AuthStack } from './navigation/AuthStack';
import { AppTabs } from './navigation/AppTabs';
import { SplashScreen } from './screens/SplashScreen';
import { queryClient } from './services/queryClient';
import { onNotificationTap } from './services/push';
import type { AppTabParamList } from './navigation/AppTabs';

const navigationRef = createNavigationContainerRef<AppTabParamList>();

ExpoSplashScreen.preventAutoHideAsync();

function RootNavigator() {
  const { status } = useAuth();
  // Design-reference typography (design-reference/.../README.md): Caprasimo
  // for headings/display, Figtree for body. SplashScreen itself doesn't use
  // them, so it's safe to keep showing while these load.
  const [fontsLoaded] = useFonts({
    Caprasimo_400Regular,
    Figtree_400Regular,
    Figtree_600SemiBold,
    Figtree_700Bold,
    Figtree_800ExtraBold,
  });

  // A tapped reminder continues the conversation in ChillChat (decided
  // 2026-12-13); ChatScreen picks up the new Butler notices when focused.
  useEffect(() => {
    if (status !== 'authenticated') return;
    return onNotificationTap(() => {
      const go = () => navigationRef.navigate('ChillChat', { screen: 'ChatHome' });
      if (navigationRef.isReady()) go();
      else setTimeout(go, 800);
    });
  }, [status]);

  if (status === 'loading' || !fontsLoaded) {
    return <SplashScreen />;
  }

  return (
    <NavigationContainer ref={navigationRef}>
      {status === 'authenticated' ? <AppTabs /> : <AuthStack />}
    </NavigationContainer>
  );
}

export default function App() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <QueryClientProvider client={queryClient}>
        <SafeAreaProvider>
          <AuthProvider>
            <RootNavigator />
          </AuthProvider>
          <StatusBar style="auto" />
        </SafeAreaProvider>
      </QueryClientProvider>
    </GestureHandlerRootView>
  );
}
