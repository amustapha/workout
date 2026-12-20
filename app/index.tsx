import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Redirect, useRouter } from 'expo-router';
import { IntensitySparkline } from '../src/components/IntensitySparkline';
import { COLORS } from '../src/components/onboarding/theme';
import { sampleCurveZones } from '../src/data';
import type { ScheduledOccurrence } from '../src/domain/types';
import { formatWeight } from '../src/domain/units';
import {
  addLocalDays,
  calculateSessionDurationSec,
  getEffectiveSafetyGuidance,
} from '../src/engine';
import { useWorkoutStore } from '../src/state/workout-store';

const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

export default function HomeScreen() {
  const router = useRouter();
  const { status, error, profile, safetyDecision, weekPlan, bootstrapRoute, resetAllData, refresh } =
    useWorkoutStore();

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

  const guidance = getEffectiveSafetyGuidance(safetyDecision, profile);
  const firstOccurrence = weekPlan?.occurrences[0];
  const firstMins = firstOccurrence
    ? Math.max(1, Math.round(calculateSessionDurationSec(firstOccurrence.blocks) / 60))
    : 0;
  const sparkZones = firstOccurrence
    ? sampleCurveZones(
        {
          shape: firstOccurrence.curvePreset,
          startZone: 1,
          peakZone: safetyDecision.maxZone,
          endZone: 1,
        },
        10,
      )
    : [];

  const byDate = new Map<string, ScheduledOccurrence[]>();
  for (const occ of weekPlan?.occurrences ?? []) {
    const existing = byDate.get(occ.localDate) ?? [];
    existing.push(occ);
    byDate.set(occ.localDate, existing);
  }

  const handleResetOnboarding = async () => {
    await resetAllData();
    router.replace('/onboarding');
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom', 'left', 'right']}>
      <ScrollView contentContainerStyle={styles.content} testID="home-screen">
        <View style={styles.topRow}>
          <View>
            <Text style={styles.title}>Today</Text>
            <Text style={styles.subtitle}>
              {safetyDecision.state === 'restricted'
                ? `Restricted plan · Max Z${safetyDecision.maxZone}`
                : `Week 1 · Tier T${profile.capacityTier}`}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push('/emergency')}
            style={styles.stopBtn}
            testID="home-emergency-btn"
          >
            <Text style={styles.stopBtnText}>Not feeling well</Text>
          </Pressable>
        </View>

        <View style={styles.todayCard} testID="home-today-card">
          <Text style={styles.cardEyebrow}>NEXT SESSION</Text>
          <Text style={styles.cardTitle}>
            {firstOccurrence ? `${firstMins} min · ${firstOccurrence.curvePreset.replace('_', ' ')}` : 'Rest day'}
          </Text>
          <Text style={styles.cardMeta}>
            {weekPlan ? `${weekPlan.occurrences.length} scheduled sessions this week` : 'No sessions scheduled'}
          </Text>
          {sparkZones.length > 0 ? (
            <View style={styles.sparkWrap}>
              <IntensitySparkline zones={sparkZones} width={260} height={54} />
            </View>
          ) : null}
        </View>

        {weekPlan ? (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>This week</Text>
            <View style={styles.weekStrip}>
              {DAY_NAMES.map((dayName, idx) => {
                const date = addLocalDays(weekPlan.weekStartDate, idx);
                const occs = byDate.get(date) ?? [];
                const active = occs.length > 0;
                return (
                  <View key={date} style={[styles.dayTile, active && styles.dayTileActive]}>
                    <Text style={[styles.dayName, active && styles.dayNameActive]}>{dayName}</Text>
                    <Text style={[styles.dayState, active && styles.dayStateActive]}>
                      {active ? `${occs.length}×` : 'Rest'}
                    </Text>
                  </View>
                );
              })}
            </View>
          </View>
        ) : null}

        {guidance.length > 0 ? (
          <View style={styles.guidanceCard} testID="home-safety-guidance">
            <Text style={styles.sectionTitle}>Active safety guardrails</Text>
            {guidance.map((line) => (
              <Text key={line} style={styles.guidanceLine}>
                • {line}
              </Text>
            ))}
          </View>
        ) : null}

        {profile.displayWeight ? (
          <View style={styles.weightRow} testID="home-weight-display">
            <Text style={styles.cardMeta}>
              Recorded weight: {formatWeight(profile.weightKg, profile.preferredUnit)}
            </Text>
          </View>
        ) : null}

        <Pressable
          accessibilityRole="button"
          onPress={() => void handleResetOnboarding()}
          style={styles.secondaryBtn}
          testID="home-rerun-onboarding-btn"
        >
          <Text style={styles.secondaryBtnText}>Re-run onboarding &amp; safety screen</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  center: {
    flex: 1,
    backgroundColor: COLORS.bg,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 12,
  },
  loadingText: {
    fontSize: 15,
    color: COLORS.textSecondary,
  },
  content: {
    padding: 20,
    gap: 16,
    maxWidth: 680,
    width: '100%',
    alignSelf: 'center',
  },
  topRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    color: COLORS.text,
  },
  subtitle: {
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  stopBtn: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: COLORS.emergencyRed,
    backgroundColor: COLORS.emergencyBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stopBtnText: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.emergencyRed,
  },
  todayCard: {
    padding: 18,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    backgroundColor: COLORS.surface,
    gap: 6,
  },
  cardEyebrow: {
    fontSize: 11,
    fontWeight: '800',
    letterSpacing: 0.8,
    color: COLORS.primaryBorder,
  },
  cardTitle: {
    fontSize: 20,
    fontWeight: '700',
    color: COLORS.text,
  },
  cardMeta: {
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  sparkWrap: {
    marginTop: 8,
  },
  section: {
    gap: 8,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: COLORS.text,
  },
  weekStrip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  dayTile: {
    minWidth: 42,
    flexGrow: 1,
    paddingVertical: 10,
    paddingHorizontal: 6,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    backgroundColor: COLORS.surfaceMuted,
    alignItems: 'center',
    gap: 4,
  },
  dayTileActive: {
    borderColor: COLORS.primaryBorder,
    backgroundColor: COLORS.primarySoft,
  },
  dayName: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textMuted,
  },
  dayNameActive: {
    color: COLORS.primary,
  },
  dayState: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  dayStateActive: {
    color: COLORS.text,
  },
  guidanceCard: {
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    backgroundColor: COLORS.primarySoft,
    gap: 6,
  },
  guidanceLine: {
    fontSize: 13,
    lineHeight: 19,
    color: COLORS.text,
  },
  weightRow: {
    paddingHorizontal: 4,
  },
  primaryBtn: {
    minHeight: 48,
    paddingHorizontal: 20,
    borderRadius: 10,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryBtnText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  secondaryBtn: {
    minHeight: 48,
    paddingHorizontal: 16,
    borderRadius: 10,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  secondaryBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: COLORS.text,
  },
});
