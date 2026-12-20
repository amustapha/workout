import { useMemo, useRef, useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Redirect } from 'expo-router';
import { ExerciseDetailModal } from '../../src/components/ExerciseDetailModal';
import { BlockSwapList } from '../../src/components/customize/BlockSwapList';
import { IntensityCurvePicker } from '../../src/components/customize/IntensityCurvePicker';
import { MuscleBalanceMiniMap } from '../../src/components/customize/MuscleBalanceMiniMap';
import { SnackNotificationsPanel } from '../../src/components/customize/SnackNotificationsPanel';
import { WeeklyCalendarBoard } from '../../src/components/customize/WeeklyCalendarBoard';
import { zoneWord } from '../../src/components/effort-helpers';
import { AppText, FadeIn, Pill, Screen } from '../../src/components/ui';
import type { ScheduledOccurrence, TimeWindow, WeekPlan } from '../../src/domain/types';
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
} from '../../src/engine';
import { useWorkoutStore } from '../../src/state/workout-store';
import { useTheme } from '../../src/theme';

export default function CustomizePlanScreen() {
  const t = useTheme();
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
      <SafeAreaView style={[styles.center, { backgroundColor: t.colors.bg }]} edges={['top', 'bottom', 'left', 'right']}>
        <ActivityIndicator size="large" color={t.colors.primary} />
        <AppText color="textMuted">Loading your week…</AppText>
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
    const result = rescheduleOccurrenceDay(weekPlan, occurrenceId, targetLocalDate, profile, safetyDecision);
    setHasEditedPlan(true);
    setLastSwap(null);
    void updateWeekPlan(result.weekPlan);
  };

  const handleChangeTimeWindow = (occurrenceId: string, timeWindow: TimeWindow) => {
    const result = updateOccurrenceTimeWindow(weekPlan, occurrenceId, timeWindow, profile, safetyDecision);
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
    <View style={[styles.flex, { backgroundColor: t.colors.bg }]}>
      <Screen testID="customize-screen">
        <FadeIn>
          <View style={styles.header}>
            <AppText variant="title" accessibilityRole="header">
              Shape your week
            </AppText>
            <AppText color="textMuted">Move days, pick how each session feels, and swap moves — safely.</AppText>
            <View style={styles.pills}>
              <Pill icon="shield" tone="primary" label={`Effort up to ${zoneWord(safetyDecision.maxZone).toLowerCase()}`} />
              <Pill icon="shield" tone="primary" label={`Impact level ${safetyDecision.maxImpactTier} max`} />
            </View>
          </View>
        </FadeIn>

        <FadeIn delay={60}>
          <MuscleBalanceMiniMap balance={balance} targetActiveAerobicMin={weekPlan.targetActiveAerobicMin} />
        </FadeIn>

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
      </Screen>

      <ExerciseDetailModal
        variantId={detailVariantId}
        visible={detailVariantId !== null}
        onClose={() => setDetailVariantId(null)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, gap: 12 },
  header: { gap: 6 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: 4 },
});
