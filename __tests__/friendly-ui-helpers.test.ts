import { describe, expect, it } from 'vitest';
import {
  describeEffortCurve,
  peakZone,
  plainZoneText,
  smoothZones,
  zoneWord,
} from '../src/components/effort-helpers';
import {
  dayStatus,
  formatLongDate,
  greetingFor,
  weekHeadline,
  weekProgress,
  weekdayShort,
} from '../src/components/home/home-helpers';
import { blockProgress, repsText, segmentElapsed01 } from '../src/components/player/player-helpers';
import type { CompiledSegment, IntensityTarget, ScheduledOccurrence } from '../src/domain/types';

const target: IntensityTarget = { zone: 2, rpeRange: [3, 4], talkCue: 'full_sentences' };

function occ(id: string, localDate: string, state: ScheduledOccurrence['state'], slotGroupId?: string): ScheduledOccurrence {
  return {
    id,
    userId: 'u',
    templateVersion: '1',
    localDate,
    timezone: 'UTC',
    slotGroupId,
    durationCapSec: 300,
    curvePreset: 'flat',
    blocks: [],
    state,
  };
}

function seg(id: string, blockId: string, kind: CompiledSegment['kind'] = 'work'): CompiledSegment {
  return {
    id,
    blockId,
    phase: 'main',
    kind,
    label: id,
    durationSec: 30,
    roundIndex: 1,
    totalRounds: 1,
    intensityTarget: target,
    countsAsActiveAerobic: true,
  };
}

describe('effort helpers', () => {
  it('maps zones to the plain-language user labels', () => {
    expect(zoneWord(1)).toBe('Easy');
    expect(zoneWord(3)).toBe('Brisk');
    expect(zoneWord(5)).toBe('All-out');
  });

  it('describes a ramp without zone numbers', () => {
    const text = describeEffortCurve([1, 2, 3, 2, 1]);
    expect(text).toBe('Starts easy, builds to brisk, then eases back to easy.');
    expect(text).not.toMatch(/Z\d|zone/i);
    expect(describeEffortCurve([2, 2, 2])).toBe('Holds steady the whole way.');
    expect(describeEffortCurve([1, 3, 1], 0.5)).toContain('Right now: brisk.');
    expect(describeEffortCurve([])).toBe('No effort plan yet.');
  });

  it('finds the peak and smooths without changing length', () => {
    expect(peakZone([1, 4, 2])).toBe(4);
    expect(peakZone([])).toBeUndefined();
    const smoothed = smoothZones([1, 1, 5, 1, 1]);
    expect(smoothed).toHaveLength(5);
    expect(Math.max(...smoothed)).toBeLessThan(5);
  });

  it('rewrites engine copy into words', () => {
    expect(plainZoneText('capped at Z1–Z3')).toBe('capped at easy–brisk');
    expect(plainZoneText('within safety ceiling (max Z4).')).toBe('within safety ceiling (max hard).');
    expect(plainZoneText('Switch to Steady Z2')).toBe('Switch to Steady');
    expect(plainZoneText('No zones here')).toBe('No zones here');
  });
});

describe('home display helpers', () => {
  it('greets by time of day', () => {
    expect(greetingFor(new Date(2026, 0, 1, 8))).toBe('Good morning');
    expect(greetingFor(new Date(2026, 0, 1, 14))).toBe('Good afternoon');
    expect(greetingFor(new Date(2026, 0, 1, 20))).toBe('Good evening');
  });

  it('formats local dates without locale dependence', () => {
    expect(formatLongDate('2026-12-20')).toBe('Sunday, 20 December');
    expect(weekdayShort('2026-12-21')).toBe('Mon');
  });

  it('summarises day status', () => {
    expect(dayStatus([])).toBe('rest');
    expect(dayStatus([occ('a', '2026-12-21', 'completed')])).toBe('done');
    expect(dayStatus([occ('a', '2026-12-21', 'skipped')])).toBe('skipped');
    expect(dayStatus([occ('a', '2026-12-21', 'completed'), occ('b', '2026-12-21', 'planned')])).toBe('planned');
  });

  it('counts weekly progress and only this week’s active minutes', () => {
    const plan = {
      weekStartDate: '2026-12-21',
      targetActiveAerobicMin: 150,
      occurrences: [
        occ('a', '2026-12-21', 'completed'),
        occ('b', '2026-12-23', 'planned'),
        occ('c', '2026-12-25', 'skipped'),
      ],
    };
    const p = weekProgress(plan, [
      { completedAt: '2026-12-21T12:00:00', activeModerateSec: 900, activeVigorousSec: 300 },
      { completedAt: '2026-12-10T12:00:00', activeModerateSec: 6000, activeVigorousSec: 0 },
    ]);
    expect(p).toEqual({ done: 1, total: 2, unit: 'sessions', activeMin: 20, targetMin: 150 });
    expect(weekHeadline(p)).toBe('One more session to finish the week');
    expect(weekHeadline({ done: 2, total: 2, unit: 'sessions' })).toBe('Week complete — amazing work!');
    expect(weekHeadline({ done: 0, total: 0, unit: 'sessions' })).toBe('A gentle week of rest');
    expect(weekHeadline({ done: 3, total: 20, unit: 'snacks' })).toBe('17 snacks to go this week');
  });
});

describe('player display helpers', () => {
  it('marks block progress in order', () => {
    const segments = [seg('1', 'warm'), seg('2', 'main'), seg('3', 'main', 'rest'), seg('4', 'cool')];
    expect(blockProgress(segments, 0)).toEqual(['current', 'upcoming', 'upcoming']);
    expect(blockProgress(segments, 2)).toEqual(['done', 'current', 'upcoming']);
    expect(blockProgress(segments, 4)).toEqual(['done', 'done', 'done']);
  });

  it('computes elapsed fraction and rep targets', () => {
    expect(segmentElapsed01(40, 30)).toBeCloseTo(0.25);
    expect(segmentElapsed01(0, 0)).toBe(1);
    expect(repsText({ targetReps: 10, perSide: true })).toBe('10 reps per side');
    expect(repsText({ targetRepRange: [8, 12] })).toBe('8–12 reps');
    expect(repsText({})).toBeUndefined();
  });
});
