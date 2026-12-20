import { useMemo, useRef, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Redirect, useRouter } from 'expo-router';
import { ExerciseDetailModal } from '../src/components/ExerciseDetailModal';
import { BlockSwapList } from '../src/components/customize/BlockSwapList';
import { IntensityCurvePicker } from '../src/components/customize/IntensityCurvePicker';
import { MuscleBalanceMiniMap } from '../src/components/customize/MuscleBalanceMiniMap';
import { SnackNotificationsPanel } from '../src/components/customize/SnackNotificationsPanel';
import { WeeklyCalendarBoard } from '../src/components/customize/WeeklyCalendarBoard';
import { COLORS } from '../src/components/onboarding/theme';
import type { ScheduledOccurrence, TimeWindow, WeekPlan } from '../src/domain/types';
import {
  addLocalDays,
  applyCalendarGuardrailFix,
  applyIntensityCurvePreset,
  computeWeeklyMuscleBalance,
  evaluateWeekGuardrails,
  rescheduleOccurrenceDay,
  revertSwap,
  swapExerciseVariant,
  toggleOccurrenceSkipped,
  updateOccurrenceTimeWindow,
  type CalendarGuardrail,
  type SwapResult,
  type VariantSwapReason,
  type VisualCurveShape,
} from '../src/engine';
import { useWorkoutStore } from '../src/state/workout-store';

export default function CustomizePlanScreen() {
  const router = useRouter();
  const {
    status,
    profile,
    safetyDecision,
    weekPlan,
    bootstrapRoute,
    updateWeekPlan,
    updateOccurrence,
  } = useWorkoutStore();

  const initialPlanRef = useRef<WeekPlan | null>(null);
  if (weekPlan && !initialPlanRef.current) {
    initialPlanRef.current = weekPlan;
  }

  const [selectedOccId, setSelectedOccId] = useState<string | null>(null);
  const [hasEditedPlan, setHasEditedPlan] = useState(false);
  const [lastSwap, setLastSwap] = useState<SwapResult | null>(null);
  const [detailVariantId, setDetailVariantId] = useState<string | null>(null);

  const weekDates = useMemo(
    () => (weekPlan ? Array.from({ length: 7 }, (_, i) => addLocalDays(weekPlan.weekStartDate, i)) : []),
    [weekPlan],
  );

  const guardrails = useMemo(() => {
    if (!weekPlan || !profile || !safetyDecision) return [];
    return evaluateWeekGuardrails(weekPlan, profile, safetyDecision);
  }, [profile, safetyDecision, weekPlan]);

  const balance = useMemo(() => {
    if (!weekPlan) return null;
    return computeWeeklyMuscleBalance(weekPlan);
  }, [weekPlan]);

  if (status === 'loading') {
    return (
      <SafeAreaView style={styles.center} edges={['top', 'bottom', 'left', 'right']}>
        <ActivityIndicator size="large" color={COLORS.primary} />
        <Text style={styles.subtitle}>Loading customize view...</Text>
      </SafeAreaView>
    );
  }

  if (bootstrapRoute !== '/') {
    return <Redirect href={bootstrapRoute} />;
  }

  if (!profile || !safetyDecision || !weekPlan || !balance) {
    return <Redirect href="/" />;
  }

  const activeSelectedId =
    selectedOccId && weekPlan.occurrences.some((o) => o.id === selectedOccId)
      ? selectedOccId
      : (weekPlan.occurrences[0]?.id ?? null);
  const selectedOcc: ScheduledOccurrence | undefined = weekPlan.occurrences.find(
    (o) => o.id === activeSelectedId,
  );

  const handleMoveDay = (occurrenceId: string, targetLocalDate: string) => {
    const result = rescheduleOccurrenceDay(
      weekPlan,
      occurrenceId,
      targetLocalDate,
      profile,
      safetyDecision,
    );
    setHasEditedPlan(true);
    setLastSwap(null);
    void updateWeekPlan(result.weekPlan);
  };

  const handleChangeTimeWindow = (occurrenceId: string, timeWindow: TimeWindow) => {
    const result = updateOccurrenceTimeWindow(
      weekPlan,
      occurrenceId,
      timeWindow,
      profile,
      safetyDecision,
    );
    setHasEditedPlan(true);
    void updateWeekPlan(result.weekPlan);
  };

  const handleToggleSkip = (occurrenceId: string) => {
    const result = toggleOccurrenceSkipped(weekPlan, occurrenceId, profile, safetyDecision);
    setHasEditedPlan(true);
    void updateWeekPlan(result.weekPlan);
  };

  const handleApplyGuardrailFix = (guardrail: CalendarGuardrail) => {
    const result = applyCalendarGuardrailFix(weekPlan, guardrail, profile, safetyDecision);
    setHasEditedPlan(true);
    void updateWeekPlan(result.weekPlan);
  };

  const handleSelectCurve = (shape: VisualCurveShape) => {
    if (!selectedOcc) return;
    const updated = applyIntensityCurvePreset(selectedOcc, shape, profile, safetyDecision);
    setHasEditedPlan(true);
    void updateOccurrence(updated);
  };

  const handleResetPlan = () => {
    if (!initialPlanRef.current) return;
    setHasEditedPlan(false);
    setLastSwap(null);
    void updateWeekPlan(initialPlanRef.current);
  };

  const handleSwapStation = (stationIndex: number, reason: VariantSwapReason) => {
    if (!selectedOcc) return;
    const result = swapExerciseVariant(selectedOcc, stationIndex, reason, profile, safetyDecision);
    setLastSwap(result);
    setHasEditedPlan(true);
    void updateOccurrence(result.occurrence);
  };

  const handleUndoSwap = () => {
    if (!lastSwap) return;
    const restored = revertSwap(lastSwap);
    setLastSwap(null);
    void updateOccurrence(restored);
  };

  return (
    <SafeAreaView style={styles.safe} edges={['bottom', 'left', 'right']}>
      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        testID="customize-screen"
      >
        <View style={styles.topHeader}>
          <View style={styles.titleWrap}>
            <Text style={styles.title}>Shape Your Week</Text>
            <Text style={styles.subtitle}>
              Layer 2 Customize · Safety ceiling Z{safetyDecision.maxZone} · Impact ≤{safetyDecision.maxImpactTier}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.back()}
            style={styles.doneBtn}
            testID="customize-done-btn"
          >
            <Text style={styles.doneBtnText}>Done</Text>
          </Pressable>
        </View>

        <MuscleBalanceMiniMap
          balance={balance}
          targetActiveAerobicMin={weekPlan.targetActiveAerobicMin}
        />

        <WeeklyCalendarBoard
          weekDates={weekDates}
          occurrences={weekPlan.occurrences}
          profile={profile}
          selectedOccurrenceId={activeSelectedId}
          guardrails={guardrails}
          onSelectOccurrence={(id) => {
            setSelectedOccId(id);
            setLastSwap(null);
          }}
          onMoveDay={handleMoveDay}
          onChangeTimeWindow={handleChangeTimeWindow}
          onToggleSkip={handleToggleSkip}
          onApplyGuardrailFix={handleApplyGuardrailFix}
        />

        {selectedOcc ? (
          <>
            <IntensityCurvePicker
              occurrence={selectedOcc}
              profile={profile}
              safety={safetyDecision}
              canReset={hasEditedPlan}
              onSelectCurve={handleSelectCurve}
              onReset={handleResetPlan}
            />

            <BlockSwapList
              occurrence={selectedOcc}
              swapMessage={lastSwap?.provenance.summary}
              canUndoSwap={lastSwap !== null}
              onSwapStation={handleSwapStation}
              onUndoSwap={handleUndoSwap}
              onOpenDetail={(variantId) => setDetailVariantId(variantId)}
            />
          </>
        ) : null}

        <SnackNotificationsPanel profile={profile} safety={safetyDecision} />
      </ScrollView>

      <ExerciseDetailModal
        variantId={detailVariantId}
        visible={detailVariantId !== null}
        onClose={() => setDetailVariantId(null)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  center: {
    flex: 1,
    backgroundColor: COLORS.bg,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 12,
  },
  content: { padding: 20, gap: 16, maxWidth: 680, width: '100%', alignSelf: 'center' },
  topHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  titleWrap: { flex: 1, gap: 2 },
  title: { fontSize: 24, fontWeight: '800', color: COLORS.text },
  subtitle: { fontSize: 13, color: COLORS.textSecondary },
  doneBtn: {
    minHeight: 40,
    paddingHorizontal: 16,
    borderRadius: 10,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  doneBtnText: { fontSize: 14, fontWeight: '700', color: '#FFFFFF' },
});
