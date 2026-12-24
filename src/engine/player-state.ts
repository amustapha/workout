import type {
  CompiledSegment,
  EffortFeedback,
  Joint,
  SafetyState,
  SessionResult,
  Zone,
} from '../domain/types';
import { compileSessionTimeline } from './compiler';
import type { ScheduledOccurrence } from '../domain/types';

/** Largest wall-clock gap (seconds) a single tick may represent before it is treated as an unexpected pause. */
export const MAX_TICK_GAP_SEC = 3;
export const EXTEND_REST_SEC = 15;
/** Sub-second poll cadence for wall-clock anchored ticking; only dispatches when a whole second elapses. */
export const PLAYER_CLOCK_POLL_MS = 250;

export interface WallClockAnchor {
  /** Wall-clock timestamp (ms) at which the current continuous run started. */
  anchorMs: number;
  /** Whole seconds already dispatched since `anchorMs`. */
  dispatchedSec: number;
  /** Most recent wall-clock observation (ms), used to detect unexpected suspend gaps. */
  lastObservedMs: number;
}

export interface WallClockTickResult {
  dtSec: number;
  anchor: WallClockAnchor;
}

export function createWallClockAnchor(nowMs: number): WallClockAnchor {
  return { anchorMs: nowMs, dispatchedSec: 0, lastObservedMs: nowMs };
}

/**
 * Computes whole elapsed seconds from a fixed wall-clock anchor so sub-second interval jitter never
 * accumulates into drift, while still flagging suspend gaps larger than `MAX_TICK_GAP_SEC`.
 */
export function computeWallClockTick(anchor: WallClockAnchor, nowMs: number): WallClockTickResult {
  if (nowMs < anchor.lastObservedMs) {
    return { dtSec: 0, anchor: createWallClockAnchor(nowMs) };
  }
  const gapMs = nowMs - anchor.lastObservedMs;
  if (gapMs > MAX_TICK_GAP_SEC * 1000) {
    const gapSec = Math.max(MAX_TICK_GAP_SEC + 1, Math.ceil(gapMs / 1000));
    return {
      dtSec: gapSec,
      anchor: createWallClockAnchor(nowMs),
    };
  }
  const targetElapsedSec = Math.floor((nowMs - anchor.anchorMs) / 1000);
  const dtSec = Math.max(0, targetElapsedSec - anchor.dispatchedSec);
  return {
    dtSec,
    anchor: {
      anchorMs: anchor.anchorMs,
      dispatchedSec: anchor.dispatchedSec + dtSec,
      lastObservedMs: nowMs,
    },
  };
}

export type PlayerStatus = 'ready' | 'running' | 'paused' | 'finished' | 'stopped';
export type PauseReason = 'user' | 'unexpected' | 'safety_break' | 'safety_drawer';
export type StopReason = 'emergency' | 'pain' | 'break' | 'user';

export interface PlayerState {
  segments: readonly CompiledSegment[];
  index: number;
  remainingSec: number;
  status: PlayerStatus;
  isPaused: boolean;
  wasUnexpectedPause: boolean;
  pauseReason?: PauseReason;
  stopReason?: StopReason;
  elapsedSec: number;
  activeModerateSec: number;
  activeVigorousSec: number;
  extendedRestSec: number;
  completedSegmentIds: readonly string[];
}

export function createPlayerState(segments: readonly CompiledSegment[]): PlayerState {
  const first = segments[0];
  return {
    segments,
    index: 0,
    remainingSec: first?.durationSec ?? 0,
    status: segments.length === 0 ? 'finished' : 'ready',
    isPaused: false,
    wasUnexpectedPause: false,
    elapsedSec: 0,
    activeModerateSec: 0,
    activeVigorousSec: 0,
    extendedRestSec: 0,
    completedSegmentIds: [],
  };
}

export function createPlayerStateFromOccurrence(occurrence: ScheduledOccurrence): PlayerState {
  return createPlayerState(compileSessionTimeline(occurrence));
}

export function currentSegment(state: PlayerState): CompiledSegment | undefined {
  return state.segments[state.index];
}

export function nextSegment(state: PlayerState): CompiledSegment | undefined {
  return state.segments[state.index + 1];
}

export function startPlayer(state: PlayerState): PlayerState {
  if (state.status !== 'ready') return state;
  return { ...state, status: 'running', isPaused: false };
}

export function pausePlayer(state: PlayerState, reason: PauseReason = 'user'): PlayerState {
  if (state.status !== 'running') return state;
  return {
    ...state,
    status: 'paused',
    isPaused: true,
    pauseReason: reason,
    wasUnexpectedPause: reason === 'unexpected',
  };
}

/** Explicit user action: the ONLY way a paused player becomes running again. */
export function resumePlayer(state: PlayerState): PlayerState {
  if (state.status !== 'paused') return state;
  return { ...state, status: 'running', isPaused: false, wasUnexpectedPause: false, pauseReason: undefined };
}

function isActiveAerobic(segment: CompiledSegment): boolean {
  return (
    segment.kind === 'work' &&
    segment.countsAsActiveAerobic &&
    segment.phase !== 'warmup' &&
    segment.phase !== 'cooldown' &&
    segment.phase !== 'mobility'
  );
}

function advance(state: PlayerState): PlayerState {
  const done = currentSegment(state);
  const completedSegmentIds = done ? [...state.completedSegmentIds, done.id] : state.completedSegmentIds;
  let index = state.index + 1;
  while (index < state.segments.length && (state.segments[index]?.durationSec ?? 0) <= 0) {
    index += 1;
  }
  if (index >= state.segments.length) {
    return { ...state, completedSegmentIds, index: state.segments.length - 1, remainingSec: 0, status: 'finished', isPaused: false };
  }
  return {
    ...state,
    completedSegmentIds,
    index,
    remainingSec: state.segments[index]?.durationSec ?? 0,
  };
}

/**
 * Advances the timer by `dtSec` whole seconds. A gap larger than MAX_TICK_GAP_SEC means the app/tab was
 * suspended: the player pauses as an unexpected pause and never auto-starts the next interval.
 */
export function tickPlayer(state: PlayerState, dtSec = 1): PlayerState {
  if (state.status !== 'running') return state;
  if (dtSec <= 0) return state;
  if (dtSec > MAX_TICK_GAP_SEC) return pausePlayer(state, 'unexpected');
  let next = state;
  for (let i = 0; i < dtSec && next.status === 'running'; i += 1) {
    const seg = currentSegment(next);
    if (!seg) return { ...next, status: 'finished' };
    let moderate = next.activeModerateSec;
    let vigorous = next.activeVigorousSec;
    if (isActiveAerobic(seg)) {
      if (seg.intensityTarget.zone >= 4) vigorous += 1;
      else if (seg.intensityTarget.zone >= 2) moderate += 1;
    }
    next = {
      ...next,
      elapsedSec: next.elapsedSec + 1,
      activeModerateSec: moderate,
      activeVigorousSec: vigorous,
      remainingSec: Math.max(0, next.remainingSec - 1),
    };
    if (next.remainingSec <= 0) next = advance(next);
  }
  return next;
}

/** +15s recovery on a rest segment; never changes planned completion. */
export function extendRecovery(state: PlayerState, extraSec = EXTEND_REST_SEC): PlayerState {
  const seg = currentSegment(state);
  if (!seg || seg.kind !== 'rest') return state;
  if (state.status !== 'running' && state.status !== 'paused') return state;
  return {
    ...state,
    remainingSec: state.remainingSec + extraSec,
    extendedRestSec: state.extendedRestSec + extraSec,
  };
}

export function stopPlayer(state: PlayerState, reason: StopReason): PlayerState {
  if (state.status === 'finished' || state.status === 'stopped') return state;
  return { ...state, status: 'stopped', isPaused: false, stopReason: reason };
}

/** Replaces a variant in the current (if not yet complete) and all remaining segments. */
export function replaceRemainingVariant(
  state: PlayerState,
  fromVariantId: string,
  toVariantId: string,
  toLabel: string,
): PlayerState {
  const segments = state.segments.map((seg, i) =>
    i >= state.index && seg.variantId === fromVariantId
      ? { ...seg, variantId: toVariantId, label: toLabel }
      : seg,
  );
  return { ...state, segments };
}

export function totalPlannedSec(state: PlayerState): number {
  return state.segments.reduce((sum, s) => sum + s.durationSec, 0);
}

export function completedPlannedSec(state: PlayerState): number {
  const done = new Set(state.completedSegmentIds);
  let sum = 0;
  state.segments.forEach((seg, i) => {
    if (done.has(seg.id)) {
      sum += seg.durationSec;
    } else if (i === state.index && state.status !== 'finished') {
      sum += Math.max(0, seg.durationSec - state.remainingSec);
    }
  });
  return sum;
}

export function completionPct(state: PlayerState): number {
  const total = totalPlannedSec(state);
  if (state.status === 'finished') return 100;
  if (total <= 0) return 0;
  return Math.min(100, Math.round((completedPlannedSec(state) / total) * 100));
}

export function playerProgress01(state: PlayerState): number {
  const total = totalPlannedSec(state);
  if (total <= 0) return 0;
  return Math.min(1, completedPlannedSec(state) / total);
}

/** Time-weighted zone samples for the live sparkline. */
export function timelineZones(segments: readonly CompiledSegment[], samples = 24): Zone[] {
  const total = segments.reduce((sum, s) => sum + s.durationSec, 0);
  if (total <= 0 || segments.length === 0) return [];
  const zones: Zone[] = [];
  for (let i = 0; i < samples; i += 1) {
    const t = ((i + 0.5) / samples) * total;
    let acc = 0;
    let zone: Zone = segments[0]?.intensityTarget.zone ?? 1;
    for (const seg of segments) {
      acc += seg.durationSec;
      if (t <= acc) {
        zone = seg.intensityTarget.zone;
        break;
      }
    }
    zones.push(zone);
  }
  return zones;
}

export interface BuildResultOptions {
  occurrenceId: string;
  completedAt: string;
  feedbackEffort: EffortFeedback;
  painFlags?: Array<{ joint: Joint; score: number }>;
  symptomRouteTriggered?: SafetyState;
}

export function buildSessionResult(state: PlayerState, opts: BuildResultOptions): SessionResult {
  const result: SessionResult = {
    occurrenceId: opts.occurrenceId,
    completedAt: opts.completedAt,
    elapsedSec: state.elapsedSec,
    activeModerateSec: state.activeModerateSec,
    activeVigorousSec: state.activeVigorousSec,
    completionPct: completionPct(state),
    feedbackEffort: opts.feedbackEffort,
  };
  if (opts.painFlags && opts.painFlags.length > 0) result.painFlags = opts.painFlags;
  const route = opts.symptomRouteTriggered ?? (state.stopReason === 'emergency' ? 'emergency' : undefined);
  if (route) result.symptomRouteTriggered = route;
  return result;
}
