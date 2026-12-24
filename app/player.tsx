import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { cancelPendingAlarms } from '../src/services/notifications';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ExerciseDetailModal } from '../src/components/ExerciseDetailModal';
import { MovementIllustration } from '../src/components/MovementIllustration';
import { MuscleMapSvg } from '../src/components/MuscleMapSvg';
import { listStations } from '../src/components/home/home-helpers';
import {
  PHASE_WORDS,
  adaptationMessage,
  blockProgress,
  formatClock,
  intensityCue,
  repsText,
  segmentElapsed01,
  segmentKindWord,
} from '../src/components/player/player-helpers';
import { SafetyDrawer } from '../src/components/player/SafetyDrawer';
import { SessionFeedbackSheet, type FeedbackSubmission } from '../src/components/player/SessionFeedbackSheet';
import {
  AppText,
  Banner,
  Button,
  Card,
  EffortHill,
  FadeIn,
  Icon,
  PressableScale,
  ProgressRing,
  Segmented,
} from '../src/components/ui';
import { getVariantById } from '../src/data/catalog';
import type { Joint, SafetyDecision, ScheduledOccurrence, UserProfile } from '../src/domain/types';
import {
  EXTEND_REST_SEC,
  PLAYER_CLOCK_POLL_MS,
  buildSessionResult,
  completionPct,
  computeWallClockTick,
  createPlayerStateFromOccurrence,
  createWallClockAnchor,
  currentSegment,
  extendRecovery,
  nextSegment,
  pausePlayer,
  playerProgress01,
  replaceRemainingVariant,
  resumePlayer,
  startPlayer,
  stopPlayer,
  swapExerciseVariant,
  tickPlayer,
  timelineZones,
  type PlayerState,
  type StopReason,
} from '../src/engine';
import { createPlayerAudioController } from '../src/services/audio';
import { useWorkoutActions, useWorkoutState } from '../src/state/workout-store';
import { CONTENT_MAX_WIDTH, useTheme, useThemedStyles, type Theme } from '../src/theme';

type Action =
  | { type: 'start' }
  | { type: 'tick'; dt: number }
  | { type: 'pause'; reason: 'user' | 'safety_drawer' }
  | { type: 'resume' }
  | { type: 'extend' }
  | { type: 'stop'; reason: StopReason }
  | { type: 'replace'; from: string; to: string; label: string };

function reducer(state: PlayerState, action: Action): PlayerState {
  switch (action.type) {
    case 'start':
      return startPlayer(state);
    case 'tick':
      return tickPlayer(state, action.dt);
    case 'pause':
      return pausePlayer(state, action.reason);
    case 'resume':
      return resumePlayer(state);
    case 'extend':
      return extendRecovery(state);
    case 'stop':
      return stopPlayer(state, action.reason);
    case 'replace':
      return replaceRemainingVariant(state, action.from, action.to, action.label);
  }
}

export default function PlayerScreen() {
  const router = useRouter();
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const params = useLocalSearchParams<{ occurrenceId?: string }>();
  const { profile, safetyDecision, weekPlan } = useWorkoutState();
  const occurrence = weekPlan?.occurrences.find((o) => o.id === params.occurrenceId);

  if (!occurrence || !profile || !safetyDecision) {
    return (
      <SafeAreaView
        style={[styles.center, { backgroundColor: t.colors.bg, paddingBottom: 24 + Math.max(insets.bottom, 0) }]}
        edges={['top', 'left', 'right']}
      >
        <AppText variant="title">Session not found</AppText>
        <Button label="Back to Today" icon="chevronLeft" onPress={() => router.replace('/')} />
      </SafeAreaView>
    );
  }
  return (
    <PlayerSession key={occurrence.id} occurrence={occurrence} profile={profile} safetyDecision={safetyDecision} />
  );
}

interface PlayerSessionProps {
  occurrence: ScheduledOccurrence;
  profile: UserProfile;
  safetyDecision: SafetyDecision;
}

type Visual = 'movement' | 'muscles';

function PlayerSession({ occurrence, profile, safetyDecision }: PlayerSessionProps) {
  const router = useRouter();
  const t = useTheme();
  const insets = useSafeAreaInsets();
  const s = useThemedStyles(createStyles);
  const { appendSessionResult } = useWorkoutActions();
  const [state, dispatch] = useReducer(reducer, occurrence, createPlayerStateFromOccurrence);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [detailOpen, setDetailOpen] = useState(false);
  const [muted, setMuted] = useState(false);
  const [visual, setVisual] = useState<Visual>('movement');
  const [notice, setNotice] = useState<string | undefined>();
  const [pain, setPain] = useState<{ joint: Joint; score: number } | undefined>();
  const [working, setWorking] = useState<ScheduledOccurrence>(occurrence);
  const handledEnd = useRef(false);
  const audio = useMemo(() => createPlayerAudioController(), []);

  const running = state.status === 'running';
  useEffect(() => {
    if (!running) return undefined;
    let anchor = createWallClockAnchor(Date.now());
    const id = setInterval(() => {
      const next = computeWallClockTick(anchor, Date.now());
      anchor = next.anchor;
      if (next.dtSec > 0) {
        dispatch({ type: 'tick', dt: next.dtSec });
      }
    }, PLAYER_CLOCK_POLL_MS);
    return () => clearInterval(id);
  }, [running]);

  const segment = currentSegment(state);
  const upcoming = nextSegment(state);

  useEffect(() => {
    audio.sync({
      status: state.status,
      segmentIndex: state.index,
      remainingSec: state.remainingSec,
      segment,
      nextSegment: upcoming,
      drawerOpen,
    });
  }, [audio, drawerOpen, segment, state.index, state.remainingSec, state.status, upcoming]);

  useEffect(() => {
    void cancelPendingAlarms();
  }, []);

  useEffect(() => () => audio.dispose(), [audio]);

  const toggleMute = () => {
    const nextMuted = !muted;
    setMuted(nextMuted);
    audio.setMuted(nextMuted);
  };

  const zones = useMemo(() => timelineZones(state.segments, 28), [state.segments]);
  const blocks = useMemo(() => blockProgress(state.segments, state.index), [state.segments, state.index]);
  const variant = segment?.variantId ? getVariantById(segment.variantId) : undefined;
  const nextVariant = upcoming?.variantId ? getVariantById(upcoming.variantId) : undefined;
  const remainingTotalSec =
    state.remainingSec + state.segments.slice(state.index + 1).reduce((sum, seg) => sum + seg.durationSec, 0);

  const openDrawer = () => {
    audio.stop();
    dispatch({ type: 'pause', reason: 'safety_drawer' });
    setDrawerOpen(true);
  };

  const saveResult = useCallback(
    async (st: PlayerState, submission: FeedbackSubmission | null, route?: 'emergency') => {
      const result = buildSessionResult(st, {
        occurrenceId: occurrence.id,
        completedAt: new Date().toISOString(),
        feedbackEffort: submission?.effort ?? 'too_hard',
        painFlags: submission?.painFlags,
        symptomRouteTriggered: route,
      });
      const rec = await appendSessionResult(result);
      return adaptationMessage(rec, result);
    },
    [appendSessionResult, occurrence.id],
  );

  const handleEmergency = () => {
    if (handledEnd.current) return;
    handledEnd.current = true;
    audio.stop();
    setDrawerOpen(false);
    const stopped = stopPlayer(state, 'emergency');
    dispatch({ type: 'stop', reason: 'emergency' });
    void saveResult(stopped, null, 'emergency').finally(() => router.replace('/emergency'));
  };

  const handlePainSwap = (joint: Joint, score: number) => {
    setPain({ joint, score });
    setDrawerOpen(false);
    const fromId = segment?.variantId;
    if (!fromId) {
      setNotice('Stays paused. Tap Resume when you are ready.');
      return;
    }
    const idx = listStations(working).find((st) => st.variantId === fromId)?.index;
    if (idx === undefined) {
      setNotice('No safer swap available. You can resume gently or stop for today.');
      return;
    }
    const swapped = swapExerciseVariant(working, idx, 'joint_pain', profile, safetyDecision);
    const toId = listStations(swapped.occurrence)[idx]?.variantId;
    const toVariant = toId ? getVariantById(toId) : undefined;
    if (toId && toVariant && toId !== fromId) {
      setWorking(swapped.occurrence);
      dispatch({ type: 'replace', from: fromId, to: toId, label: toVariant.name });
      setNotice(`Swapped to ${toVariant.name}. Tap Resume when you are ready.`);
    } else {
      setNotice('No safer swap available. You can resume gently or stop for today.');
    }
  };

  const handleStop = (reason: StopReason, painInfo?: { joint: Joint; score: number }) => {
    if (painInfo) setPain(painInfo);
    audio.stop();
    setDrawerOpen(false);
    dispatch({ type: 'stop', reason });
  };

  const ended = state.status === 'finished' || (state.status === 'stopped' && state.stopReason !== 'emergency');

  if (ended) {
    return (
      <SafeAreaView style={s.safe} edges={['top', 'left', 'right']}>
        <SessionFeedbackSheet
          partial={state.status === 'stopped'}
          completionPct={completionPct(state)}
          activeMinutes={Math.round((state.activeModerateSec + state.activeVigorousSec) / 60)}
          initialPain={pain}
          onSubmit={(submission) => saveResult(state, submission)}
          onDone={() => router.replace('/')}
        />
      </SafeAreaView>
    );
  }

  const isRest = segment?.kind === 'rest';
  const paused = state.status === 'paused';
  const ready = state.status === 'ready';
  const reps = segment ? repsText(segment) : undefined;
  const currentBlock = blocks.indexOf('current') + 1;
  let eyebrow = '';
  if (segment) eyebrow = `${PHASE_WORDS[segment.phase]} · ${segmentKindWord(segment.kind)}`;
  const minutesLeftText = `${Math.max(1, Math.ceil(remainingTotalSec / 60))} min left`;
  const progressMeta =
    blocks.length > 0 ? `Part ${Math.max(1, currentBlock)} of ${blocks.length} · ${minutesLeftText}` : minutesLeftText;

  return (
    <SafeAreaView style={s.safe} edges={['top', 'left', 'right']}>
      <ScrollView contentContainerStyle={s.body} showsVerticalScrollIndicator={false} testID="player-screen">
        <View style={s.topRow}>
          <AppText variant="caption" color="textMuted" numberOfLines={1} style={s.topMeta}>
            {progressMeta}
          </AppText>
          <PressableScale
            accessibilityRole="button"
            accessibilityLabel={muted ? 'Unmute audio cues' : 'Mute audio cues'}
            accessibilityState={{ selected: !muted }}
            onPress={toggleMute}
            haptic="selection"
            hitSlop={6}
            testID="player-audio-toggle"
            style={[s.audioToggle, muted ? s.audioToggleMuted : s.audioToggleActive]}
          >
            <Icon name={muted ? 'volumeOff' : 'volumeOn'} size={16} color={muted ? t.colors.textMuted : t.colors.primary} />
            <AppText variant="caption" style={{ color: muted ? t.colors.textMuted : t.colors.primary }}>
              {muted ? 'Muted' : 'Audio'}
            </AppText>
          </PressableScale>
        </View>
        <EffortHill zones={zones} progress={playerProgress01(state)} height={44} showLabels={false} testID="player-sparkline" />

        <FadeIn key={`${state.index}-${segment?.label ?? ''}`} offset={10} style={s.heading}>
          <AppText variant="eyebrow" color="primary" testID="player-kind">
            {eyebrow}
          </AppText>
          <AppText variant="title" accessibilityRole="header" testID="player-label" numberOfLines={2}>
            {segment?.label ?? ''}
          </AppText>
        </FadeIn>

        <View style={s.timerRow}>
          <ProgressRing
            progress={segment ? segmentElapsed01(segment.durationSec, state.remainingSec) : 0}
            size={132}
            stroke={13}
            color={isRest ? t.colors.successStrong : t.colors.accent}
            fill={t.colors.surface}
            durationMs={950}
          >
            <AppText
              variant="title"
              style={s.clock}
              accessibilityLiveRegion="none"
              accessibilityLabel={`${state.remainingSec} seconds remaining`}
              testID="player-clock"
            >
              {formatClock(state.remainingSec)}
            </AppText>
          </ProgressRing>
          <View style={s.timerInfo}>
            {segment && segment.totalRounds > 1 ? (
              <AppText variant="eyebrow" color="textMuted">{`Round ${segment.roundIndex} of ${segment.totalRounds}`}</AppText>
            ) : null}
            {reps ? (
              <AppText variant="heading" testID="player-reps">
                {`Target: ${reps}`}
              </AppText>
            ) : null}
            {segment?.tempo ? <AppText variant="small" color="textMuted">{`Tempo ${segment.tempo}`}</AppText> : null}
            {upcoming ? (
              <AppText variant="small" color="textMuted" numberOfLines={2}>{`Next: ${upcoming.label}`}</AppText>
            ) : (
              <AppText variant="small" color="textMuted">
                Last one — finish strong!
              </AppText>
            )}
          </View>
        </View>

        {segment ? (
          <Banner tone="success" icon="chat" testID="player-cue">
            <AppText variant="bodyStrong" style={{ color: t.colors.success }}>
              {intensityCue(segment.intensityTarget, profile.intensityDisplay)}
            </AppText>
          </Banner>
        ) : null}

        {paused ? (
          <Banner
            tone="warning"
            icon="pause"
            title={state.wasUnexpectedPause ? 'Paused — we lost track of time' : 'Paused'}
            lines={['The next interval will not start until you tap Resume.', ...(notice ? [notice] : [])]}
            testID="player-paused"
            live
          />
        ) : null}
        {variant ? (
          <Card style={s.visualCard}>
            <View style={s.visualTop}>
              <View style={s.flex1}>
                <Segmented<Visual>
                  accessibilityLabel="Show movement or muscles"
                  value={visual}
                  onChange={setVisual}
                  options={[
                    { id: 'movement', label: 'Movement', testID: 'player-toggle-illustration' },
                    { id: 'muscles', label: 'Muscles', testID: 'player-toggle-muscles' },
                  ]}
                />
              </View>
              <Button
                label="How-to"
                icon="info"
                variant="secondary"
                size="sm"
                numberOfLines={1}
                onPress={() => setDetailOpen(true)}
                testID="player-details"
                style={s.howToBtn}
              />
            </View>
            {visual === 'muscles' ? (
              <View style={s.center}>
                <MuscleMapSvg roles={variant.muscleRoles} mode="detail" width={230} />
              </View>
            ) : (
              <MovementIllustration assetSetId={variant.assetSetId} width={170} compact showPlayToggle />
            )}
          </Card>
        ) : null}

        {!variant && isRest ? (
          <Card tone="muted" style={s.restCard}>
            <Icon name="breath" size={30} color={t.colors.primary} />
            <AppText variant="subheading" align="center">
              Shake it out and breathe easy
            </AppText>
            {nextVariant ? (
              <AppText color="textMuted" align="center">{`Coming up: ${nextVariant.name}`}</AppText>
            ) : null}
          </Card>
        ) : null}
      </ScrollView>

      <View style={[s.bar, { paddingBottom: Math.max(insets.bottom, 0) }]}>
        <View style={s.barInner}>
          {ready ? (
            <Button
              label="Start"
              icon="play"
              size="lg"
              haptic="medium"
              onPress={() => dispatch({ type: 'start' })}
              testID="player-start"
              style={s.grow}
            />
          ) : null}
          {running && isRest ? (
            <Button
              label={`+${EXTEND_REST_SEC}s`}
              icon="plus"
              variant="secondary"
              size="lg"
              accessibilityLabel={`Add ${EXTEND_REST_SEC} seconds of rest`}
              onPress={() => dispatch({ type: 'extend' })}
              testID="player-extend-rest"
            />
          ) : null}
          {running ? (
            <Button
              label="Pause"
              icon="pause"
              variant="primary"
              size="lg"
              onPress={() => {
                audio.stop();
                dispatch({ type: 'pause', reason: 'user' });
              }}
              testID="player-pause"
              style={s.grow}
            />
          ) : null}
          {paused ? (
            <Button
              label="Resume"
              icon="play"
              variant="primary"
              size="lg"
              haptic="medium"
              onPress={() => {
                setNotice(undefined);
                dispatch({ type: 'resume' });
              }}
              testID="player-resume"
              style={s.grow}
            />
          ) : null}
          <Button
            label="Stop · not feeling well"
            icon="heart"
            variant="danger"
            size="lg"
            haptic="warning"
            numberOfLines={1}
            accessibilityLabel="Stop. Not feeling well"
            onPress={openDrawer}
            testID="player-stop"
            style={s.fullRow}
          />
        </View>
      </View>

      <SafetyDrawer
        visible={drawerOpen}
        onClose={() => setDrawerOpen(false)}
        onEmergency={handleEmergency}
        onPainSwap={handlePainSwap}
        onPainStop={(joint, score) => handleStop('pain', { joint, score })}
        onBreakResume={() => {
          setDrawerOpen(false);
          dispatch({ type: 'resume' });
        }}
        onBreakEnd={() => handleStop('break')}
      />
      <ExerciseDetailModal variantId={segment?.variantId ?? null} visible={detailOpen} onClose={() => setDetailOpen(false)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 16, padding: 24 },
});

const createStyles = (t: Theme) =>
  StyleSheet.create({
    safe: { flex: 1, backgroundColor: t.colors.bg },
    body: {
      paddingBottom: t.space.lg,
      paddingHorizontal: t.space.xl,
      paddingTop: t.space.md,
      gap: 12,
      maxWidth: CONTENT_MAX_WIDTH,
      width: '100%',
      alignSelf: 'center',
    },
    topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 10 },
    topMeta: { flexShrink: 1 },
    audioToggle: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: 6,
      minHeight: 34,
      paddingHorizontal: 10,
      paddingVertical: 6,
      borderRadius: t.radii.pill,
      borderWidth: 1,
    },
    audioToggleActive: {
      backgroundColor: t.colors.primarySoft,
      borderColor: t.colors.primarySoft,
    },
    audioToggleMuted: {
      backgroundColor: t.colors.surface,
      borderColor: t.colors.border,
    },
    heading: { gap: 2 },
    visualCard: { gap: 10, padding: 12, flexShrink: 1 },
    visualTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
    howToBtn: { paddingHorizontal: 10 },
    flex1: { flex: 1 },
    center: { alignItems: 'center' },
    restCard: { alignItems: 'center', paddingVertical: 24, gap: 8 },
    timerRow: { flexDirection: 'row', alignItems: 'center', gap: 16 },
    clock: { fontVariant: ['tabular-nums'] },
    timerInfo: { flex: 1, gap: 4 },
    bar: {
      backgroundColor: t.colors.surface,
      borderTopLeftRadius: t.radii.xxl,
      borderTopRightRadius: t.radii.xxl,
      boxShadow: `0px -6px 20px ${t.colors.shadow}`,
    },
    barInner: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      gap: 10,
      padding: 14,
      maxWidth: CONTENT_MAX_WIDTH,
      width: '100%',
      alignSelf: 'center',
    },
    grow: { flexGrow: 1, flexBasis: 140 },
    fullRow: { flexGrow: 1, flexBasis: '100%', paddingHorizontal: 14 },
  });
