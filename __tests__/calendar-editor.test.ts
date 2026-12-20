import { describe, expect, it } from 'vitest';
import { MUSCLE_DISPLAY_GROUPS, type SafetyDecision, type ScheduledOccurrence, type UserProfile } from '../src/domain/types';
import { computeSnackReminderSlots } from '../src/platform/reminder-schedule';
import {
  INTENSITY_CURVE_PRESETS,
  addLocalDays,
  applyCalendarGuardrailFix,
  applyIntensityCurvePreset,
  calculateBlockDurationSec,
  compileWeekPlan,
  computeWeeklyMuscleBalance,
  evaluateSafetyTriage,
  previewCurvePresetZones,
  rescheduleOccurrenceDay,
  toggleOccurrenceSkipped,
  updateOccurrenceTimeWindow,
  type VisualCurveShape,
} from '../src/engine';

function makeProfile(overrides?: Partial<UserProfile>): UserProfile {
  return {
    id: 'usr_m6_test',
    goalPrimary: 'get_in_shape',
    ageYears: 34,
    weightKg: 78,
    heightCm: 175,
    displayWeight: false,
    preferredUnit: 'metric',
    sessionFormat: 'standard_30m',
    daysPerWeek: 3,
    preferredWindows: ['morning'],
    bedtimeLocal: '23:00',
    timezone: 'Europe/Berlin',
    equipment: ['dumbbells', 'resistance band'],
    capacityTier: 2,
    jointFlags: [],
    conditionFlags: [],
    capabilityFlags: ['floor_ok', 'overhead_cleared'],
    intensityDisplay: 'talk',
    ...overrides,
  };
}

function makeSafety(profile: UserProfile, overrides?: Partial<SafetyDecision>): SafetyDecision {
  return {
    ...evaluateSafetyTriage({}, profile),
    ...overrides,
  };
}

describe('L2 Calendar Editor & Curve Helpers', () => {
  it('rescheduleOccurrenceDay detects 48h same-muscle collision and produces actionable guardrail without doubling volume', () => {
    const profile = makeProfile({ daysPerWeek: 3 });
    const safety = makeSafety(profile);
    const weekStart = '2026-05-04';
    const plan = compileWeekPlan(profile, safety, weekStart, { isCalibrationWeek: false });

    // Default 3-day full-body plan has strength on Mon (day 0), Wed (day 2), Fri (day 4).
    const mon = plan.occurrences[0]!;
    const wed = plan.occurrences[1]!;
    const tuesday = addLocalDays(weekStart, 1);

    // Move Monday session to Tuesday (adjacent to Wednesday full-body -> <48h collision)
    const moved = rescheduleOccurrenceDay(plan, mon.id, tuesday, profile, safety);
    const movedOcc = moved.weekPlan.occurrences.find((o) => o.id === mon.id)!;
    const wedOcc = moved.weekPlan.occurrences.find((o) => o.id === wed.id)!;

    expect(movedOcc.localDate).toBe(tuesday);
    expect(movedOcc.state).toBe('rescheduled');
    // Volume must never be silently doubled onto Wednesday
    expect(wedOcc.blocks.length).toBe(wed.blocks.length);

    const collision = moved.guardrails.find((g) => g.kind === 'muscle_recovery_48h');
    expect(collision).toBeDefined();
    expect(collision?.overlappingMuscles?.length).toBeGreaterThan(0);
    expect(collision?.fixAction?.type).toBe('swap_to_active_recovery');

    // Applying the 1-tap fix resolves the 48h collision cleanly
    const fixed = applyCalendarGuardrailFix(moved.weekPlan, collision!, profile, safety);
    expect(fixed.guardrails.some((g) => g.kind === 'muscle_recovery_48h')).toBe(false);
    const fixedTarget = fixed.weekPlan.occurrences.find(
      (o) => o.id === collision!.fixAction!.targetOccurrenceId,
    )!;
    expect(fixedTarget.curvePreset).toBe('flat');
    expect(fixedTarget.blocks.every((b) => b.intensityTarget.zone <= 2)).toBe(true);
  });

  it('surfaces a sleep-protection guardrail when moved within lateVigorousBufferMin of bedtime with 1-tap Z2 fix', () => {
    const profile = makeProfile({ bedtimeLocal: '23:00', capacityTier: 2 });
    const safety = makeSafety(profile, { lateVigorousBufferMin: 120, maxZone: 4 });
    const plan = compileWeekPlan(profile, safety, '2026-05-04', { isCalibrationWeek: false });
    const occ = plan.occurrences[0]!;

    // Make session vigorous (peak Z4) and move time window to evening (21:00 -> finishes ~21:30, 90m before 23:00)
    const vigorousOcc = applyIntensityCurvePreset(occ, 'wave_intervals', profile, safety);
    const vigorousPlan = {
      ...plan,
      occurrences: plan.occurrences.map((o) => (o.id === occ.id ? vigorousOcc : o)),
    };

    const lateResult = updateOccurrenceTimeWindow(vigorousPlan, occ.id, 'evening', profile, safety, '21:15');
    const sleepGuardrail = lateResult.guardrails.find((g) => g.kind === 'sleep_buffer');
    expect(sleepGuardrail).toBeDefined();
    expect(sleepGuardrail?.fixAction?.type).toBe('lighten_to_z2');

    // Apply 1-tap fix: switches to Steady Z2 and clears sleep_buffer guardrail
    const fixed = applyCalendarGuardrailFix(lateResult.weekPlan, sleepGuardrail!, profile, safety);
    expect(fixed.guardrails.some((g) => g.kind === 'sleep_buffer')).toBe(false);
    const updatedOcc = fixed.weekPlan.occurrences.find((o) => o.id === occ.id)!;
    expect(updatedOcc.curvePreset).toBe('flat');
    expect(updatedOcc.blocks.every((b) => b.intensityTarget.zone <= 2)).toBe(true);
  });

  it('applyIntensityCurvePreset supports all 5 curves, clamps peak to safety.maxZone, and preserves warmup/cooldown', () => {
    const restrictedProfile = makeProfile({
      capacityTier: 1,
      conditionFlags: ['pem'],
    });
    const restrictedSafety = evaluateSafetyTriage({ pemOrPostViralFatigue: true }, restrictedProfile);
    expect(restrictedSafety.maxZone).toBe(2);

    const plan = compileWeekPlan(restrictedProfile, restrictedSafety, '2026-05-04');
    const occ = plan.occurrences[0]!;
    const warmupBefore = occ.blocks.find((b) => b.phase === 'warmup')!;
    const cooldownBefore = occ.blocks.find((b) => b.phase === 'cooldown')!;
    const warmupDurBefore = calculateBlockDurationSec(warmupBefore);
    const cooldownDurBefore = calculateBlockDurationSec(cooldownBefore);

    expect(INTENSITY_CURVE_PRESETS).toHaveLength(5);

    const shapes: VisualCurveShape[] = ['flat', 'ramp_up', 'taper_down', 'wave_intervals', 'pyramid'];
    for (const shape of shapes) {
      const updated = applyIntensityCurvePreset(occ, shape, restrictedProfile, restrictedSafety);
      expect(updated.curvePreset).toBe(shape);

      // Every block & compiled segment respects safety.maxZone
      for (const block of updated.blocks) {
        expect(block.intensityTarget.zone).toBeLessThanOrEqual(restrictedSafety.maxZone);
        if (block.curve.peakZone !== undefined) {
          expect(block.curve.peakZone).toBeLessThanOrEqual(restrictedSafety.maxZone);
        }
      }
      for (const seg of updated.compiledSegments ?? []) {
        expect(seg.intensityTarget.zone).toBeLessThanOrEqual(restrictedSafety.maxZone);
      }

      // Warmup and cooldown durations and zones preserved untouched
      const warmupAfter = updated.blocks.find((b) => b.phase === 'warmup')!;
      const cooldownAfter = updated.blocks.find((b) => b.phase === 'cooldown')!;
      expect(calculateBlockDurationSec(warmupAfter)).toBe(warmupDurBefore);
      expect(calculateBlockDurationSec(cooldownAfter)).toBe(cooldownDurBefore);
      expect(warmupAfter.intensityTarget.zone).toBe(warmupBefore.intensityTarget.zone);
      expect(cooldownAfter.intensityTarget.zone).toBe(cooldownBefore.intensityTarget.zone);

      // Preview sparkline zones also stay within safety.maxZone
      const previewZones = previewCurvePresetZones(shape, restrictedProfile, restrictedSafety);
      expect(previewZones.length).toBe(12);
      expect(previewZones.every((z) => z <= restrictedSafety.maxZone)).toBe(true);
    }
  });

  it('computeWeeklyMuscleBalance aggregates fractional sets across all 18 display groups and detects overloaded/neglected groups', () => {
    const profile = makeProfile({ daysPerWeek: 3 });
    const safety = makeSafety(profile);
    const plan = compileWeekPlan(profile, safety, '2026-05-04', { isCalibrationWeek: false });

    const balance = computeWeeklyMuscleBalance(plan);
    expect(Object.keys(balance.setsByGroup).sort()).toEqual([...MUSCLE_DISPLAY_GROUPS].sort());
    expect(balance.totalWeeklySets).toBeGreaterThan(0);
    expect(balance.activeDaysCount).toBe(3);
    expect(balance.restDaysCount).toBe(4);
    expect(balance.mapRoles.length).toBeGreaterThan(0);

    // Skipping an occurrence reduces weekly sets and increases rest days
    const skipped = toggleOccurrenceSkipped(plan, plan.occurrences[0]!.id, profile, safety);
    const skippedBalance = computeWeeklyMuscleBalance(skipped.weekPlan);
    expect(skippedBalance.totalWeeklySets).toBeLessThan(balance.totalWeeklySets);
    expect(skippedBalance.restDaysCount).toBe(5);

    // Single session with >10 sets on quads triggers overloadedGroups
    const heavyOcc: ScheduledOccurrence = {
      ...plan.occurrences[0]!,
      id: 'occ_heavy_quads',
      blocks: [
        {
          id: 'heavy_block',
          phase: 'main',
          structure: { type: 'straight_sets', sets: 12, restSec: 60 },
          curve: { shape: 'flat', startZone: 2, peakZone: 2, endZone: 2 },
          intensityTarget: { zone: 2, rpeRange: [3, 4], talkCue: 'full_sentences' },
          optional: false,
          stations: [{ variantId: 'sq_box', dose: { reps: 10 } }],
        },
      ],
    };
    const heavyBalance = computeWeeklyMuscleBalance({
      ...plan,
      occurrences: [heavyOcc],
    });
    expect(heavyBalance.setsByGroup.quadriceps).toBe(12);
    expect(heavyBalance.setsByGroup.glutes).toBe(12);
    expect(heavyBalance.setsByGroup.hamstrings).toBe(6); // secondary = 0.5 * 12
    expect(heavyBalance.overloadedGroups).toContain('quadriceps');
    expect(heavyBalance.neglectedGroups).toContain('chest');
  });

  it('preserves skipped state when moving a skipped occurrence', () => {
    const profile = makeProfile({ daysPerWeek: 3 });
    const safety = makeSafety(profile);
    const weekStart = '2026-05-04';
    const plan = compileWeekPlan(profile, safety, weekStart, { isCalibrationWeek: false });
    const occId = plan.occurrences[0]!.id;

    const skipped = toggleOccurrenceSkipped(plan, occId, profile, safety);
    const moved = rescheduleOccurrenceDay(skipped.weekPlan, occId, addLocalDays(weekStart, 1), profile, safety);
    const updated = moved.weekPlan.occurrences.find((o) => o.id === occId)!;
    expect(updated.state).toBe('skipped');
  });

  it('computeSnackReminderSlots honors explicit anchors, quiet hours, and 20:00 gentle mobility exemption', () => {
    const defaultSlots = computeSnackReminderSlots({
      windowStartLocal: '07:00',
      windowEndLocal: '21:00',
      count: 5,
      anchors: ['08:00', '11:00', '14:00', '17:00', '20:00'],
      exemptFromBedtimeBuffer: ['20:00'],
      quiet: { startLocal: '22:00', endLocal: '07:00' },
      bedtimeLocal: '21:30',
      bedtimeBufferMin: 120,
    });
    expect(defaultSlots).toEqual(['08:00', '11:00', '14:00', '17:00', '20:00']);

    // Unselecting 11:00 keeps the exact remaining anchors without shifting times
    const subsetSlots = computeSnackReminderSlots({
      windowStartLocal: '07:00',
      windowEndLocal: '19:00',
      count: 3,
      anchors: ['08:00', '14:00', '17:00'],
      quiet: { startLocal: '21:00', endLocal: '07:00' },
      bedtimeLocal: '23:00',
      bedtimeBufferMin: 120,
    });
    expect(subsetSlots).toEqual(['08:00', '14:00', '17:00']);

    // Quiet hours starting at 20:00 still suppresses 20:00 even when exempt from vigorous bedtime buffer
    const quietSuppressed = computeSnackReminderSlots({
      windowStartLocal: '07:00',
      windowEndLocal: '21:00',
      count: 2,
      anchors: ['17:00', '20:00'],
      exemptFromBedtimeBuffer: ['20:00'],
      quiet: { startLocal: '20:00', endLocal: '07:00' },
      bedtimeLocal: '23:00',
      bedtimeBufferMin: 120,
    });
    expect(quietSuppressed).toEqual(['17:00']);
  });
});
