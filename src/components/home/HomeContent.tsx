import { useMemo, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import type { SafetyDecision, ScheduledOccurrence, UserProfile, WeekPlan } from '../../domain/types';
import { formatWeight } from '../../domain/units';
import {
  addLocalDays,
  applySwapChip,
  getEffectiveSafetyGuidance,
  swapExerciseVariant,
  type SwapChip,
  type VariantSwapReason,
} from '../../engine';
import { ExerciseDetailModal } from '../ExerciseDetailModal';
import { COLORS } from '../onboarding/theme';
import {
  describeOccurrence,
  isSnackMode,
  listStations,
  occurrenceZones,
  safetyBadges,
  snackProgress,
  todayLocalDate,
  type StationRef,
} from './home-helpers';
import { SnackRing } from './SnackRing';
import { SwapChips, type ChipGroupKey, type ChipSelection } from './SwapChips';
import { TodayCard } from './TodayCard';
import { WeekStrip } from './WeekStrip';

export interface HomeContentProps {
  profile: UserProfile;
  safetyDecision: SafetyDecision;
  weekPlan: WeekPlan | null;
  updateOccurrence: (occ: ScheduledOccurrence) => Promise<void>;
  onEmergency: () => void;
  onRerunOnboarding: () => void;
}

export function HomeContent({
  profile,
  safetyDecision,
  weekPlan,
  updateOccurrence,
  onEmergency,
  onRerunOnboarding,
}: HomeContentProps) {
  const router = useRouter();
  const today = todayLocalDate();
  const [selectedDate, setSelectedDate] = useState(today);
  const [selection, setSelection] = useState<ChipSelection>({});
  const [advisory, setAdvisory] = useState<string | undefined>();
  const [detail, setDetail] = useState<StationRef | null>(null);
  const [detailMessage, setDetailMessage] = useState<string | undefined>();
  const baselines = useRef(new Map<string, ScheduledOccurrence>());

  const byDate = useMemo(() => {
    const map = new Map<string, ScheduledOccurrence[]>();
    for (const occ of weekPlan?.occurrences ?? []) {
      const list = map.get(occ.localDate) ?? [];
      list.push(occ);
      map.set(occ.localDate, list);
    }
    return map;
  }, [weekPlan]);

  const weekDates = weekPlan ? Array.from({ length: 7 }, (_, i) => addLocalDays(weekPlan.weekStartDate, i)) : [];
  const dayOccs = byDate.get(selectedDate) ?? [];
  const snackMode = isSnackMode(profile, byDate.get(today) ?? []);
  const snacks = snackProgress(byDate.get(today) ?? []);
  const selectedOcc = dayOccs.find((o) => o.slotGroupId && o.state !== 'completed') ?? dayOccs[0];
  const guidance = getEffectiveSafetyGuidance(safetyDecision, profile);
  const badges = safetyBadges(safetyDecision, weekPlan?.uncoveredMovementGaps ?? []);
  const isToday = selectedDate === today;
  const canReset = Boolean(selectedOcc && baselines.current.has(selectedOcc.id));

  const selectDate = (date: string) => {
    setSelectedDate(date);
    setSelection({});
    setAdvisory(undefined);
  };

  const handleChip = async (key: ChipGroupKey, optionId: string, chip: SwapChip) => {
    if (!selectedOcc) return;
    if (!baselines.current.has(selectedOcc.id)) baselines.current.set(selectedOcc.id, selectedOcc);
    const result = applySwapChip(selectedOcc, chip, profile, safetyDecision);
    setSelection((prev) => ({ ...prev, [key]: optionId }));
    setAdvisory(result.advisories[0]);
    await updateOccurrence(result.occurrence);
  };

  const handleReset = async () => {
    if (!selectedOcc) return;
    const base = baselines.current.get(selectedOcc.id);
    if (!base) return;
    baselines.current.delete(selectedOcc.id);
    setSelection({});
    setAdvisory(undefined);
    await updateOccurrence(base);
  };

  const handleVariantSwap = async (reason: Extract<VariantSwapReason, 'joint_pain' | 'too_hard'>) => {
    if (!selectedOcc || !detail) return;
    if (!baselines.current.has(selectedOcc.id)) baselines.current.set(selectedOcc.id, selectedOcc);
    const result = swapExerciseVariant(selectedOcc, detail.index, reason, profile, safetyDecision);
    setDetailMessage(result.provenance.summary);
    await updateOccurrence(result.occurrence);
    const swapped = listStations(result.occurrence)[detail.index];
    if (swapped) setDetail(swapped);
  };

  const startOccurrence = (occ: ScheduledOccurrence) => {
    router.push({ pathname: '/player', params: { occurrenceId: occ.id } });
  };

  const summary = selectedOcc ? describeOccurrence(selectedOcc, profile) : 'Rest day';
  const eyebrow = isToday ? 'TODAY' : `PREVIEW · ${selectedDate}`;

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom', 'left', 'right']}>
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" testID="home-screen">
        <View style={styles.topRow}>
          <View style={styles.titleWrap}>
            <Text style={styles.title}>Today</Text>
            <Text style={styles.subtitle}>
              {safetyDecision.state === 'restricted'
                ? `Restricted plan · Max Z${safetyDecision.maxZone}`
                : `Week 1 · Tier T${profile.capacityTier}`}
            </Text>
          </View>
          <Pressable
            accessibilityRole="button"
            onPress={onEmergency}
            style={styles.stopBtn}
            testID="home-emergency-btn"
          >
            <Text style={styles.stopBtnText}>Not feeling well</Text>
          </Pressable>
        </View>

        {snackMode && snacks.total > 0 ? (
          <View style={styles.snackCard} testID="snack-card">
            <SnackRing done={snacks.done} total={snacks.total} />
            <View style={styles.snackInfo}>
              <Text style={styles.cardTitle}>Next snack window</Text>
              <Text style={styles.subtitle}>
                {snacks.next
                  ? `${snacks.next.localTime ?? 'Anytime'} · ${describeOccurrence(snacks.next, profile)}`
                  : 'All snacks done today'}
              </Text>
              {snacks.next ? (
                <Pressable
                  accessibilityRole="button"
                  onPress={() => startOccurrence(snacks.next as ScheduledOccurrence)}
                  style={styles.snackBtn}
                  testID="start-snack-btn"
                >
                  <Text style={styles.snackBtnText}>Start 5-min Snack</Text>
                </Pressable>
              ) : null}
            </View>
          </View>
        ) : null}

        {selectedOcc ? (
          <TodayCard
            eyebrow={eyebrow}
            summary={summary}
            badges={badges}
            zones={occurrenceZones(selectedOcc)}
            stations={listStations(selectedOcc)}
            startLabel={snackMode && selectedOcc.slotGroupId ? 'Start 5-min Snack' : 'Start Workout'}
            onStart={() => startOccurrence(selectedOcc)}
            onOpenStation={(s) => {
              setDetailMessage(undefined);
              setDetail(s);
            }}
          >
            <SwapChips
              equipment={profile.equipment}
              selection={selection}
              canReset={canReset}
              advisory={advisory}
              onSelect={(k, id, chip) => void handleChip(k, id, chip)}
              onReset={() => void handleReset()}
            />
          </TodayCard>
        ) : (
          <View style={styles.restCard} testID="home-rest-card">
            <Text style={styles.cardTitle}>Rest day</Text>
            <Text style={styles.subtitle}>Recovery is part of the plan. Pick another day to preview its session.</Text>
          </View>
        )}

        {weekPlan ? (
          <View style={styles.section}>
            <View style={styles.sectionHeaderRow}>
              <Text style={styles.sectionTitle}>This week</Text>
              <Pressable
                accessibilityRole="button"
                onPress={() => router.push('/customize')}
                style={styles.customizeBtn}
                testID="home-customize-plan-btn"
              >
                <Text style={styles.customizeBtnText}>Customize Plan</Text>
              </Pressable>
            </View>
            <WeekStrip
              dates={weekDates}
              byDate={byDate}
              selectedDate={selectedDate}
              today={today}
              onSelect={selectDate}
            />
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
          <Text style={styles.subtitle} testID="home-weight-display">
            Recorded weight: {formatWeight(profile.weightKg, profile.preferredUnit)}
          </Text>
        ) : null}

        <Pressable
          accessibilityRole="button"
          onPress={onRerunOnboarding}
          style={styles.secondaryBtn}
          testID="home-rerun-onboarding-btn"
        >
          <Text style={styles.secondaryBtnText}>Re-run onboarding &amp; safety screen</Text>
        </Pressable>
      </ScrollView>

      <ExerciseDetailModal
        variantId={detail?.variantId ?? null}
        visible={detail !== null}
        onClose={() => setDetail(null)}
        onSwap={(reason) => void handleVariantSwap(reason)}
        swapMessage={detailMessage}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: 20, gap: 16, maxWidth: 680, width: '100%', alignSelf: 'center' },
  topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  titleWrap: { flexShrink: 1 },
  title: { fontSize: 28, fontWeight: '800', color: COLORS.text },
  subtitle: { fontSize: 14, color: COLORS.textSecondary },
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
  stopBtnText: { fontSize: 13, fontWeight: '700', color: COLORS.emergencyRed },
  snackCard: {
    flexDirection: 'row',
    gap: 16,
    alignItems: 'center',
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    backgroundColor: COLORS.primarySoft,
  },
  snackInfo: { flex: 1, gap: 6 },
  snackBtn: {
    minHeight: 48,
    borderRadius: 12,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 12,
  },
  snackBtnText: { fontSize: 15, fontWeight: '800', color: '#FFFFFF' },
  restCard: {
    padding: 18,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    backgroundColor: COLORS.surface,
    gap: 6,
  },
  cardTitle: { fontSize: 18, fontWeight: '700', color: COLORS.text },
  section: { gap: 8 },
  sectionHeaderRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  sectionTitle: { fontSize: 15, fontWeight: '700', color: COLORS.text },
  customizeBtn: {
    minHeight: 38,
    paddingHorizontal: 12,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: COLORS.primaryBorder,
    backgroundColor: COLORS.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  customizeBtnText: { fontSize: 13, fontWeight: '700', color: COLORS.primary },
  guidanceCard: {
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.primaryBorder,
    backgroundColor: COLORS.primarySoft,
    gap: 6,
  },
  guidanceLine: { fontSize: 13, lineHeight: 19, color: COLORS.text },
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
  secondaryBtnText: { fontSize: 14, fontWeight: '600', color: COLORS.text },
});
