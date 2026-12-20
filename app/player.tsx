import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { ExerciseDetailModal } from '../src/components/ExerciseDetailModal';
import { IntensitySparkline } from '../src/components/IntensitySparkline';
import { MovementIllustration } from '../src/components/MovementIllustration';
import { MuscleMapSvg } from '../src/components/MuscleMapSvg';
import { COLORS } from '../src/components/onboarding/theme';
import { listStations } from '../src/components/home/home-helpers';
import { adaptationMessage, formatClock, intensityCue } from '../src/components/player/player-helpers';
import { SafetyDrawer } from '../src/components/player/SafetyDrawer';
import {
  SessionFeedbackSheet,
  type FeedbackSubmission,
} from '../src/components/player/SessionFeedbackSheet';
import { getVariantById } from '../src/data/catalog';
import type { Joint, ScheduledOccurrence, UserProfile, SafetyDecision } from '../src/domain/types';
import {
  EXTEND_REST_SEC,
  buildSessionResult,
  completionPct,
  createPlayerStateFromOccurrence,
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
import { intervalTransitionHaptic, sessionCompleteHaptic } from '../src/platform/haptics';
import { useWorkoutStore } from '../src/state/workout-store';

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
  const params = useLocalSearchParams<{ occurrenceId?: string }>();
  const { profile, safetyDecision, weekPlan } = useWorkoutStore();
  const occurrence = weekPlan?.occurrences.find((o) => o.id === params.occurrenceId);

  if (!occurrence || !profile || !safetyDecision) {
    return (
      <SafeAreaView style={styles.center} edges={['top', 'bottom', 'left', 'right']}>
        <Text style={styles.title}>Session not found</Text>
        <Pressable accessibilityRole="button" onPress={() => router.replace('/')} style={styles.primary}>
          <Text style={styles.primaryText}>Back to Home</Text>
        </Pressable>
      </SafeAreaView>
    );
  }
  return (
    <PlayerSession
      key={occurrence.id}
      occurrence={occurrence}
      profile={profile}
      safetyDecision={safetyDecision}
    />
  );
}

interface PlayerSessionProps {
  occurrence: ScheduledOccurrence;
  profile: UserProfile;
  safetyDecision: SafetyDecision;
}

function PlayerSession({ occurrence, profile, safetyDecision }: PlayerSessionProps) {
  const router = useRouter();
  const { appendSessionResult } = useWorkoutStore();
  const [state, dispatch] = useReducer(reducer, occurrence, createPlayerStateFromOccurrence);
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [detailOpen, setDetailOpen] = useState(false);
  const [showMap, setShowMap] = useState(false);
  const [notice, setNotice] = useState<string | undefined>();
  const [pain, setPain] = useState<{ joint: Joint; score: number } | undefined>();
  const [working, setWorking] = useState<ScheduledOccurrence>(occurrence);
  const handledEnd = useRef(false);

  const running = state.status === 'running';
  useEffect(() => {
    if (!running) return undefined;
    let last = Date.now();
    const id = setInterval(() => {
      const now = Date.now();
      const dt = Math.max(1, Math.round((now - last) / 1000));
      last = now;
      dispatch({ type: 'tick', dt });
    }, 1000);
    return () => clearInterval(id);
  }, [running]);

  const segment = currentSegment(state);
  const upcoming = nextSegment(state);

  useEffect(() => {
    if (state.status === 'running' && state.index > 0) void intervalTransitionHaptic();
  }, [state.index, state.status]);
  useEffect(() => {
    if (state.status === 'finished') void sessionCompleteHaptic();
  }, [state.status]);

  const zones = useMemo(() => timelineZones(state.segments, 28), [state.segments]);
  const variant = segment?.variantId ? getVariantById(segment.variantId) : undefined;

  const openDrawer = () => {
    dispatch({ type: 'pause', reason: 'safety_drawer' });
    setDrawerOpen(true);
  };

  const saveResult = useCallback(
    async (s: PlayerState, submission: FeedbackSubmission | null, route?: 'emergency') => {
      const result = buildSessionResult(s, {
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
    setDrawerOpen(false);
    dispatch({ type: 'stop', reason });
  };

  const ended = state.status === 'finished' || (state.status === 'stopped' && state.stopReason !== 'emergency');

  if (ended) {
    return (
      <SafeAreaView style={styles.safe} edges={['top', 'bottom', 'left', 'right']}>
        <SessionFeedbackSheet
          partial={state.status === 'stopped'}
          completionPct={completionPct(state)}
          initialPain={pain}
          onSubmit={(submission) => saveResult(state, submission)}
          onDone={() => router.replace('/')}
        />
      </SafeAreaView>
    );
  }

  const isRest = segment?.kind === 'rest';
  const paused = state.status === 'paused';

  return (
    <SafeAreaView style={styles.safe} edges={['top', 'bottom', 'left', 'right']}>
      <ScrollView contentContainerStyle={styles.content} testID="player-screen">
        <IntensitySparkline zones={zones} progress={playerProgress01(state)} width={300} compact testID="player-sparkline" />

        <Text style={styles.kind} testID="player-kind">
          {segment ? `${segment.phase.toUpperCase()} · ${segment.kind.replace('_', ' ').toUpperCase()}` : ''}
        </Text>
        <Text style={styles.label} accessibilityRole="header" testID="player-label">
          {segment?.label ?? ''}
        </Text>
        <Text
          style={styles.clock}
          accessibilityLiveRegion="none"
          accessibilityLabel={`${state.remainingSec} seconds remaining`}
          testID="player-clock"
        >
          {formatClock(state.remainingSec)}
        </Text>
        {segment?.targetReps || segment?.targetRepRange ? (
          <Text style={styles.reps} testID="player-reps">
            {segment.targetReps
              ? `Target: ${segment.targetReps} reps`
              : `Target: ${segment.targetRepRange?.[0]}–${segment.targetRepRange?.[1]} reps`}
            {segment.perSide ? ' per side' : ''}
          </Text>
        ) : null}
        {segment ? (
          <Text style={styles.cue} testID="player-cue">
            {intensityCue(segment.intensityTarget, profile.intensityDisplay)}
          </Text>
        ) : null}
        {upcoming ? <Text style={styles.next}>Next: {upcoming.label}</Text> : null}

        {state.status === 'ready' ? (
          <Pressable accessibilityRole="button" onPress={() => dispatch({ type: 'start' })} style={styles.primary} testID="player-start">
            <Text style={styles.primaryText}>Start</Text>
          </Pressable>
        ) : null}

        {paused ? (
          <View style={styles.pausedBox} testID="player-paused">
            <Text style={styles.pausedTitle}>
              {state.wasUnexpectedPause ? 'Paused — we lost track of time' : 'Paused'}
            </Text>
            <Text style={styles.next}>The next interval will not start until you tap Resume.</Text>
            {notice ? <Text style={styles.next}>{notice}</Text> : null}
          </View>
        ) : null}

        {variant ? (
          <View style={styles.visual}>
            <View style={styles.toggleRow}>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: !showMap }}
                onPress={() => setShowMap(false)}
                style={[styles.toggle, !showMap && styles.toggleOn]}
                testID="player-toggle-illustration"
              >
                <Text style={[styles.toggleText, !showMap && styles.toggleTextOn]}>Movement</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                accessibilityState={{ selected: showMap }}
                onPress={() => setShowMap(true)}
                style={[styles.toggle, showMap && styles.toggleOn]}
                testID="player-toggle-muscles"
              >
                <Text style={[styles.toggleText, showMap && styles.toggleTextOn]}>Muscles</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                onPress={() => setDetailOpen(true)}
                style={styles.toggle}
                testID="player-details"
              >
                <Text style={styles.toggleText}>Details</Text>
              </Pressable>
            </View>
            {showMap ? (
              <MuscleMapSvg roles={variant.muscleRoles} mode="detail" width={240} />
            ) : (
              <MovementIllustration assetSetId={variant.assetSetId} width={260} />
            )}
          </View>
        ) : null}
      </ScrollView>

      <View style={styles.bar}>
        {running && isRest ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => dispatch({ type: 'extend' })}
            style={styles.barBtn}
            testID="player-extend-rest"
          >
            <Text style={styles.barBtnText}>+{EXTEND_REST_SEC}s Rest</Text>
          </Pressable>
        ) : null}
        {running ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => dispatch({ type: 'pause', reason: 'user' })}
            style={styles.barBtn}
            testID="player-pause"
          >
            <Text style={styles.barBtnText}>Pause</Text>
          </Pressable>
        ) : null}
        {paused ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setNotice(undefined);
              dispatch({ type: 'resume' });
            }}
            style={[styles.barBtn, styles.resumeBtn]}
            testID="player-resume"
          >
            <Text style={[styles.barBtnText, styles.resumeText]}>Resume</Text>
          </Pressable>
        ) : null}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Stop. Not feeling well"
          onPress={openDrawer}
          style={styles.stop}
          testID="player-stop"
        >
          <Text style={styles.stopText}>Stop / Not feeling well</Text>
        </Pressable>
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
      <ExerciseDetailModal
        variantId={segment?.variantId ?? null}
        visible={detailOpen}
        onClose={() => setDetailOpen(false)}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: COLORS.bg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12, padding: 24, backgroundColor: COLORS.bg },
  content: { padding: 20, gap: 10, alignItems: 'center', maxWidth: 680, width: '100%', alignSelf: 'center' },
  title: { fontSize: 22, fontWeight: '800', color: COLORS.text },
  kind: { fontSize: 12, fontWeight: '800', letterSpacing: 0.8, color: COLORS.primaryBorder },
  label: { fontSize: 24, fontWeight: '800', color: COLORS.text, textAlign: 'center' },
  clock: { fontSize: 72, fontWeight: '800', color: COLORS.text, fontVariant: ['tabular-nums'] },
  reps: { fontSize: 20, fontWeight: '700', color: COLORS.text },
  cue: { fontSize: 17, fontWeight: '600', color: COLORS.primary, textAlign: 'center' },
  next: { fontSize: 14, color: COLORS.textSecondary, textAlign: 'center' },
  primary: {
    minHeight: 56,
    minWidth: 200,
    paddingHorizontal: 24,
    borderRadius: 14,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryText: { fontSize: 18, fontWeight: '800', color: '#FFFFFF' },
  pausedBox: {
    alignSelf: 'stretch',
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.warningBorder,
    backgroundColor: COLORS.warningBg,
    gap: 4,
    alignItems: 'center',
  },
  pausedTitle: { fontSize: 16, fontWeight: '800', color: COLORS.warningText },
  visual: { alignItems: 'center', gap: 10, marginTop: 8 },
  toggleRow: { flexDirection: 'row', gap: 8 },
  toggle: {
    minHeight: 44,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    justifyContent: 'center',
  },
  toggleOn: { borderColor: COLORS.primaryBorder, backgroundColor: COLORS.primarySoft },
  toggleText: { fontSize: 14, fontWeight: '600', color: COLORS.text },
  toggleTextOn: { color: COLORS.primary },
  bar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    padding: 12,
    borderTopWidth: 1,
    borderTopColor: COLORS.borderSubtle,
    backgroundColor: COLORS.surface,
  },
  barBtn: {
    minHeight: 52,
    flexGrow: 1,
    paddingHorizontal: 14,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  barBtnText: { fontSize: 16, fontWeight: '700', color: COLORS.text },
  resumeBtn: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  resumeText: { color: '#FFFFFF' },
  stop: {
    minHeight: 52,
    flexGrow: 2,
    paddingHorizontal: 16,
    borderRadius: 12,
    backgroundColor: '#DC2626',
    alignItems: 'center',
    justifyContent: 'center',
  },
  stopText: { fontSize: 16, fontWeight: '800', color: '#FFFFFF' },
});
