import { describe, expect, it, vi } from 'vitest';

vi.mock('react-native', () => ({ Platform: { OS: 'web' } }));

import {
  parseSafetyDecision,
  parseScheduledOccurrence,
  parseSessionResult,
  parseUserProfile,
  parseValidList,
  parseWeekPlan,
} from '../src/domain/guards';
import type {
  SafetyDecision,
  ScheduledOccurrence,
  SessionResult,
  UserProfile,
  WeekPlan,
} from '../src/domain/types';
import { resetWorkoutData } from '../src/state/reset-data';
import {
  AsyncStorageWorkoutRepository,
  createMemoryStorageBackend,
} from '../src/storage/async-storage-repo';

const NOW = new Date('2026-12-20T12:00:00Z');

const VALID_PROFILE: UserProfile = {
  id: 'user-1',
  goalPrimary: 'stamina',
  ageYears: 34,
  weightKg: 78,
  heightCm: 176,
  displayWeight: true,
  preferredUnit: 'metric',
  sessionFormat: 'standard_30m',
  daysPerWeek: 3,
  preferredWindows: ['morning', 'evening'],
  bedtimeLocal: '23:00',
  timezone: 'Europe/Berlin',
  equipment: ['chair', 'mat'],
  capacityTier: 2,
  jointFlags: [{ joint: 'knee', severity: 1 }],
  conditionFlags: ['htn'],
  capabilityFlags: ['floor_ok'],
  intensityDisplay: 'talk',
};

const VALID_SAFETY: SafetyDecision = {
  state: 'eligible',
  assessedAt: '2026-12-20T10:00:00Z',
  policyVersion: '1.0.0',
  maxImpactTier: 2,
  maxZone: 4,
  excludedTags: ['plyometric'],
  noRapidFloorTransitions: false,
  lateVigorousBufferMin: 120,
  reassessOnChange: true,
};

const VALID_OCCURRENCE: ScheduledOccurrence = {
  id: 'occ-1',
  userId: 'user-1',
  templateVersion: '1.0.0',
  localDate: '2026-12-21',
  localTime: '08:00',
  timezone: 'Europe/Berlin',
  durationCapSec: 1800,
  curvePreset: 'ramp_up',
  blocks: [
    {
      id: 'blk-1',
      phase: 'main',
      structure: {
        type: 'intervals',
        workSec: 30,
        restSec: 30,
        rounds: 4,
        includeLastRest: false,
        restZone: 1,
      },
      curve: { shape: 'ramp_up', startZone: 1, peakZone: 3 },
      intensityTarget: { zone: 2, rpeRange: [4, 5], talkCue: 'full_sentences' },
      optional: false,
      stations: [{ variantId: 'chair_sit_to_stand', dose: { seconds: 30 } }],
    },
  ],
  state: 'planned',
};

const VALID_PLAN: WeekPlan = {
  id: 'week-1',
  userId: 'user-1',
  weekStartDate: '2026-12-21',
  timezone: 'Europe/Berlin',
  templateId: 'stamina_v1',
  templateVersion: '1.0.0',
  safetyPolicyVersion: '1.0.0',
  isCalibrationWeek: true,
  targetActiveAerobicMin: 60,
  occurrences: [VALID_OCCURRENCE],
  uncoveredMovementGaps: [],
  generatedAt: '2026-12-20T11:00:00Z',
};

const VALID_RESULT: SessionResult = {
  occurrenceId: 'occ-1',
  completedAt: '2026-12-21T08:30:00Z',
  elapsedSec: 1800,
  activeModerateSec: 900,
  activeVigorousSec: 120,
  completionPct: 100,
  feedbackEffort: 'just_right',
  painFlags: [{ joint: 'knee', score: 2 }],
};

describe('domain runtime persistence parsers', () => {
  it('accepts valid records and strips unexpected extra keys', () => {
    expect(parseUserProfile({ ...VALID_PROFILE, extraTampered: 'evil' })).toEqual(VALID_PROFILE);
    expect(parseSafetyDecision({ ...VALID_SAFETY, extraTampered: 123 })).toEqual(VALID_SAFETY);
    expect(parseScheduledOccurrence({ ...VALID_OCCURRENCE, extraTampered: true })).toEqual(VALID_OCCURRENCE);
    expect(parseWeekPlan({ ...VALID_PLAN, extraTampered: {} })).toEqual(VALID_PLAN);
    expect(parseSessionResult({ ...VALID_RESULT, extraTampered: [] })).toEqual(VALID_RESULT);
  });

  it('rejects tampered fields, invalid enums, negative SI values, and bad dates/times', () => {
    expect(parseUserProfile({ ...VALID_PROFILE, weightKg: -5 })).toBeNull();
    expect(parseUserProfile({ ...VALID_PROFILE, daysPerWeek: 9 })).toBeNull();
    expect(parseUserProfile({ ...VALID_PROFILE, bedtimeLocal: '25:99' })).toBeNull();
    expect(parseUserProfile({ ...VALID_PROFILE, goalPrimary: 'fly_to_moon' })).toBeNull();
    expect(parseUserProfile({ ...VALID_PROFILE, jointFlags: [{ joint: 'knee', severity: 9 }] })).toBeNull();

    expect(parseSafetyDecision({ ...VALID_SAFETY, state: 'bypassed' })).toBeNull();
    expect(parseSafetyDecision({ ...VALID_SAFETY, maxZone: 9 })).toBeNull();
    expect(parseSafetyDecision({ ...VALID_SAFETY, excludedTags: [42] })).toBeNull();

    expect(parseScheduledOccurrence({ ...VALID_OCCURRENCE, localDate: '2026-02-30' })).toBeNull();
    expect(parseScheduledOccurrence({ ...VALID_OCCURRENCE, localTime: '99:00' })).toBeNull();
    expect(parseScheduledOccurrence({ ...VALID_OCCURRENCE, blocks: [{ id: 'bad' }] })).toBeNull();

    expect(parseWeekPlan({ ...VALID_PLAN, weekStartDate: 'not-a-date' })).toBeNull();
    expect(parseWeekPlan({ ...VALID_PLAN, occurrences: [{ id: 'broken' }] })).toBeNull();

    expect(parseSessionResult({ ...VALID_RESULT, elapsedSec: -10 })).toBeNull();
    expect(parseSessionResult({ ...VALID_RESULT, feedbackEffort: 'extreme' })).toBeNull();
  });

  it('parseValidList drops corrupt records and returns empty array for non-arrays', () => {
    expect(parseValidList('not-an-array', parseSessionResult)).toEqual([]);
    expect(parseValidList([VALID_RESULT, { occurrenceId: '' }, null, 42], parseSessionResult)).toEqual([
      VALID_RESULT,
    ]);
  });
});

describe('AsyncStorageWorkoutRepository corrupt/truncated persistence reads', () => {
  it('returns null for truncated or tampered profile, safety decision, and week plan', async () => {
    const backend = createMemoryStorageBackend();
    await backend.setItem('workout:schemaVersion', '1');
    await backend.setItem('workout:profile', '{"id":"user-1","weightKg":');
    await backend.setItem('workout:safety:latest', JSON.stringify({ state: 'hacked', maxZone: 99 }));
    await backend.setItem('workout:weekplan:2026-12-21', JSON.stringify({ id: 'w1', weekStartDate: '2026-12-21' }));

    const repo = new AsyncStorageWorkoutRepository({ backend, now: () => NOW });

    expect(await repo.getProfile()).toBeNull();
    expect(await repo.getLatestSafetyDecision()).toBeNull();
    expect(await repo.getWeekPlan('2026-12-21')).toBeNull();
  });

  it('drops corrupt occurrence, session result, and rollup entries without crashing', async () => {
    const backend = createMemoryStorageBackend();
    await backend.setItem('workout:schemaVersion', '1');
    await backend.setItem(
      'workout:occ:2026-12-21',
      JSON.stringify([VALID_OCCURRENCE, { id: 'corrupt', localDate: 'bad' }, null]),
    );
    await backend.setItem('workout:occ:2026-12-22', '{"truncated":');
    await backend.setItem(
      'workout:results:2026-12',
      JSON.stringify([VALID_RESULT, { occurrenceId: 'bad', elapsedSec: -1 }, 'junk']),
    );
    await backend.setItem('workout:rollup:2026-12-14', JSON.stringify({ weekStartDate: 'bad', sessions: -3 }));

    const repo = new AsyncStorageWorkoutRepository({ backend, now: () => NOW });

    expect(await repo.listOccurrences('2026-12-20', '2026-12-25')).toEqual([VALID_OCCURRENCE]);
    expect(await repo.listSessionResults()).toEqual([VALID_RESULT]);
    expect(await repo.listWeeklyRollups()).toEqual([]);
  });
});

describe('resetWorkoutData', () => {
  it('cancels alarms and snack reminders, clears all repository keys, and re-runs migration', async () => {
    const backend = createMemoryStorageBackend();
    const repo = new AsyncStorageWorkoutRepository({ backend, now: () => NOW });
    await repo.saveProfile(VALID_PROFILE);
    await repo.saveSafetyDecision(VALID_SAFETY);
    await repo.saveWeekPlan(VALID_PLAN);
    await repo.appendSessionResult(VALID_RESULT);
    await backend.setItem('workout:v1:alarm_reminders', 'true');
    await backend.setItem('workout:v1:snack_reminders', '{"enabled":true}');
    await backend.setItem('foreign:key', 'keep');

    const calls: string[] = [];
    await resetWorkoutData(repo, {
      cancelAlarms: async () => {
        calls.push('cancelAlarms');
      },
      cancelSnacks: async () => {
        calls.push('cancelSnacks');
      },
    });

    expect(calls).toEqual(['cancelAlarms', 'cancelSnacks']);
    expect(await repo.getProfile()).toBeNull();
    expect(await repo.getLatestSafetyDecision()).toBeNull();
    expect(await repo.getWeekPlan('2026-12-21')).toBeNull();
    expect(await repo.listSessionResults()).toEqual([]);
    expect(await repo.getSchemaVersion()).toBe(1);
    expect(await backend.getItem('workout:v1:alarm_reminders')).toBeNull();
    expect(await backend.getItem('workout:v1:snack_reminders')).toBeNull();
    expect(await backend.getItem('foreign:key')).toBe('keep');
  });

  it('still clears storage and migrates if a notification cancellation rejects', async () => {
    const backend = createMemoryStorageBackend();
    const repo = new AsyncStorageWorkoutRepository({ backend, now: () => NOW });
    await repo.saveProfile(VALID_PROFILE);

    const cancelSnacks = vi.fn(async () => undefined);
    await resetWorkoutData(repo, {
      cancelAlarms: async () => {
        throw new Error('native notifications unavailable');
      },
      cancelSnacks,
    });

    expect(cancelSnacks).toHaveBeenCalledTimes(1);
    expect(await repo.getProfile()).toBeNull();
    expect(await repo.getSchemaVersion()).toBe(1);
  });
});
