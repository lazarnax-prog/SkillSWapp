import { useEffect } from 'react';
import { Stack, router, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { QueryClientProvider } from '@tanstack/react-query';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as SplashScreen from 'expo-splash-screen';
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  useFonts,
} from '@expo-google-fonts/inter';
import { colors } from '../theme';
import { queryClient } from '../lib/query';
import { ToastProvider } from '../components/ui';
import { useAuth } from '../store/auth';

void SplashScreen.preventAutoHideAsync().catch(() => undefined);

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Inter_400Regular,
    Inter_500Medium,
    Inter_600SemiBold,
    Inter_700Bold,
  });

  const hydrated = useAuth((state) => state.hydrated);
  const user = useAuth((state) => state.user);
  const hydrate = useAuth((state) => state.hydrate);
  const segments = useSegments() as string[];

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  useEffect(() => {
    if (!fontsLoaded && !fontError) return;
    void SplashScreen.hideAsync().catch(() => undefined);
  }, [fontsLoaded, fontError]);

  useEffect(() => {
    if (!hydrated) return;

    const root = segments[0];
    const inAuth = root === '(auth)';
    const inOnboarding = inAuth && segments[1] === 'competences';
    const needsOnboarding = Boolean(user && user.skills.length === 0);

    if (!user && !inAuth) {
      router.replace('/bienvenue');
      return;
    }
    if (user && needsOnboarding && !inOnboarding) {
      router.replace('/competences');
      return;
    }
    if (user && !needsOnboarding && inAuth) {
      router.replace('/');
    }
  }, [hydrated, user, segments]);

  if (!fontsLoaded && !fontError) return null;

  return (
    <QueryClientProvider client={queryClient}>
      <SafeAreaProvider>
        <ToastProvider>
          <StatusBar style="dark" />
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: colors.surface },
              animation: 'slide_from_right',
            }}
          >
            <Stack.Screen name="(auth)" options={{ animation: 'fade' }} />
            <Stack.Screen name="(tabs)" options={{ animation: 'fade' }} />
            <Stack.Screen
              name="session/[id]"
              options={{ animation: 'slide_from_bottom', gestureEnabled: false }}
            />
            <Stack.Screen name="sos/nouveau" options={{ presentation: 'modal' }} />
          </Stack>
        </ToastProvider>
      </SafeAreaProvider>
    </QueryClientProvider>
  );
}
