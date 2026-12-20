import { ActivityIndicator, Pressable, StyleSheet, Text } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Redirect, useRouter } from 'expo-router';
import { HomeContent } from '../src/components/home/HomeContent';
import { COLORS } from '../src/components/onboarding/theme';
import { useWorkoutStore } from '../src/state/workout-store';

export default function HomeScreen() {
  const router = useRouter();
  const {
    status,
    error,
    profile,
    safetyDecision,
    weekPlan,
    bootstrapRoute,
    resetAllData,
    refresh,
    updateOccurrence,
  } = useWorkoutStore();

  if (status === 'loading') {
    return (
      <SafeAreaView style={styles.center} edges={['top', 'bottom', 'left', 'right']}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={styles.loadingText}>Loading your plan...</Text>
      </SafeAreaView>
    );
  }

  if (status === 'error') {
    return (
      <SafeAreaView style={styles.center} edges={['top', 'bottom', 'left', 'right']}>
        <Text style={styles.title}>Could not load local data</Text>
        <Text style={styles.subtitle}>{error ?? 'Unknown storage error.'}</Text>
        <Pressable
          accessibilityRole="button"
          onPress={() => void refresh()}
          style={styles.primaryBtn}
        >
          <Text style={styles.primaryBtnText}>Try again</Text>
        </Pressable>
      </SafeAreaView>
    );
  }

  if (bootstrapRoute !== '/') {
    return <Redirect href={bootstrapRoute} />;
  }

  if (!profile || !safetyDecision) {
    return <Redirect href="/onboarding" />;
  }

  const handleResetOnboarding = async () => {
    await resetAllData();
    router.replace('/onboarding');
  };

  return (
    <HomeContent
      profile={profile}
      safetyDecision={safetyDecision}
      weekPlan={weekPlan}
      updateOccurrence={updateOccurrence}
      onEmergency={() => router.push('/emergency')}
      onRerunOnboarding={() => void handleResetOnboarding()}
    />
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    backgroundColor: COLORS.bg,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 12,
  },
  loadingText: { fontSize: 15, color: COLORS.textSecondary },
  title: { fontSize: 28, fontWeight: '800', color: COLORS.text },
  subtitle: { fontSize: 14, color: COLORS.textSecondary },
  primaryBtn: {
    minHeight: 48,
    paddingHorizontal: 20,
    borderRadius: 10,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: { fontSize: 15, fontWeight: '700', color: '#FFFFFF' },
});
