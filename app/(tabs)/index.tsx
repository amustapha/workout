import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Redirect, useRouter } from 'expo-router';
import { HomeContent } from '../../src/components/home/HomeContent';
import { AppText, Button } from '../../src/components/ui';
import { useWorkoutStore } from '../../src/state/workout-store';
import { useTheme } from '../../src/theme';

export default function HomeScreen() {
  const router = useRouter();
  const t = useTheme();
  const {
    status,
    error,
    profile,
    safetyDecision,
    weekPlan,
    sessionResults,
    bootstrapRoute,
    resetAllData,
    refresh,
    updateOccurrence,
  } = useWorkoutStore();

  if (status === 'loading') {
    return (
      <SafeAreaView style={[styles.center, { backgroundColor: t.colors.bg }]} edges={['top', 'bottom', 'left', 'right']}>
        <ActivityIndicator size="large" color={t.colors.primary} />
        <AppText color="textMuted">Warming up your plan…</AppText>
      </SafeAreaView>
    );
  }

  if (status === 'error') {
    return (
      <SafeAreaView style={[styles.center, { backgroundColor: t.colors.bg }]} edges={['top', 'bottom', 'left', 'right']}>
        <AppText variant="title" align="center">
          We couldn&apos;t load your plan
        </AppText>
        <AppText color="textMuted" align="center">
          {error ?? 'Unknown storage error.'}
        </AppText>
        <View style={styles.retry}>
          <Button label="Try again" icon="restart" onPress={() => void refresh()} />
        </View>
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
      sessionResults={sessionResults}
      updateOccurrence={updateOccurrence}
      onEmergency={() => router.push('/emergency')}
      onRerunOnboarding={() => void handleResetOnboarding()}
    />
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 },
  retry: { marginTop: 8 },
});
