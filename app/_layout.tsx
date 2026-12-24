import { useEffect, useMemo, useRef } from 'react';
import { Platform, View } from 'react-native';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider, usePathname, useRouter, type Theme as NavTheme } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useFonts } from 'expo-font';
import { Nunito_500Medium } from '@expo-google-fonts/nunito/500Medium';
import { Nunito_600SemiBold } from '@expo-google-fonts/nunito/600SemiBold';
import { Nunito_700Bold } from '@expo-google-fonts/nunito/700Bold';
import { Nunito_800ExtraBold } from '@expo-google-fonts/nunito/800ExtraBold';
import { Nunito_900Black } from '@expo-google-fonts/nunito/900Black';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { WorkoutProvider } from '../src/state/workout-store';
import { AppThemeProvider, useTheme } from '../src/theme';
import {
  ALARM_ACTION_SNOOZE,
  DEFAULT_SNOOZE_MIN,
  armAlarmSession,
  isAlarmData,
  snoozeAlarmReminder,
} from '../src/services/notifications';

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Nunito_500Medium,
    Nunito_600SemiBold,
    Nunito_700Bold,
    Nunito_800ExtraBold,
    Nunito_900Black,
  });

  return (
    <SafeAreaProvider>
      <AppThemeProvider>
        <ThemedApp ready={fontsLoaded || Boolean(fontError)} />
      </AppThemeProvider>
    </SafeAreaProvider>
  );
}

function ThemedApp({ ready }: { ready: boolean }) {
  const t = useTheme();
  const navTheme = useMemo<NavTheme>(() => {
    const base = t.isDark ? DarkTheme : DefaultTheme;
    return {
      ...base,
      colors: {
        ...base.colors,
        primary: t.colors.primary,
        background: t.colors.bg,
        card: t.colors.surface,
        text: t.colors.text,
        border: t.colors.border,
      },
    };
  }, [t]);

  useAlarmNotificationRouting();

  if (!ready) {
    return <View style={{ flex: 1, backgroundColor: t.colors.bg }} />;
  }

  return (
    <ThemeProvider value={navTheme}>
      <WorkoutProvider>
        <StatusBar style={t.isDark ? 'light' : 'dark'} />
        <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: t.colors.bg }, animation: 'fade' }}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen name="onboarding" options={{ gestureEnabled: false }} />
          <Stack.Screen name="player" options={{ gestureEnabled: false, animation: 'slide_from_bottom' }} />
          <Stack.Screen name="emergency" options={{ gestureEnabled: false }} />
          <Stack.Screen name="alarm" options={{ presentation: 'fullScreenModal', gestureEnabled: false, animation: 'fade' }} />
        </Stack>
      </WorkoutProvider>
    </ThemeProvider>
  );
}

function useAlarmNotificationRouting() {
  const router = useRouter();
  const pathname = usePathname();
  const pathRef = useRef(pathname);
  pathRef.current = pathname;
  useEffect(() => {
    if (Platform.OS === 'web') return undefined;
    let cleanup: (() => void) | undefined;
    let cancelled = false;
    void import('expo-notifications')
      .then((Notifications) => {
        if (cancelled) return;
        const openAlarm = () => {
          armAlarmSession('notification');
          if (pathRef.current !== '/alarm') router.push('/alarm');
        };
        void Notifications.getLastNotificationResponseAsync().then((last) => {
          if (cancelled || !last) return;
          if (!isAlarmData(last.notification.request.content.data)) return;
          if (last.actionIdentifier === ALARM_ACTION_SNOOZE) return;
          openAlarm();
        }).catch(() => undefined);
        const received = Notifications.addNotificationReceivedListener((n) => {
          if (isAlarmData(n.request.content.data)) openAlarm();
        });
        const response = Notifications.addNotificationResponseReceivedListener((r) => {
          if (!isAlarmData(r.notification.request.content.data)) return;
          if (r.actionIdentifier === ALARM_ACTION_SNOOZE) {
            void snoozeAlarmReminder(DEFAULT_SNOOZE_MIN);
            return;
          }
          openAlarm();
        });
        cleanup = () => {
          received.remove();
          response.remove();
        };
      })
      .catch(() => undefined);
    return () => {
      cancelled = true;
      cleanup?.();
    };
  }, [router]);
}
