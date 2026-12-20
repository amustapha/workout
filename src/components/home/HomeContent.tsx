import { useMemo, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useRouter } from 'expo-router';
import type { SafetyDecision, ScheduledOccurrence, SessionResult, UserProfile, WeekPlan } from '../../domain/types';
import { formatWeight } from '../../domain/units';
import {
  addLocalDays,
  applySwapChip,
  getEffectiveSafetyGuidance,
  swapExerciseVariant,
  type SwapChip,
  type VariantSwapReason,
} from '../../engine';
import { useTheme, useThemedStyles, type Theme } from '../../theme';
import { plainZoneText } from '../effort-helpers';
import { ExerciseDetailModal } from '../ExerciseDetailModal';
import { MovementThumb } from '../MovementIllustration';
import {
  AppText,
  Banner,
  Button,
  Card,
  FadeIn,
  Icon,
  PressableScale,
  ProgressRing,
  Screen,
  SectionHeader,
} from '../ui';
import {
  describeOccurrence,
  formatLongDate,
  greetingFor,
  isSnackMode,
  listStations,
  listStationTiles,
  occurrenceMeta,
  occurrenceTitle,
  occurrenceZones,
  safetyBadges,
  snackProgress,
  todayLocalDate,
  weekdayShort,
  weekHeadline,
  weekProgress,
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
  sessionResults: readonly SessionResult[];
  updateOccurrence: (occ: ScheduledOccurrence) => Promise<void>;
  onEmergency: () => void;
  onRerunOnboarding: () => void;
}

export function HomeContent({
  profile,
  safetyDecision,
  weekPlan,
  sessionResults,
  updateOccurrence,
  onEmergency,
  onRerunOnboarding,
}: HomeContentProps) {
  const router = useRouter();
  const t = useTheme();
  const styles = useThemedStyles(createStyles);
  const today = todayLocalDate();
  const [selectedDate, setSelectedDate] = useState(today);
  const [selection, setSelection] = useState<ChipSelection>({});
  const [advisory, setAdvisory] = useState<string | undefined>();
  const [detail, setDetail] = useState<StationRef | null>(null);
  const [detailMessage, setDetailMessage] = useState<string | undefined>();
  const [confirmReset, setConfirmReset] = useState(false);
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
  const gapNotes = (weekPlan?.uncoveredMovementGaps ?? []).map((g) => g.replace(/^[a-z_]+:\s*/, ''));
  const guidance = [...getEffectiveSafetyGuidance(safetyDecision, profile), ...gapNotes];
  const badges = safetyBadges(safetyDecision, weekPlan?.uncoveredMovementGaps ?? []);
  const isToday = selectedDate === today;
  const canReset = Boolean(selectedOcc && baselines.current.has(selectedOcc.id));
  const progress = weekPlan ? weekProgress(weekPlan, sessionResults) : null;
  const tiles = selectedOcc ? listStationTiles(selectedOcc) : [];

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

  const selectedDone = selectedOcc?.state === 'completed';
  let eyebrow = isToday ? 'Today' : `${weekdayShort(selectedDate)} · preview`;
  if (selectedDone) eyebrow = isToday ? 'Today · completed' : `${weekdayShort(selectedDate)} · completed`;
  let startLabel = isToday ? 'Let’s go' : 'Start this session';
  if (snackMode && selectedOcc?.slotGroupId) startLabel = 'Start 5-min snack';
  if (selectedDone) startLabel = 'Do it again';

  return (
    <View style={styles.flex}>
      <Screen testID="home-screen">
        <FadeIn>
          <View style={styles.topRow}>
            <AppText variant="label" color="textMuted" style={styles.titleWrap}>
              {formatLongDate(today)}
            </AppText>
            <Button
              label="Not feeling well"
              icon="heart"
              variant="dangerSoft"
              size="sm"
              haptic="warning"
              onPress={onEmergency}
              testID="home-emergency-btn"
            />
          </View>
          <AppText variant="display" accessibilityRole="header" style={styles.greeting}>
            {greetingFor()}
          </AppText>
        </FadeIn>

        {progress && weekPlan ? (
          <FadeIn delay={60}>
            <Card>
              <View style={styles.weekTop}>
                <ProgressRing
                  progress={progress.total > 0 ? progress.done / progress.total : 0}
                  size={68}
                  stroke={10}
                  accessibilityLabel={`${progress.done} of ${progress.total} ${progress.unit} done this week`}
                  testID="week-progress-ring"
                >
                  <AppText variant="label">{`${progress.done}/${progress.total}`}</AppText>
                </ProgressRing>
                <View style={styles.weekText}>
                  <AppText variant="subheading">{weekHeadline(progress)}</AppText>
                  <AppText variant="small" color="textMuted">
                    {`${progress.activeMin} of ${progress.targetMin} active minutes so far`}
                  </AppText>
                </View>
              </View>
              <WeekStrip dates={weekDates} byDate={byDate} selectedDate={selectedDate} today={today} onSelect={selectDate} />
            </Card>
          </FadeIn>
        ) : null}

        {snackMode && snacks.total > 0 ? (
          <FadeIn delay={100}>
            <Card tone="raised" style={styles.snackCard} testID="snack-card">
              <SnackRing done={snacks.done} total={snacks.total} />
              <View style={styles.snackInfo}>
                <AppText variant="subheading">{snacks.next ? 'Next snack window' : 'All snacks done today!'}</AppText>
                <AppText variant="small" color="textMuted">
                  {snacks.next
                    ? `${snacks.next.localTime ?? 'Anytime'} · ${describeOccurrence(snacks.next, profile)}`
                    : 'Little moves add up. See you tomorrow.'}
                </AppText>
                {snacks.next ? (
                  <Button
                    label="Start 5-min snack"
                    icon="bolt"
                    size="sm"
                    onPress={() => startOccurrence(snacks.next as ScheduledOccurrence)}
                    testID="start-snack-btn"
                  />
                ) : null}
              </View>
            </Card>
          </FadeIn>
        ) : null}

        {selectedOcc ? (
          <TodayCard
            animationKey={`${selectedDate}-${selectedOcc.id}`}
            eyebrow={eyebrow}
            title={occurrenceTitle(selectedOcc)}
            meta={occurrenceMeta(selectedOcc, profile)}
            badges={badges}
            zones={occurrenceZones(selectedOcc, 24)}
            startLabel={startLabel}
            startIcon={selectedDone ? 'restart' : 'play'}
            done={selectedDone}
            onStart={() => startOccurrence(selectedOcc)}
          />
        ) : (
          <FadeIn key={`rest-${selectedDate}`} offset={10}>
            <Card tone="raised" style={styles.restCard} testID="home-rest-card">
              <View style={styles.restIcon}>
                <Icon name="moon" size={28} color={t.colors.onAccentSoft} />
              </View>
              <AppText variant="heading" align="center">
                Recharge day
              </AppText>
              <AppText color="textMuted" align="center">
                Recovery is part of the plan. Tap another day to peek at its session.
              </AppText>
            </Card>
          </FadeIn>
        )}

        {selectedOcc && !selectedDone ? (
          <SwapChips
            equipment={profile.equipment}
            selection={selection}
            canReset={canReset}
            advisory={advisory}
            onSelect={(k, id, chip) => void handleChip(k, id, chip)}
            onReset={() => void handleReset()}
          />
        ) : null}

        {tiles.length > 0 ? (
          <View style={styles.section}>
            <SectionHeader title="In this session" subtitle="Tap a move to see how it’s done" />
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.tiles}
              style={styles.tilesScroll}
              testID="today-exercises"
            >
              {tiles.map((s) => (
                <PressableScale
                  key={`${s.index}-${s.variantId}`}
                  accessibilityRole="button"
                  accessibilityLabel={`${s.name}, ${s.dose}. Open exercise details`}
                  onPress={() => {
                    setDetailMessage(undefined);
                    setDetail(s);
                  }}
                  haptic="selection"
                  style={styles.tile}
                  testID={`exercise-row-${s.index}`}
                >
                  <View style={[styles.thumb, { backgroundColor: t.colors.tints[s.index % 4] }]}>
                    <View style={styles.thumbPlate}>
                      <MovementThumb assetSetId={s.assetSetId} size={70} />
                    </View>
                  </View>
                  <AppText variant="label" numberOfLines={2}>
                    {s.name}
                  </AppText>
                  <AppText variant="caption" color="textMuted">
                    {s.dose}
                  </AppText>
                </PressableScale>
              ))}
            </ScrollView>
          </View>
        ) : null}

        {weekPlan ? (
          <Button
            label="Shape your week"
            icon="calendar"
            variant="secondary"
            onPress={() => router.navigate('/customize')}
            testID="home-customize-plan-btn"
          />
        ) : null}

        {guidance.length > 0 ? (
          <Banner tone="safety" title="Your safety guardrails" lines={guidance.map(plainZoneText)} testID="home-safety-guidance" />
        ) : null}

        {profile.displayWeight ? (
          <AppText variant="small" color="textMuted" testID="home-weight-display">
            Recorded weight: {formatWeight(profile.weightKg, profile.preferredUnit)}
          </AppText>
        ) : null}

        <Button
          label={confirmReset ? 'Tap again to clear your plan and restart setup' : 'Redo setup & safety check'}
          icon="restart"
          variant={confirmReset ? 'dangerSoft' : 'ghost'}
          size="sm"
          onPress={() => {
            if (confirmReset) {
              setConfirmReset(false);
              onRerunOnboarding();
              return;
            }
            setConfirmReset(true);
          }}
          testID="home-rerun-onboarding-btn"
        />
      </Screen>

      <ExerciseDetailModal
        variantId={detail?.variantId ?? null}
        visible={detail !== null}
        onClose={() => setDetail(null)}
        onSwap={(reason) => void handleVariantSwap(reason)}
        swapMessage={detailMessage ? plainZoneText(detailMessage) : undefined}
      />
    </View>
  );
}

const createStyles = (t: Theme) =>
  StyleSheet.create({
    flex: { flex: 1, backgroundColor: t.colors.bg },
    topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
    titleWrap: { flexShrink: 1 },
    greeting: { marginTop: 6 },
    weekTop: { flexDirection: 'row', alignItems: 'center', gap: 14 },
    weekText: { flex: 1, gap: 2 },
    snackCard: { flexDirection: 'row', alignItems: 'center', gap: 16 },
    snackInfo: { flex: 1, gap: 6, alignItems: 'flex-start' },
    restCard: { alignItems: 'center', paddingVertical: 28 },
    restIcon: {
      width: 60,
      height: 60,
      borderRadius: 30,
      backgroundColor: t.colors.accentSoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    section: { gap: 10 },
    tilesScroll: { marginHorizontal: -t.space.xl },
    tiles: { gap: 10, paddingHorizontal: t.space.xl, paddingBottom: 6 },
    tile: {
      width: 138,
      padding: 10,
      gap: 6,
      borderRadius: t.radii.lg,
      backgroundColor: t.colors.surface,
      borderWidth: t.isDark ? 1 : 0,
      borderColor: t.colors.border,
      boxShadow: `0px 4px 14px ${t.colors.shadow}`,
    },
    thumb: { height: 78, borderRadius: 14, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
    thumbPlate: {
      width: 84,
      height: 70,
      borderRadius: 12,
      backgroundColor: t.colors.plate,
      alignItems: 'center',
      justifyContent: 'center',
      overflow: 'hidden',
    },
  });
