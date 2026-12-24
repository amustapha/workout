import { describe, expect, it } from 'vitest';
import type { CompiledSegment, Zone } from '../src/domain/types';
import {
  EXTEND_REST_SEC,
  MAX_TICK_GAP_SEC,
  buildSessionResult,
  completionPct,
  compileWeekPlan,
  computeWallClockTick,
  createPlayerState,
  createPlayerStateFromOccurrence,
  createWallClockAnchor,
  currentSegment,
  evaluateSafetyTriage,
  extendRecovery,
  pausePlayer,
  replaceRemainingVariant,
  resumePlayer,
  startPlayer,
  stopPlayer,
  tickPlayer,
  timelineZones,
} from '../src/engine';
import type { UserProfile } from '../src/domain/types';

function seg(
  id: string,
  kind: CompiledSegment['kind'],
  phase: CompiledSegment['phase'],
  durationSec: number,
  zone: Zone,
  counts: boolean,
): CompiledSegment {
  return {
    id,
    blockId: `b_${phase}`,
    phase,
    kind,
    variantId: kind === 'work' ? 'cd_seated_march' : undefined,
    label: id,
    durationSec,
    roundIndex: 1,
    totalRounds: 1,
    intensityTarget: { zone, rpeRange: [2, 3], talkCue: 'full_sentences' },
    countsAsActiveAerobic: counts,
  };
}

const TIMELINE: CompiledSegment[] = [
  seg('warm', 'work', 'warmup', 5, 1, false),
  seg('mod', 'work', 'main', 10, 3, true),
  seg('rest', 'rest', 'main', 5, 1, false),
  seg('vig', 'work', 'main', 6, 4, true),
  seg('cool', 'work', 'cooldown', 4, 1, false),
];

function run(state: ReturnType<typeof createPlayerState>, sec: number) {
  let s = state;
  for (let i = 0; i < sec; i += 1) s = tickPlayer(s, 1);
  return s;
}

describe('player state machine', () => {
  it('does not tick until started and progresses through the timeline', () => {
    const ready = createPlayerState(TIMELINE);
    expect(tickPlayer(ready).elapsedSec).toBe(0);
    let s = startPlayer(ready);
    s = run(s, 5);
    expect(currentSegment(s)?.id).toBe('mod');
    expect(s.completedSegmentIds).toEqual(['warm']);
    s = run(s, 25);
    expect(s.status).toBe('finished');
    expect(s.elapsedSec).toBe(30);
    expect(completionPct(s)).toBe(100);
  });

  it('counts active moderate/vigorous seconds only on aerobic work segments', () => {
    const s = run(startPlayer(createPlayerState(TIMELINE)), 30);
    expect(s.activeModerateSec).toBe(10);
    expect(s.activeVigorousSec).toBe(6);
    expect(s.elapsedSec).toBe(30);
  });

  it('never counts warm-up, cool-down, or rest even if flagged aerobic', () => {
    const sneaky: CompiledSegment[] = [
      seg('w', 'work', 'warmup', 5, 3, true),
      seg('r', 'rest', 'main', 5, 3, true),
      seg('c', 'work', 'cooldown', 5, 4, true),
    ];
    const s = run(startPlayer(createPlayerState(sneaky)), 15);
    expect(s.activeModerateSec).toBe(0);
    expect(s.activeVigorousSec).toBe(0);
  });

  it('does not accumulate time while paused', () => {
    let s = run(startPlayer(createPlayerState(TIMELINE)), 7);
    s = pausePlayer(s);
    const before = s.elapsedSec;
    s = run(s, 10);
    expect(s.elapsedSec).toBe(before);
    expect(s.isPaused).toBe(true);
    expect(s.wasUnexpectedPause).toBe(false);
  });

  it('unexpected pause (tick gap) never auto-restarts the next work interval', () => {
    let s = run(startPlayer(createPlayerState(TIMELINE)), 14);
    expect(currentSegment(s)?.id).toBe('mod');
    s = tickPlayer(s, 60);
    expect(s.status).toBe('paused');
    expect(s.wasUnexpectedPause).toBe(true);
    const frozen = s;
    s = run(s, 120);
    expect(s).toEqual(frozen);
    s = resumePlayer(s);
    expect(s.status).toBe('running');
    expect(s.wasUnexpectedPause).toBe(false);
  });

  it('an unexpected pause landing in rest still requires explicit Resume before the next work segment', () => {
    let s = run(startPlayer(createPlayerState(TIMELINE)), 16);
    expect(currentSegment(s)?.kind).toBe('rest');
    s = pausePlayer(s, 'unexpected');
    s = run(s, 30);
    expect(currentSegment(s)?.kind).toBe('rest');
    expect(s.isPaused).toBe(true);
  });

  it('+15s recovery extends only rest segments and does not penalise completion', () => {
    let s = run(startPlayer(createPlayerState(TIMELINE)), 15);
    expect(currentSegment(s)?.kind).toBe('rest');
    const remainingBefore = s.remainingSec;
    s = extendRecovery(s);
    expect(s.remainingSec).toBe(remainingBefore + EXTEND_REST_SEC);
    expect(s.extendedRestSec).toBe(EXTEND_REST_SEC);
    s = run(s, 5 + EXTEND_REST_SEC + 6 + 4);
    expect(s.status).toBe('finished');
    expect(completionPct(s)).toBe(100);
    expect(s.activeVigorousSec).toBe(6);
  });

  it('ignores extend on non-rest segments', () => {
    const s = run(startPlayer(createPlayerState(TIMELINE)), 6);
    expect(extendRecovery(s)).toBe(s);
  });

  it('emergency stop halts the timer and records a partial result with symptom route', () => {
    let s = run(startPlayer(createPlayerState(TIMELINE)), 12);
    s = stopPlayer(s, 'emergency');
    expect(s.status).toBe('stopped');
    expect(run(s, 10).elapsedSec).toBe(12);
    const result = buildSessionResult(s, {
      occurrenceId: 'occ1',
      completedAt: '2026-04-01T08:00:00Z',
      feedbackEffort: 'too_hard',
    });
    expect(result.symptomRouteTriggered).toBe('emergency');
    expect(result.completionPct).toBeLessThan(100);
    expect(result.completionPct).toBeGreaterThan(0);
    expect(result.activeModerateSec).toBe(7);
  });

  it('pain stop saves partial work with pain flags and no symptom route', () => {
    let s = run(startPlayer(createPlayerState(TIMELINE)), 18);
    s = stopPlayer(s, 'pain');
    const result = buildSessionResult(s, {
      occurrenceId: 'occ1',
      completedAt: '2026-04-01T08:00:00Z',
      feedbackEffort: 'too_hard',
      painFlags: [{ joint: 'knee', score: 6 }],
    });
    expect(result.painFlags).toEqual([{ joint: 'knee', score: 6 }]);
    expect(result.symptomRouteTriggered).toBeUndefined();
    expect(result.activeModerateSec).toBe(10);
    expect(result.completionPct).toBe(Math.round((18 / 30) * 100));
  });

  it('swaps a variant only in remaining segments', () => {
    let s = run(startPlayer(createPlayerState(TIMELINE)), 6);
    s = replaceRemainingVariant(s, 'cd_seated_march', 'cd_step_touch', 'Step touch');
    expect(s.segments[0]?.variantId).toBe('cd_seated_march');
    expect(s.segments[1]?.variantId).toBe('cd_step_touch');
    expect(s.segments[3]?.label).toBe('Step touch');
  });

  it('builds sparkline zones across the full timeline', () => {
    const zones = timelineZones(TIMELINE, 6);
    expect(zones).toHaveLength(6);
    expect(Math.max(...zones)).toBe(4);
  });

  it('drives from a compiled real occurrence and finishes with consistent accounting', () => {
    const profile: UserProfile = {
      id: 'u',
      goalPrimary: 'get_in_shape',
      ageYears: 36,
      weightKg: 78,
      displayWeight: false,
      preferredUnit: 'metric',
      sessionFormat: 'standard_30m',
      daysPerWeek: 3,
      preferredWindows: ['morning'],
      timezone: 'Europe/Berlin',
      equipment: [],
      capacityTier: 2,
      jointFlags: [],
      conditionFlags: [],
      capabilityFlags: ['floor_ok'],
      intensityDisplay: 'talk',
    };
    const safety = evaluateSafetyTriage({ assessedAt: '2026-04-01T08:00:00Z' }, profile);
    const plan = compileWeekPlan(profile, safety, '2026-04-06');
    const occ = plan.occurrences[0];
    expect(occ).toBeDefined();
    let s = startPlayer(createPlayerStateFromOccurrence(occ!));
    const total = s.segments.reduce((a, x) => a + x.durationSec, 0);
    s = run(s, total + 5);
    expect(s.status).toBe('finished');
    expect(s.elapsedSec).toBe(total);
    expect(s.activeModerateSec + s.activeVigorousSec).toBeLessThanOrEqual(total);
  });

  it('tracks wall-clock elapsed seconds without cumulative drift across jittery ticks', () => {
    const startMs = 1_700_000_000_000;
    let anchor = createWallClockAnchor(startMs);
    let state = startPlayer(createPlayerState([seg('long', 'work', 'main', 120, 3, true)]));

    // Simulate 25 callbacks each firing 40ms late (1040ms apart = 26_000ms total wall time).
    let nowMs = startMs;
    for (let i = 0; i < 25; i += 1) {
      nowMs += 1040;
      const tick = computeWallClockTick(anchor, nowMs);
      anchor = tick.anchor;
      if (tick.dtSec > 0) {
        state = tickPlayer(state, tick.dtSec);
      }
    }
    expect(state.elapsedSec).toBe(26);
    expect(state.remainingSec).toBe(94);

    // Sub-second polls dispatch only when whole seconds cross.
    let dispatches = 0;
    for (let i = 0; i < 4; i += 1) {
      nowMs += 250;
      const tick = computeWallClockTick(anchor, nowMs);
      anchor = tick.anchor;
      if (tick.dtSec > 0) {
        dispatches += 1;
        state = tickPlayer(state, tick.dtSec);
      }
    }
    expect(dispatches).toBe(1);
    expect(state.elapsedSec).toBe(27);
  });

  it('triggers unexpected pause on wall-clock suspend gaps and re-anchors cleanly on clock rollback', () => {
    const startMs = 1_700_000_000_000;
    let anchor = createWallClockAnchor(startMs);
    let state = startPlayer(createPlayerState(TIMELINE));

    // Advance 4s normally.
    const t1 = computeWallClockTick(anchor, startMs + 2000);
    anchor = t1.anchor;
    state = tickPlayer(state, t1.dtSec);
    const t2 = computeWallClockTick(anchor, startMs + 4000);
    anchor = t2.anchor;
    state = tickPlayer(state, t2.dtSec);
    expect(currentSegment(state)?.id).toBe('warm');
    expect(state.remainingSec).toBe(1);

    // Clock rollback does not advance or stall.
    const rollback = computeWallClockTick(anchor, startMs + 3000);
    expect(rollback.dtSec).toBe(0);
    anchor = rollback.anchor;

    // Suspend gap > MAX_TICK_GAP_SEC pauses without advancing into the next segment.
    const suspend = computeWallClockTick(anchor, startMs + 3000 + (MAX_TICK_GAP_SEC + 2) * 1000);
    expect(suspend.dtSec).toBeGreaterThan(MAX_TICK_GAP_SEC);
    state = tickPlayer(state, suspend.dtSec);
    expect(state.status).toBe('paused');
    expect(state.wasUnexpectedPause).toBe(true);
    expect(currentSegment(state)?.id).toBe('warm');
    expect(state.remainingSec).toBe(1);
  });
});
