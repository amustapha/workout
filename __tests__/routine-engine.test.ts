import { describe, expect, it } from 'vitest';
import { getVariantById } from '../src/data/catalog';
import { BALANCE_VARIANT_IDS } from '../src/data/exercises';
import { MOVEMENT_PATTERNS } from '../src/domain/types';
import type { ScheduledOccurrence, SessionResult, UserProfile } from '../src/domain/types';
import {
  SAFETY_RULES,
  applyPostSessionFeedback,
  applySwapChip,
  calculateBlockDurationSec,
  canGenerateWorkout,
  checkBedtimeNudge,
  compileSessionTimeline,
  compileWeekPlan,
  computeWeeklyAccounting,
  evaluateSafetyTriage,
  requiresEquipmentWeightCheck,
  rescheduleOccurrence,
  resolveIntensityDisplayMode,
  resolveZonedInstant,
  revertSwap,
  scheduleSnackSlots,
  selectSafeVariant,
  swapExerciseVariant,
  validateAndSanitizeOccurrence,
} from '../src/engine';

function makeProfile(overrides: Partial<UserProfile> = {}): UserProfile {
  return {
    id: 'user_test',
    goalPrimary: 'get_in_shape',
    ageYears: 36,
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
    capabilityFlags: ['floor_ok'],
    intensityDisplay: 'talk',
    ...overrides,
  };
}

describe('Golden Release Test Suite (§6.1)', () => {
  it('1. 108 kg breathless while dressing -> review (no workout); severe distress -> emergency', () => {
    const profile = makeProfile({
      id: 'persona_a_108',
      weightKg: 108,
      capacityTier: 0,
      goalPrimary: 'stamina',
      capabilityFlags: [],
    });

    const reviewDecision = evaluateSafetyTriage(
      { breathlessAtRestOrDressing: true, assessedAt: '2026-04-01T08:00:00Z' },
      profile,
    );
    expect(reviewDecision.state).toBe('review');
    expect(canGenerateWorkout(reviewDecision)).toBe(false);

    const gatedPlan = compileWeekPlan(profile, reviewDecision, '2026-04-06');
    expect(gatedPlan.occurrences).toHaveLength(0);
    expect(gatedPlan.templateId).toBe('none_safety_gated');

    const emergencyDecision = evaluateSafetyTriage(
      { severeBreathlessnessAtRest: true, assessedAt: '2026-04-01T08:00:00Z' },
      profile,
    );
    expect(emergencyDecision.state).toBe('emergency');
    expect(canGenerateWorkout(emergencyDecision)).toBe(false);

    // Contrast: ordinary exertion breathlessness that settles quickly -> eligible
    const ordinaryDecision = evaluateSafetyTriage(
      { ordinaryExertionBreathlessness: true, assessedAt: '2026-04-01T08:00:00Z' },
      profile,
    );
    expect(ordinaryDecision.state).toBe('eligible');
    expect(canGenerateWorkout(ordinaryDecision)).toBe(true);
  });

  it('2. 108 kg trained & asymptomatic (T3+) vs 65 kg sedentary (T0) -> capacityTier drives plan, not weight', () => {
    const trained108 = makeProfile({
      id: 'trained_108',
      weightKg: 108,
      heightCm: 185,
      capacityTier: 3,
      goalPrimary: 'fit_healthy',
      sessionFormat: 'extended_60m',
      daysPerWeek: 4,
      equipment: ['gym'],
      capabilityFlags: ['impact_cleared', 'floor_ok', 'overhead_cleared'],
    });
    const sedentary65 = makeProfile({
      id: 'sedentary_65',
      weightKg: 65,
      heightCm: 168,
      capacityTier: 0,
      goalPrimary: 'stamina',
      sessionFormat: 'standard_30m',
      daysPerWeek: 3,
      equipment: [],
      capabilityFlags: [],
    });

    const dTrained = evaluateSafetyTriage({}, trained108);
    const dSedentary = evaluateSafetyTriage({}, sedentary65);

    expect(dTrained.state).toBe('eligible');
    expect(dTrained.maxImpactTier).toBe(3);
    expect(dTrained.maxZone).toBe(5);
    expect(requiresEquipmentWeightCheck(trained108)).toBe(true);

    expect(dSedentary.state).toBe('eligible');
    expect(dSedentary.maxImpactTier).toBe(1);
    expect(dSedentary.maxZone).toBe(2);
    expect(requiresEquipmentWeightCheck(sedentary65)).toBe(false);

    const planTrained = compileWeekPlan(trained108, dTrained, '2026-04-06', { isCalibrationWeek: false });
    const planSedentary = compileWeekPlan(sedentary65, dSedentary, '2026-04-06', { isCalibrationWeek: true });

    expect(planTrained.templateId).not.toBe(planSedentary.templateId);
    expect(planTrained.targetActiveAerobicMin).toBeGreaterThan(planSedentary.targetActiveAerobicMin);
  });

  it('3. Unknown stamina + no wearable -> gentle conversational preview after screen; zero inferred bpm or sprint', () => {
    const profile = makeProfile({
      id: 'unknown_stamina',
      capacityTier: 0,
      goalPrimary: 'stamina',
      intensityDisplay: 'hr',
      hrMaxMeasured: undefined,
      capabilityFlags: [],
    });

    expect(resolveIntensityDisplayMode(profile)).toBe('talk');

    const decision = evaluateSafetyTriage({}, profile);
    expect(decision.state).toBe('eligible');
    expect(decision.maxZone).toBe(2);

    const plan = compileWeekPlan(profile, decision, '2026-04-06');
    expect(plan.occurrences.length).toBeGreaterThan(0);

    for (const occ of plan.occurrences) {
      for (const block of occ.blocks) {
        expect(block.intensityTarget.zone).toBeLessThanOrEqual(2);
        expect(['sing', 'full_sentences']).toContain(block.intensityTarget.talkCue);
      }
    }
  });

  it('4. 4 x 5-min walks (3 min moderate each) -> 20 min elapsed, 12 min active moderate, 0 strength sets', () => {
    const walks: SessionResult[] = [1, 2, 3, 4].map((n) => ({
      occurrenceId: `walk_${n}`,
      completedAt: `2026-04-06T0${n + 7}:00:00Z`,
      elapsedSec: 300,
      activeModerateSec: 180,
      activeVigorousSec: 0,
      completionPct: 100,
      feedbackEffort: 'just_right',
      variantLogs: [
        { variantId: 'cd_flat_walk', setsCompleted: 1, secondsPerSet: [180], peakRpe: 4, painFree: true },
      ],
    }));

    const summary = computeWeeklyAccounting(walks);
    expect(summary.totalElapsedMin).toBe(20);
    expect(summary.activeModerateMin).toBe(12);
    expect(summary.whoEquivalentAerobicMin).toBe(12);
    expect(summary.strengthSetsCompleted).toBe(0);

    // Vigorous minutes count 2x toward WHO equivalent
    const withVigorous = computeWeeklyAccounting([
      ...walks,
      {
        occurrenceId: 'hiit_1',
        completedAt: '2026-04-07T10:00:00Z',
        elapsedSec: 600,
        activeModerateSec: 0,
        activeVigorousSec: 240,
        completionPct: 100,
        feedbackEffort: 'just_right',
      },
    ]);
    expect(withVigorous.whoEquivalentAerobicMin).toBe(20); // 12 + 2 * 4
  });

  it('5. 8 x 20/10 rounds -> 240s with includeLastRest: true, 230s with false', () => {
    const makeTabataOccurrence = (includeLastRest: boolean): ScheduledOccurrence => ({
      id: `tabata_${includeLastRest}`,
      userId: 'u1',
      templateVersion: '1.0.0',
      localDate: '2026-04-06',
      localTime: '12:00',
      timezone: 'UTC',
      durationCapSec: 600,
      curvePreset: 'wave_intervals',
      state: 'planned',
      blocks: [
        {
          id: 'b_intervals',
          phase: 'main',
          structure: {
            type: 'intervals',
            workSec: 20,
            restSec: 10,
            rounds: 8,
            includeLastRest,
            restZone: 1,
          },
          curve: { shape: 'wave_intervals', startZone: 1, peakZone: 4, endZone: 1 },
          intensityTarget: { zone: 4, rpeRange: [7, 8], talkCue: 'few_words' },
          optional: false,
          stations: [{ variantId: 'cd_flat_walk', dose: { seconds: 20 } }],
        },
      ],
    });

    const withLast = makeTabataOccurrence(true);
    const withoutLast = makeTabataOccurrence(false);

    expect(calculateBlockDurationSec(withLast.blocks[0]!)).toBe(240);
    expect(calculateBlockDurationSec(withoutLast.blocks[0]!)).toBe(230);

    const segsWith = compileSessionTimeline(withLast);
    const segsWithout = compileSessionTimeline(withoutLast);
    expect(segsWith.reduce((sum, s) => sum + s.durationSec, 0)).toBe(240);
    expect(segsWithout.reduce((sum, s) => sum + s.durationSec, 0)).toBe(230);
    expect(segsWith.filter((s) => s.countsAsActiveAerobic).reduce((sum, s) => sum + s.durationSec, 0)).toBe(160);
  });

  it('6. Hard session moved within 1-2h of bedtime -> inline advisory nudge to lighten/move earlier', () => {
    const profile = makeProfile({
      bedtimeLocal: '23:00',
      capacityTier: 3,
      capabilityFlags: ['floor_ok', 'impact_cleared'],
    });
    const safety = evaluateSafetyTriage({}, profile);
    const hardLateOcc: ScheduledOccurrence = {
      id: 'late_hiit',
      userId: profile.id,
      templateVersion: '1.0.0',
      localDate: '2026-04-06',
      localTime: '21:30',
      timezone: profile.timezone,
      durationCapSec: 1800,
      curvePreset: 'wave_intervals',
      state: 'planned',
      blocks: [
        {
          id: 'hiit_main',
          phase: 'main',
          structure: { type: 'continuous', durationSec: 1200 },
          curve: { shape: 'wave_intervals', startZone: 2, peakZone: 4, endZone: 2 },
          intensityTarget: { zone: 4, rpeRange: [7, 8], talkCue: 'few_words' },
          optional: false,
          stations: [{ variantId: 'cd_flat_walk', dose: { seconds: 1200 } }],
        },
      ],
    };

    const nudge = checkBedtimeNudge(hardLateOcc, profile, safety);
    expect(nudge).not.toBeNull();
    expect(nudge?.code).toBe('late_vigorous_session');
    expect(nudge?.suggestedAction).toBe('lighten_to_z2_or_move_earlier');

    // Early afternoon session -> no bedtime nudge
    const afternoonNudge = checkBedtimeNudge({ ...hardLateOcc, localTime: '15:00' }, profile, safety);
    expect(afternoonNudge).toBeNull();

    // Sleep-sensitive user gets 240 min (4h) buffer
    const sleepSensitiveSafety = evaluateSafetyTriage({ sleepSensitive: true }, profile);
    expect(sleepSensitiveSafety.lateVigorousBufferMin).toBe(240);
    const fourHourNudge = checkBedtimeNudge({ ...hardLateOcc, localTime: '19:30' }, profile, sleepSensitiveSafety);
    expect(fourHourNudge).not.toBeNull();
  });

  it('7. Missed Monday lift moved next to Tuesday lift -> resolves 48h same-muscle collision, never doubles volume', () => {
    const profile = makeProfile({
      goalPrimary: 'get_in_shape',
      daysPerWeek: 3,
      capacityTier: 2,
      equipment: ['dumbbells', 'resistance band'],
    });
    const safety = evaluateSafetyTriage({}, profile);
    const plan = compileWeekPlan(profile, safety, '2026-04-06', { isCalibrationWeek: false });

    // Full-body lifts on Mon (2026-04-06), Wed (2026-04-08), Fri (2026-04-10)
    const mondayLift = plan.occurrences[0]!;
    const wednesdayLift = plan.occurrences[1]!;
    const origMondayBlocks = mondayLift.blocks.length;
    const origWedBlocks = wednesdayLift.blocks.length;

    // Move Monday lift to Tuesday (2026-04-07), adjacent (<48h) to Wednesday (2026-04-08)
    const res = rescheduleOccurrence(plan, mondayLift.id, '2026-04-07', profile, safety);
    expect(res.collisionResolved).toBe(true);
    expect(res.advisories.length).toBeGreaterThan(0);

    const movedAfter = res.weekPlan.occurrences.find((o) => o.id === mondayLift.id)!;
    const wedAfter = res.weekPlan.occurrences.find((o) => o.id === wednesdayLift.id)!;
    expect(movedAfter.localDate).toBe('2026-04-07');
    // Volume never doubled onto one session
    expect(movedAfter.blocks.length).toBe(origMondayBlocks);
    expect(wedAfter.blocks.length).toBeLessThanOrEqual(origWedBlocks);
    // Either Wednesday shifted >=2 days away or converted to recovery
    const shiftedCleanly = wedAfter.localDate !== '2026-04-08';
    const convertedToRecovery = wedAfter.blocks.every((b) => b.intensityTarget.zone <= 2);
    expect(shiftedCleanly || convertedToRecovery).toBe(true);
  });

  it('8. Pain >=4/10 or extended recovery mid-session -> flags stop/swap, records partial work, routes symptoms', () => {
    const profile = makeProfile();
    const partialWithPain: SessionResult = {
      occurrenceId: 'occ_1',
      completedAt: '2026-04-06T08:20:00Z',
      elapsedSec: 720,
      activeModerateSec: 300,
      activeVigorousSec: 0,
      completionPct: 45,
      feedbackEffort: 'too_hard',
      painFlags: [{ joint: 'knee', score: 5 }],
    };

    const rec = applyPostSessionFeedback([], partialWithPain, profile);
    expect(rec.shouldAutoStartNextInterval).toBe(false);
    expect(rec.flaggedJoints).toContainEqual({
      joint: 'knee',
      score: 5,
      action: 'swap_joint_offender',
    });
    expect(rec.adaptations.some((a) => a.trigger === 'pain_flag' && a.dimension === 'variant')).toBe(true);

    // Severe pain (>=7) or symptom route triggered routes symptoms immediately
    const severeResult: SessionResult = {
      ...partialWithPain,
      painFlags: [{ joint: 'knee', score: 8 }],
    };
    const severeRec = applyPostSessionFeedback([], severeResult, profile);
    expect(severeRec.symptomRoute).toBe('review');
    expect(severeRec.shouldAutoStartNextInterval).toBe(false);
  });

  it('9. No band/anchor + cannot get to floor -> standing/seated only + explicit loaded-pulling gap disclosure', () => {
    const profile = makeProfile({
      id: 'no_band_no_floor',
      equipment: [],
      capabilityFlags: [], // no floor_ok
      capacityTier: 1,
      weightKg: 108,
    });
    const safety = evaluateSafetyTriage({}, profile);
    expect(safety.noRapidFloorTransitions).toBe(true);

    const plan = compileWeekPlan(profile, safety, '2026-04-06');
    expect(plan.uncoveredMovementGaps.some((g) => g.startsWith('loaded_pull:'))).toBe(true);

    for (const occ of plan.occurrences) {
      for (const block of occ.blocks) {
        for (const st of block.stations) {
          const v = getVariantById(st.variantId);
          expect(v).toBeDefined();
          expect(v!.requiresFloorTransition).toBe(false);
          expect(['standing', 'seated']).toContain(v!.posture);
        }
      }
    }
  });

  it('10. Beginner custom/advanced edit -> same safety & duration invariants enforced; no automatic maximal sprints', () => {
    const beginner = makeProfile({
      id: 'beginner_l3',
      capacityTier: 1,
      weightKg: 102,
      capabilityFlags: [],
    });
    const safety = evaluateSafetyTriage({}, beginner);
    expect(safety.maxImpactTier).toBe(1);
    expect(safety.maxZone).toBe(3);

    const unsafeCustomOcc: ScheduledOccurrence = {
      id: 'custom_l3_attempt',
      userId: beginner.id,
      templateVersion: '1.0.0',
      localDate: '2026-04-06',
      localTime: '18:00',
      timezone: beginner.timezone,
      durationCapSec: 900,
      curvePreset: 'custom',
      state: 'planned',
      blocks: [
        {
          id: 'wu',
          phase: 'warmup',
          structure: { type: 'continuous', durationSec: 180 },
          curve: { shape: 'flat', startZone: 1, peakZone: 1, endZone: 1 },
          intensityTarget: { zone: 1, rpeRange: [1, 2], talkCue: 'sing' },
          optional: false,
          stations: [{ variantId: 'mb_seated_cat_cow', dose: { seconds: 180 } }],
        },
        {
          id: 'sprint_attempt',
          phase: 'main',
          structure: { type: 'intervals', workSec: 20, restSec: 40, rounds: 6, includeLastRest: true, restZone: 1 },
          curve: { shape: 'wave_intervals', startZone: 1, peakZone: 5, endZone: 1 },
          intensityTarget: { zone: 5, rpeRange: [9, 10], talkCue: 'none' },
          optional: false,
          stations: [{ variantId: 'sq_jump', dose: { seconds: 20 } }],
        },
        {
          id: 'cd',
          phase: 'cooldown',
          structure: { type: 'continuous', durationSec: 180 },
          curve: { shape: 'flat', startZone: 1, peakZone: 1, endZone: 1 },
          intensityTarget: { zone: 1, rpeRange: [1, 2], talkCue: 'sing' },
          optional: false,
          stations: [{ variantId: 'mb_pursed_lip_breathing', dose: { seconds: 180 } }],
        },
      ],
    };

    const sanitized = validateAndSanitizeOccurrence(unsafeCustomOcc, beginner, safety);
    expect(sanitized.modifications.length).toBeGreaterThanOrEqual(2);

    const mainBlock = sanitized.occurrence.blocks.find((b) => b.id === 'sprint_attempt')!;
    expect(mainBlock.intensityTarget.zone).toBeLessThanOrEqual(3); // No Z5 sprint
    const replacedVariant = getVariantById(mainBlock.stations[0]!.variantId)!;
    expect(replacedVariant.impactTier).toBeLessThanOrEqual(1); // Jump squat replaced
    expect(replacedVariant.id).not.toBe('sq_jump');
  });
});

describe('Safety Rules, Beta-Blockers & Personas', () => {
  it('enforces no-Valsalva and RPE-only display for beta-blockers and exposes declarative SAFETY_RULES', () => {
    expect(SAFETY_RULES.length).toBeGreaterThanOrEqual(8);
    const profile = makeProfile({
      conditionFlags: ['beta_blocker', 'htn'],
      intensityDisplay: 'hr',
      hrMaxMeasured: 170,
    });
    const safety = evaluateSafetyTriage({}, profile);
    expect(safety.excludedTags).toContain('no_valsalva');
    expect(safety.excludedTags).toContain('hr_targets_disabled');
    expect(resolveIntensityDisplayMode(profile)).toBe('rpe');
  });

  it('compiles Week-1 calibration at ~65% volume without compressing warmup/cooldown/rest', () => {
    const profile = makeProfile({ sessionFormat: 'standard_30m', daysPerWeek: 3, capacityTier: 2 });
    const safety = evaluateSafetyTriage({}, profile);
    const wk1 = compileWeekPlan(profile, safety, '2026-04-06', { isCalibrationWeek: true });
    const wk2 = compileWeekPlan(profile, safety, '2026-04-13', { isCalibrationWeek: false });

    const occ1 = wk1.occurrences[0]!;
    const occ2 = wk2.occurrences[0]!;
    const wu1 = occ1.blocks.find((b) => b.phase === 'warmup')!;
    const wu2 = occ2.blocks.find((b) => b.phase === 'warmup')!;
    const cd1 = occ1.blocks.find((b) => b.phase === 'cooldown')!;
    const cd2 = occ2.blocks.find((b) => b.phase === 'cooldown')!;

    expect(calculateBlockDurationSec(wu1)).toBe(calculateBlockDurationSec(wu2));
    expect(calculateBlockDurationSec(cd1)).toBe(calculateBlockDurationSec(cd2));

    const main1 = occ1.blocks.find((b) => b.phase === 'main')!;
    const main2 = occ2.blocks.find((b) => b.phase === 'main')!;
    expect(calculateBlockDurationSec(main1)).toBeLessThan(calculateBlockDurationSec(main2));
  });

  it('includes balance variants for 65+ senior plans and 5-min snacks with slotGroupId', () => {
    const senior = makeProfile({
      ageYears: 68,
      goalPrimary: 'mobility',
      daysPerWeek: 5,
      capacityTier: 1,
      capabilityFlags: [],
    });
    const seniorSafety = evaluateSafetyTriage({}, senior);
    const seniorPlan = compileWeekPlan(senior, seniorSafety, '2026-04-06');
    const hasBalance = seniorPlan.occurrences.some((o) =>
      o.blocks.some((b) => b.stations.some((s) => BALANCE_VARIANT_IDS.includes(s.variantId))),
    );
    expect(hasBalance).toBe(true);

    const snacker = makeProfile({
      sessionFormat: 'snacks_5m',
      daysPerWeek: 5,
      preferredWindows: ['distributed'],
    });
    const snackSafety = evaluateSafetyTriage({}, snacker);
    const snackPlan = compileWeekPlan(snacker, snackSafety, '2026-04-06', { snackSlotsPerDay: 4 });
    expect(snackPlan.occurrences).toHaveLength(20);
    expect(snackPlan.occurrences[0]!.slotGroupId).toBe(snackPlan.occurrences[3]!.slotGroupId);
  });
});

describe('DST Spring-Forward & Fall-Back Snack Scheduling', () => {
  it('shifts nonexistent spring-forward wall-clock time forward across UTC-west, UTC+0, and UTC-east zones', () => {
    // America/New_York springs forward 2026-03-08 at 02:00 -> 03:00
    const nySpring = resolveZonedInstant('2026-03-08', '02:30', 'America/New_York');
    expect(nySpring.dstTransition).toBe('spring_forward_gap');
    expect(nySpring.adjustedLocalTime).toBe('03:30');

    // Europe/London springs forward 2026-03-29 at 01:00 -> 02:00
    const londonSpring = resolveZonedInstant('2026-03-29', '01:30', 'Europe/London');
    expect(londonSpring.dstTransition).toBe('spring_forward_gap');
    expect(londonSpring.adjustedLocalTime).toBe('02:30');

    // Europe/Paris springs forward 2026-03-29 at 02:00 -> 03:00
    const parisSpring = resolveZonedInstant('2026-03-29', '02:30', 'Europe/Paris');
    expect(parisSpring.dstTransition).toBe('spring_forward_gap');
    expect(parisSpring.adjustedLocalTime).toBe('03:30');

    // Australia/Sydney springs forward 2026-10-04 at 02:00 -> 03:00
    const sydneySpring = resolveZonedInstant('2026-10-04', '02:30', 'Australia/Sydney');
    expect(sydneySpring.dstTransition).toBe('spring_forward_gap');
    expect(sydneySpring.adjustedLocalTime).toBe('03:30');

    const slots = scheduleSnackSlots('2026-03-29', 'Europe/Paris', 4, ['02:30', '08:00', '12:00', '16:00']);
    expect(slots).toHaveLength(4);
    expect(slots[0]!.localTime).toBe('03:30');
    expect(new Set(slots.map((s) => s.resolved.isoUtc)).size).toBe(4);
  });

  it('resolves fall-back ambiguous wall-clock time deterministically across UTC-west, UTC+0, and UTC-east zones', () => {
    // America/New_York falls back 2026-11-01 at 02:00 -> 01:00
    const nyFall = resolveZonedInstant('2026-11-01', '01:30', 'America/New_York');
    expect(nyFall.dstTransition).toBe('fall_back_overlap');
    expect(nyFall.adjustedLocalTime).toBe('01:30');

    // Europe/London falls back 2026-10-25 at 02:00 -> 01:00
    const londonFall = resolveZonedInstant('2026-10-25', '01:30', 'Europe/London');
    expect(londonFall.dstTransition).toBe('fall_back_overlap');
    expect(londonFall.adjustedLocalTime).toBe('01:30');

    // Europe/Paris falls back 2026-10-25 at 03:00 -> 02:00
    const parisFall = resolveZonedInstant('2026-10-25', '02:30', 'Europe/Paris');
    expect(parisFall.dstTransition).toBe('fall_back_overlap');
    expect(parisFall.adjustedLocalTime).toBe('02:30');

    // Australia/Sydney falls back 2026-04-05 at 03:00 -> 02:00
    const sydneyFall = resolveZonedInstant('2026-04-05', '02:30', 'Australia/Sydney');
    expect(sydneyFall.dstTransition).toBe('fall_back_overlap');
    expect(sydneyFall.adjustedLocalTime).toBe('02:30');

    const slots = scheduleSnackSlots('2026-10-25', 'Europe/Paris', 4, ['02:30', '08:00', '12:00', '16:00']);
    expect(slots).toHaveLength(4);
    expect(new Set(slots.map((s) => s.resolved.isoUtc)).size).toBe(4);
  });
});

describe('L1 Swap Chips, Variant Swaps & Autoregulation', () => {
  it('shortens duration by dropping optional blocks first without compressing warmup/cooldown/rest and supports instant revert', () => {
    const profile = makeProfile({ sessionFormat: 'standard_30m', capacityTier: 2 });
    const safety = evaluateSafetyTriage({}, profile);
    const plan = compileWeekPlan(profile, safety, '2026-04-06', { isCalibrationWeek: false });
    const occ = plan.occurrences[0]!;

    const origWarmupSec = calculateBlockDurationSec(occ.blocks.find((b) => b.phase === 'warmup')!);
    const origCooldownSec = calculateBlockDurationSec(occ.blocks.find((b) => b.phase === 'cooldown')!);

    const shortened = applySwapChip(occ, { kind: 'duration', targetMinutes: 10 }, profile, safety);
    expect(shortened.provenance.reversible).toBe(true);
    expect(shortened.occurrence.durationCapSec).toBe(600);
    expect(calculateBlockDurationSec(shortened.occurrence.blocks.find((b) => b.phase === 'warmup')!)).toBe(
      origWarmupSec,
    );
    expect(calculateBlockDurationSec(shortened.occurrence.blocks.find((b) => b.phase === 'cooldown')!)).toBe(
      origCooldownSec,
    );

    const reverted = revertSwap(shortened);
    expect(reverted.durationCapSec).toBe(occ.durationCapSec);
    expect(reverted.blocks.length).toBe(occ.blocks.length);
  });

  it('never raises impact or difficulty on feel/equipment/variant swaps', () => {
    const profile = makeProfile({ capacityTier: 1, weightKg: 105, capabilityFlags: [], equipment: ['dumbbells'] });
    const safety = evaluateSafetyTriage({}, profile);
    const plan = compileWeekPlan(profile, safety, '2026-04-06');
    const occ = plan.occurrences[0]!;

    const pushed = applySwapChip(occ, { kind: 'feel', level: 'push' }, profile, safety);
    for (const block of pushed.occurrence.blocks) {
      expect(block.intensityTarget.zone).toBeLessThanOrEqual(safety.maxZone);
    }

    const eqSwapped = applySwapChip(occ, { kind: 'equipment', equipment: [] }, profile, safety);
    for (const block of eqSwapped.occurrence.blocks) {
      for (const st of block.stations) {
        const v = getVariantById(st.variantId)!;
        expect(v.impactTier).toBeLessThanOrEqual(safety.maxImpactTier);
      }
    }

    const varSwapped = swapExerciseVariant(occ, 1, 'too_hard', profile, safety);
    expect(varSwapped.provenance.reversible).toBe(true);
    expect(varSwapped.occurrence.compiledSegments?.length).toBeGreaterThan(0);
  });

  it('progresses 1 dimension on 2x too_easy >=90%, regresses on 2x too_hard or <70%, and triggers 70% welcome-back after >=7 days', () => {
    const profile = makeProfile({ capacityTier: 1, goalPrimary: 'stamina', daysPerWeek: 3 });

    const easy1: SessionResult = {
      occurrenceId: 'e1',
      completedAt: '2026-04-06T08:00:00Z',
      elapsedSec: 1200,
      activeModerateSec: 900,
      activeVigorousSec: 0,
      completionPct: 100,
      feedbackEffort: 'too_easy',
    };
    const easy2: SessionResult = {
      ...easy1,
      occurrenceId: 'e2',
      completedAt: '2026-04-08T08:00:00Z',
      completionPct: 95,
    };
    const prog = applyPostSessionFeedback([easy1], easy2, profile);
    expect(prog.adaptations).toHaveLength(1);
    expect(prog.adaptations[0]!.trigger).toBe('two_easy');
    expect(prog.adaptations[0]!.dimension).toBe('frequency');

    const hard1: SessionResult = { ...easy1, occurrenceId: 'h1', feedbackEffort: 'too_hard' };
    const hard2: SessionResult = { ...easy2, occurrenceId: 'h2', feedbackEffort: 'too_hard' };
    const reg = applyPostSessionFeedback([hard1], hard2, profile);
    expect(reg.adaptations.some((a) => a.trigger === 'two_hard')).toBe(true);

    const welcomeBackResult: SessionResult = {
      ...easy1,
      occurrenceId: 'wb1',
      completedAt: '2026-04-16T08:00:00Z', // 10 days after 2026-04-06
      feedbackEffort: 'just_right',
    };
    const wb = applyPostSessionFeedback([easy1], welcomeBackResult, profile);
    expect(wb.welcomeBackVolumeScale).toBe(0.7);
    expect(wb.adaptations.some((a) => a.trigger === 'missed_week')).toBe(true);
  });
});

describe('expanded catalog equipment and safety gating', () => {
  const pick = (profile: UserProfile) => {
    const safety = evaluateSafetyTriage({}, profile);
    const used = new Set<string>();
    for (const pattern of MOVEMENT_PATTERNS) {
      const excludeIds = new Set<string>();
      for (let v = selectSafeVariant(pattern, profile, safety); v; v = selectSafeVariant(pattern, profile, safety, { excludeIds })) {
        used.add(v.id);
        excludeIds.add(v.id);
      }
    }
    return used;
  };

  it('never auto-programs bench or stair moves without the equipment', () => {
    const used = pick(makeProfile({ equipment: ['dumbbells'] }));
    for (const id of ['ph_db_bench_press', 'hg_db_hip_thrust', 'cd_stair_climb']) expect(used).not.toContain(id);
    expect(pick(makeProfile({ equipment: ['dumbbells', 'bench'] }))).toContain('ph_db_bench_press');
  });

  it('keeps heavy barbell work away from no-Valsalva profiles', () => {
    const used = pick(makeProfile({ equipment: ['gym'], conditionFlags: ['beta_blocker'] }));
    expect([...used].filter((id) => id.includes('_bb_'))).toEqual([]);
  });
});
