import { describe, expect, it } from 'vitest';
import { adaptationMessage, formatClock, intensityCue } from '../src/components/player/player-helpers';
import { dayPillLabel, snackProgress, todayLocalDate } from '../src/components/home/home-helpers';
import type { IntensityTarget, ScheduledOccurrence } from '../src/domain/types';

const target: IntensityTarget = { zone: 3, rpeRange: [4, 5], talkCue: 'short_phrases' };

function occ(id: string, state: ScheduledOccurrence['state'], slotGroupId?: string): ScheduledOccurrence {
  return {
    id,
    userId: 'u',
    templateVersion: '1',
    localDate: '2026-04-06',
    timezone: 'UTC',
    slotGroupId,
    durationCapSec: 300,
    curvePreset: 'flat',
    blocks: [],
    state,
  };
}

describe('home/player helpers', () => {
  it('intensity cue never shows raw heart rate', () => {
    for (const mode of ['talk', 'rpe', 'hr'] as const) {
      expect(intensityCue(target, mode)).not.toMatch(/bpm|heart/i);
    }
    expect(intensityCue(target, 'rpe')).toContain('4–5');
    expect(intensityCue(target, 'talk')).toContain('short phrases');
  });

  it('formats clock and logs active minutes', () => {
    expect(formatClock(125)).toBe('2:05');
    const msg = adaptationMessage(null, { activeModerateSec: 12 * 60, activeVigorousSec: 0 });
    expect(msg).toBe('Logged 12 active moderate min');
  });

  it('counts snack progress and picks the next snack', () => {
    const p = snackProgress([occ('a', 'completed', 'g'), occ('b', 'planned', 'g'), occ('c', 'planned', 'g')]);
    expect(p).toMatchObject({ done: 1, total: 3 });
    expect(p.next?.id).toBe('b');
  });

  it('labels rest and completed days', () => {
    expect(dayPillLabel([])).toBe('Rest');
    expect(dayPillLabel([occ('a', 'completed')])).toBe('Done');
  });

  it('formats local date', () => {
    expect(todayLocalDate(new Date(2026, 3, 6, 23, 59))).toBe('2026-04-06');
  });
});
