import { describe, expect, it, vi } from 'vitest';
import { MOVEMENT_VARIANTS } from '../src/data/exercises';
import { EXPANDED_SPECS } from '../src/data/exercises-expanded';
import {
  FRAME_KEYS,
  ILLUSTRATION_POSES,
  ILLUSTRATION_VIEWBOX,
  getFrameCaption,
  getIllustrationPose,
} from '../src/data/illustration-poses';
import { sampleCurveZones, describeIntensityCurve } from '../src/data/intensity-sampling';
import {
  MUSCLE_REGIONS,
  describeMuscleRoles,
  resolveGroupRoles,
} from '../src/data/muscle-map-geometry';
import { MUSCLE_DISPLAY_GROUPS } from '../src/domain/types';
import type { SafetyDecision, ScheduledOccurrence, SessionResult, UserProfile, WeekPlan } from '../src/domain/types';
import {
  AsyncStorageWorkoutRepository,
  createMemoryStorageBackend,
  StorageSchemaError,
  type StorageMigration,
} from '../src/storage/async-storage-repo';
import { computeSnackReminderSlots, isWithinQuietHours } from '../src/platform/reminder-schedule';

const NOW = new Date('2026-12-20T12:00:00Z');
const make = (extra = {}) =>
  new AsyncStorageWorkoutRepository({ backend: createMemoryStorageBackend(), now: () => NOW, ...extra });

const profile: UserProfile = {
  id: 'u1',
  goalPrimary: 'stamina',
  ageYears: 35,
  weightKg: 80,
  displayWeight: false,
  preferredUnit: 'metric',
  sessionFormat: 'standard_30m',
  daysPerWeek: 3,
  preferredWindows: ['morning'],
  timezone: 'UTC',
  equipment: ['chair'],
  capacityTier: 1,
  jointFlags: [],
  conditionFlags: [],
  capabilityFlags: [],
  intensityDisplay: 'talk',
};

const safetyDecision: SafetyDecision = {
  state: 'eligible',
  assessedAt: '2026-12-20T10:00:00Z',
  policyVersion: 'p1',
  maxImpactTier: 1,
  maxZone: 3,
  excludedTags: [],
  noRapidFloorTransitions: false,
  lateVigorousBufferMin: 120,
  reassessOnChange: true,
};

const occ = (id: string, localDate: string, localTime?: string): ScheduledOccurrence => {
  const base: ScheduledOccurrence = {
    id,
    userId: 'u1',
    templateVersion: '1.0.0',
    localDate,
    timezone: 'UTC',
    durationCapSec: 1800,
    curvePreset: 'flat',
    blocks: [],
    state: 'planned',
  };
  if (localTime !== undefined) base.localTime = localTime;
  return base;
};

const weekPlan: WeekPlan = {
  id: 'w1',
  userId: 'u1',
  weekStartDate: '2026-12-14',
  timezone: 'UTC',
  templateId: 'stamina_v1',
  templateVersion: '1.0.0',
  safetyPolicyVersion: 'p1',
  isCalibrationWeek: true,
  targetActiveAerobicMin: 60,
  occurrences: [],
  uncoveredMovementGaps: [],
  generatedAt: '2026-12-14T08:00:00Z',
};
const result = (completedAt: string, extra: Partial<SessionResult> = {}): SessionResult => ({
  occurrenceId: `o-${completedAt}`,
  completedAt,
  elapsedSec: 600,
  activeModerateSec: 300,
  activeVigorousSec: 60,
  completionPct: 100,
  feedbackEffort: 'just_right',
  ...extra,
});

describe('AsyncStorageWorkoutRepository', () => {
  it('migrates a fresh store to the current schema', async () => {
    const repo = make();
    expect(await repo.getSchemaVersion()).toBe(0);
    await repo.migrateIfNeeded();
    expect(await repo.getSchemaVersion()).toBe(1);
  });

  it('round-trips profile, safety decision and week plan', async () => {
    const repo = make();
    expect(await repo.getProfile()).toBeNull();
    await repo.saveProfile(profile);
    expect(await repo.getProfile()).toEqual(profile);

    await repo.saveSafetyDecision(safetyDecision);
    expect(await repo.getLatestSafetyDecision()).toEqual(safetyDecision);

    await repo.saveWeekPlan(weekPlan);
    expect(await repo.getWeekPlan('2026-12-14')).toEqual(weekPlan);
    expect(await repo.getWeekPlan('2026-12-21')).toBeNull();
  });

  it('upserts occurrences, filters by date range and moves rescheduled ones', async () => {
    const repo = make();
    await repo.upsertOccurrence(occ('a', '2026-12-15', '09:00'));
    await repo.upsertOccurrence(occ('b', '2026-12-16'));
    await repo.upsertOccurrence(occ('a', '2026-12-15', '18:00'));
    await repo.upsertOccurrence(occ('c', '2026-12-30'));
    const list = await repo.listOccurrences('2026-12-14', '2026-12-20');
    expect(list.map((o) => [o.id, o.localTime])).toEqual([['a', '18:00'], ['b', undefined]]);

    await repo.upsertOccurrence(occ('a', '2026-12-17'));
    const moved = await repo.listOccurrences('2026-12-14', '2026-12-20');
    expect(moved.map((o) => [o.id, o.localDate])).toEqual([['b', '2026-12-16'], ['a', '2026-12-17']]);
  });

  it('saveOccurrences batches date bucket writes and removals in a single multiSet/multiRemove', async () => {
    const backend = createMemoryStorageBackend();
    const multiSetSpy = vi.spyOn(backend, 'multiSet');
    const multiRemoveSpy = vi.spyOn(backend, 'multiRemove');
    const getAllKeysSpy = vi.spyOn(backend, 'getAllKeys');
    const repo = new AsyncStorageWorkoutRepository({ backend, now: () => NOW });
    await repo.migrateIfNeeded();

    multiSetSpy.mockClear();
    multiRemoveSpy.mockClear();
    getAllKeysSpy.mockClear();

    await repo.saveOccurrences([
      occ('a', '2026-12-15', '08:00'),
      occ('b', '2026-12-16', '09:00'),
      occ('c', '2026-12-17', '10:00'),
      occ('d', '2026-12-15', '18:00'),
    ]);

    expect(multiSetSpy).toHaveBeenCalledTimes(1);
    expect(multiRemoveSpy).not.toHaveBeenCalled();
    expect(getAllKeysSpy).toHaveBeenCalledTimes(1);

    // Reschedule 'b' (empties 2026-12-16) and update 'a' in place in one batch.
    multiSetSpy.mockClear();
    multiRemoveSpy.mockClear();
    getAllKeysSpy.mockClear();

    await repo.saveOccurrences([
      occ('a', '2026-12-15', '07:30'),
      occ('b', '2026-12-18', '11:00'),
    ]);

    expect(multiSetSpy).toHaveBeenCalledTimes(1);
    expect(multiRemoveSpy).toHaveBeenCalledTimes(1);
    expect(multiRemoveSpy).toHaveBeenCalledWith(['workout:occ:2026-12-16']);
    expect(getAllKeysSpy).toHaveBeenCalledTimes(1);

    const all = await repo.listOccurrences('2026-12-14', '2026-12-20');
    expect(all.map((o) => [o.id, o.localDate, o.localTime])).toEqual([
      ['a', '2026-12-15', '07:30'],
      ['d', '2026-12-15', '18:00'],
      ['c', '2026-12-17', '10:00'],
      ['b', '2026-12-18', '11:00'],
    ]);
  });

  it('gates pruneSessionResultsUnlocked to at most once per calendar day on normal appends', async () => {
    let currentTime = new Date('2026-12-20T09:00:00Z');
    const backend = createMemoryStorageBackend();
    const getAllKeysSpy = vi.spyOn(backend, 'getAllKeys');
    const repo = new AsyncStorageWorkoutRepository({ backend, now: () => currentTime });
    await repo.migrateIfNeeded();

    // Seed a result that will expire once the clock advances to 2026-12-21 (180d before 2026-12-21 is 2026-06-24).
    await repo.appendSessionResult(result('2026-06-24T08:00:00Z'));

    getAllKeysSpy.mockClear();
    // Multiple same-day appends should NOT scan all keys to prune.
    await repo.appendSessionResult(result('2026-12-20T10:00:00Z'));
    await repo.appendSessionResult(result('2026-12-20T14:00:00Z'));
    await repo.appendSessionResult(result('2026-12-20T18:00:00Z'));
    expect(getAllKeysSpy).not.toHaveBeenCalled();

    // Advancing to the next calendar day triggers exactly one prune scan.
    currentTime = new Date('2026-12-21T09:00:00Z');
    await repo.appendSessionResult(result('2026-12-21T09:00:00Z'));
    expect(getAllKeysSpy).toHaveBeenCalledTimes(1);

    // Subsequent append on the new day is again skipped.
    await repo.appendSessionResult(result('2026-12-21T15:00:00Z'));
    expect(getAllKeysSpy).toHaveBeenCalledTimes(1);

    // And the now-expired 2026-06-24 result was rolled up.
    const rollups = await repo.listWeeklyRollups();
    expect(rollups).toHaveLength(1);
    expect(rollups[0]?.sessions).toBe(1);
  });

  it('appends results newest-first and honours limit', async () => {
    const repo = make();
    await repo.appendSessionResult(result('2026-12-01T10:00:00Z'));
    await repo.appendSessionResult(result('2026-12-10T10:00:00Z'));
    await repo.appendSessionResult(result('2026-11-20T10:00:00Z'));
    const all = await repo.listSessionResults();
    expect(all.map((r) => r.completedAt.slice(0, 10))).toEqual(['2026-12-10', '2026-12-01', '2026-11-20']);
    expect(await repo.listSessionResults(2)).toHaveLength(2);
  });

  it('serialises concurrent appends without losing records', async () => {
    const repo = make();
    await Promise.all(
      Array.from({ length: 10 }, (_, i) => repo.appendSessionResult(result(`2026-12-${String(i + 1).padStart(2, '0')}T08:00:00Z`))),
    );
    expect(await repo.listSessionResults()).toHaveLength(10);
  });

  it('prunes results older than 180 days into weekly roll-ups', async () => {
    const repo = make();
    // 2026-12-20 minus 180d = 2026-06-23
    await repo.appendSessionResult(result('2026-06-22T10:00:00Z', { painFlags: [{ joint: 'knee', score: 3 }] }));
    await repo.appendSessionResult(result('2026-06-23T11:00:00Z', { completionPct: 50 }));
    await repo.appendSessionResult(result('2026-06-24T10:00:00Z'));
    await repo.appendSessionResult(result('2025-01-05T10:00:00Z'));
    const kept = await repo.listSessionResults();
    expect(kept.map((r) => r.completedAt.slice(0, 10))).toEqual(['2026-06-24']);

    const rollups = await repo.listWeeklyRollups();
    expect(rollups.map((r) => r.weekStartDate)).toEqual(['2024-12-30', '2026-06-22']);
    const june = rollups[1];
    expect(june).toMatchObject({ sessions: 2, elapsedSec: 1200, painFlagCount: 1, completionPctSum: 150 });
  });

  it('prunes on startup migration and merges into existing roll-ups', async () => {
    const backend = createMemoryStorageBackend();
    const early = new AsyncStorageWorkoutRepository({ backend, now: () => new Date('2026-06-24T00:00:00Z') });
    await early.appendSessionResult(result('2026-06-22T10:00:00Z'));
    const later = new AsyncStorageWorkoutRepository({ backend, now: () => NOW });
    await later.migrateIfNeeded();
    expect(await later.listSessionResults()).toEqual([]);
    expect((await later.listWeeklyRollups())[0]?.sessions).toBe(1);
  });

  it('runs sequential migrations once and rejects gaps and downgrades', async () => {
    const backend = createMemoryStorageBackend();
    const calls: number[] = [];
    const migrations: StorageMigration[] = [
      { toVersion: 1, run: async () => void calls.push(1) },
      {
        toVersion: 2,
        run: async (b, prefix) => {
          calls.push(2);
          const old = await b.getItem(`${prefix}profile`);
          if (old) await b.setItem(`${prefix}profile`, JSON.stringify({ ...JSON.parse(old), timezone: 'Europe/Berlin' }));
        },
      },
    ];
    await backend.setItem('workout:schemaVersion', '1');
    await backend.setItem('workout:profile', JSON.stringify(profile));
    const repo = new AsyncStorageWorkoutRepository({ backend, migrations, now: () => NOW });
    expect(await repo.getProfile()).toEqual({ ...profile, timezone: 'Europe/Berlin' });
    expect(calls).toEqual([2]);
    expect(await repo.getSchemaVersion()).toBe(2);

    expect(() => make({ migrations: [{ toVersion: 2, run: async () => undefined }] })).toThrow(StorageSchemaError);

    const downgrade = new AsyncStorageWorkoutRepository({ backend, now: () => NOW });
    await expect(downgrade.migrateIfNeeded()).rejects.toBeInstanceOf(StorageSchemaError);
  });

  it('keeps results with unparseable timestamps and retries after a failed migration', async () => {
    const repo = make();
    await repo.appendSessionResult(result('2020-01-01T00:00:00Z'));
    await repo.appendSessionResult(result('not-a-date', { occurrenceId: 'bad' }));
    expect((await repo.listSessionResults()).map((r) => r.occurrenceId)).toContain('bad');

    let fail = true;
    const flaky = make({
      migrations: [{ toVersion: 1, run: async () => { if (fail) throw new Error('boom'); } }],
    });
    await expect(flaky.getProfile()).rejects.toThrow('boom');
    fail = false;
    expect(await flaky.getProfile()).toBeNull();
    expect(await flaky.getSchemaVersion()).toBe(1);
  });

  it('clearAll resets everything it owns but leaves foreign keys', async () => {
    const backend = createMemoryStorageBackend();
    await backend.setItem('other:key', 'x');
    const repo = new AsyncStorageWorkoutRepository({ backend, now: () => NOW });
    await repo.saveProfile(profile);
    await repo.clearAll();
    expect(await repo.getSchemaVersion()).toBe(0);
    expect(await repo.getProfile()).toBeNull();
    expect(await backend.getItem('other:key')).toBe('x');
  });
});

describe('illustration poses', () => {
  const assetIds = [...new Set(MOVEMENT_VARIANTS.map((v) => v.assetSetId))];

  it('covers every assetSetId exactly once', () => {
    expect(assetIds.length).toBeGreaterThanOrEqual(90);
    expect(ILLUSTRATION_POSES).toHaveLength(assetIds.length);
    expect(new Set(ILLUSTRATION_POSES.map((p) => p.assetSetId))).toEqual(new Set(assetIds));
  });

  it.each(MOVEMENT_VARIANTS.map((v) => [v.id, v] as const))('%s has setup/peak/finish/mistake frames', (_id, v) => {
    const pose = getIllustrationPose(v.assetSetId);
    expect(pose).toBeDefined();
    expect(pose?.variantId).toBe(v.id);
    expect(pose?.posture).toBe(v.posture);
    expect(pose?.landmark.label.length).toBeGreaterThan(0);
    for (const key of FRAME_KEYS) {
      const frame = pose?.frames[key];
      expect(frame?.joints.head).toBeDefined();
      for (const pt of Object.values(frame?.joints ?? {})) {
        expect(Number.isFinite(pt[0]) && Number.isFinite(pt[1])).toBe(true);
        expect(pt[0]).toBeGreaterThan(-6);
        expect(pt[0]).toBeLessThan(106);
      }
      expect(getFrameCaption(v, key).length).toBeGreaterThan(5);
    }
    expect(JSON.stringify(pose?.frames.mistake.joints)).not.toBe(JSON.stringify(pose?.frames.setup.joints));
  });

  it.each(ILLUSTRATION_POSES.map((p) => [p.variantId, p] as const))('%s stays inside the viewBox and above the floor', (_id, p) => {
    for (const key of FRAME_KEYS) {
      const { joints } = p.frames[key];
      for (const [x, y] of Object.values(joints)) {
        expect(x).toBeGreaterThanOrEqual(1);
        expect(x).toBeLessThanOrEqual(99);
        expect(y).toBeLessThanOrEqual(85);
        expect(y).toBeGreaterThanOrEqual(ILLUSTRATION_VIEWBOX.y);
      }
      expect(joints.head[1] - 5.5).toBeGreaterThanOrEqual(ILLUSTRATION_VIEWBOX.y);
    }
  });

  it('gives every expanded pose a motion cue', () => {
    for (const s of EXPANDED_SPECS) {
      const v = MOVEMENT_VARIANTS.find((m) => m.id === s.id);
      expect(getIllustrationPose(v?.assetSetId ?? '')?.frames.setup.arrows.length, s.id).toBeGreaterThan(0);
    }
  });

  it('seated variants use seated geometry, never a standing pose', () => {
    const seated = MOVEMENT_VARIANTS.filter((v) => v.posture === 'seated');
    expect(seated.length).toBeGreaterThan(5);
    for (const v of seated) {
      const pose = getIllustrationPose(v.assetSetId);
      expect(pose?.posture).toBe('seated');
      const setup = pose?.frames.setup.joints;
      // Hips sit well below standing hip height (~44) and thighs run roughly horizontal.
      expect(setup?.hip[1]).toBeGreaterThanOrEqual(58);
      expect(Math.abs((setup?.knee[1] ?? 0) - (setup?.hip[1] ?? 0))).toBeLessThan(26);
    }
  });

  it('floor postures keep the torso near the ground', () => {
    for (const v of MOVEMENT_VARIANTS.filter((m) => m.posture === 'supine' || m.posture === 'prone')) {
      const j = getIllustrationPose(v.assetSetId)?.frames.setup.joints;
      expect(j?.hip[1]).toBeGreaterThan(55);
    }
  });
});

describe('muscle map geometry', () => {
  it('renders all 18 display groups across front and back views', () => {
    const covered = new Set(MUSCLE_REGIONS.map((r) => r.group));
    expect(covered.size).toBe(18);
    for (const g of MUSCLE_DISPLAY_GROUPS) expect(covered.has(g)).toBe(true);
    expect(MUSCLE_REGIONS.some((r) => r.view === 'front')).toBe(true);
    expect(MUSCLE_REGIONS.some((r) => r.view === 'back')).toBe(true);
  });

  it('resolves role precedence and describes P/S/T for screen readers', () => {
    const roles = [
      { displayGroup: 'quadriceps', role: 'secondary' },
      { displayGroup: 'quadriceps', role: 'primary' },
      { displayGroup: 'glutes', role: 'secondary' },
      { displayGroup: 'hamstrings', role: 'target_tissue' },
      { displayGroup: 'lower_back', role: 'stabilizer' },
    ] as const;
    expect(resolveGroupRoles(roles).quadriceps).toBe('primary');
    const text = describeMuscleRoles(roles);
    expect(text).toContain('Primary: Quadriceps');
    expect(text).toContain('Secondary: Glutes');
    expect(text).toContain('Target tissue: Hamstrings');
    expect(text).not.toContain('Stabilizers');
    expect(describeMuscleRoles(roles, true)).toContain('Stabilizers: Lower back');
  });
});

describe('intensity sampling & reminders', () => {
  it('samples curve shapes into zones', () => {
    const ramp = sampleCurveZones({ shape: 'ramp_up', startZone: 1, peakZone: 4 }, 4);
    expect(ramp).toEqual([1, 2, 3, 4]);
    const pyramid = sampleCurveZones({ shape: 'pyramid', startZone: 1, peakZone: 5, endZone: 1 }, 9);
    expect(Math.max(...pyramid)).toBe(5);
    expect(pyramid[0]).toBe(1);
    expect(pyramid[8]).toBe(1);
    expect(describeIntensityCurve(ramp, 0.5)).toContain('zone 3');
  });

  it('suppresses reminders during quiet hours and before bedtime', () => {
    expect(isWithinQuietHours('23:30', { startLocal: '22:00', endLocal: '07:00' })).toBe(true);
    expect(isWithinQuietHours('12:00', { startLocal: '22:00', endLocal: '07:00' })).toBe(false);
    const slots = computeSnackReminderSlots({
      windowStartLocal: '08:00',
      windowEndLocal: '23:00',
      count: 5,
      quiet: { startLocal: '12:00', endLocal: '13:00' },
      bedtimeLocal: '22:30',
    });
    expect(slots).toEqual(['10:30', '13:00', '15:30', '18:00']);
  });
});
