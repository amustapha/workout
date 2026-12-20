import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { WorkoutProvider } from '../src/state/workout-store';

export default function RootLayout() {
  return (
    <SafeAreaProvider>
      <WorkoutProvider>
        <StatusBar style="auto" />
        <Stack screenOptions={{ headerTitle: 'Workout' }}>
          <Stack.Screen name="index" options={{ headerTitle: 'Workout' }} />
          <Stack.Screen name="customize" options={{ headerTitle: 'Customize Plan' }} />
          <Stack.Screen
            name="onboarding"
            options={{ headerTitle: 'Setup', headerBackVisible: false }}
          />
          <Stack.Screen
            name="player"
            options={{ headerTitle: 'Session', headerBackVisible: false, gestureEnabled: false }}
          />
          <Stack.Screen
            name="emergency"
            options={{ headerTitle: 'Safety & Emergency', headerBackVisible: false }}
          />
        </Stack>
      </WorkoutProvider>
    </SafeAreaProvider>
  );
}
