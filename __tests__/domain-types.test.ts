import { describe, expect, it } from 'vitest';
import {
  activeAerobicMinutes,
  cmToFeetInches,
  computeBmi,
  feetInchesToCm,
  formatHeight,
  formatWeight,
  isCapacityTier,
  isCurveShape,
  isEffortFeedback,
  isGoalType,
  isImpactTier,
  isJoint,
  isMovementPattern,
  isMuscleDisplayGroup,
  isOccurrenceState,
  isSafetyState,
  isSessionFormat,
  isValidLocalDate,
  isValidLocalTime,
  isZone,
  kgToLb,
  lbToKg,
  MOVEMENT_PATTERNS,
  MUSCLE_DISPLAY_GROUPS,
  type CompiledSegment,
  type ExerciseEdge,
  type MovementVariant,
  type SafetyDecision,
  type SafetyRule,
  type ScheduledOccurrence,
  type SessionBlock,
  type SessionResult,
  type UserProfile,
  type WeekPlan,
} from '../src/domain';

describe('domain type guards', () => {
  it('validates canonical safety states, zones, impact tiers, and capacity tiers', () => {
    expect(isSafetyState('eligible')).toBe(true);
    expect(isSafetyState('emergency')).toBe(true);
    expect(isSafetyState('cleared')).toBe(false);

    expect(isCapacityTier(0)).toBe(true);
    expect(isCapacityTier(4)).toBe(true);
    expect(isCapacityTier(5)).toBe(false);

    expect(isZone(1)).toBe(true);
    expect(isZone(5)).toBe(true);
    expect(isZone(0)).toBe(false);
    expect(isZone(6)).toBe(false);

    expect(isImpactTier(0)).toBe(true);
    expect(isImpactTier(3)).toBe(true);
    expect(isImpactTier(4)).toBe(false);
  });

  it('validates the 13 movement patterns and 18 canonical muscle display groups', () => {
    expect(MOVEMENT_PATTERNS).toHaveLength(13);
    expect(MUSCLE_DISPLAY_GROUPS).toHaveLength(18);
    expect(isMovementPattern('squat')).toBe(true);
    expect(isMovementPattern('cardio_cyclic')).toBe(true);
    expect(isMovementPattern('olympic_lift')).toBe(false);

    expect(isMuscleDisplayGroup('quadriceps')).toBe(true);
    expect(isMuscleDisplayGroup('diaphragm_breathing')).toBe(true);
    expect(isMuscleDisplayGroup('bicep')).toBe(false);
  });

  it('validates goals, formats, joints, curves, occurrence states, and feedback', () => {
    expect(isGoalType('stamina')).toBe(true);
    expect(isGoalType('marathon')).toBe(false);
    expect(isSessionFormat('snacks_5m')).toBe(true);
    expect(isSessionFormat('90m')).toBe(false);
    expect(isJoint('knee')).toBe(true);
    expect(isJoint('elbow')).toBe(false);
    expect(isCurveShape('taper_down')).toBe(true);
    expect(isCurveShape('zigzag')).toBe(false);
    expect(isOccurrenceState('planned')).toBe(true);
    expect(isOccurrenceState('running')).toBe(false);
    expect(isEffortFeedback('just_right')).toBe(true);
    expect(isEffortFeedback('impossible')).toBe(false);
  });

  it('validates strict local YYYY-MM-DD dates and HH:MM times', () => {
    expect(isValidLocalDate('2026-02-28')).toBe(true);
    expect(isValidLocalDate('2026-02-29')).toBe(false);
    expect(isValidLocalDate('2024-02-29')).toBe(true);
    expect(isValidLocalDate('2026-13-01')).toBe(false);
    expect(isValidLocalDate('26-01-01')).toBe(false);

    expect(isValidLocalTime('00:00')).toBe(true);
    expect(isValidLocalTime('23:59')).toBe(true);
    expect(isValidLocalTime('24:00')).toBe(false);
    expect(isValidLocalTime('8:00')).toBe(false);
  });
});

describe('SI unit conversion and formatting helpers', () => {
  it('round-trips kg and lb accurately', () => {
    const kg = 108;
    const lb = kgToLb(kg);
    expect(lb).toBeCloseTo(238.099, 2);
    expect(lbToKg(lb)).toBeCloseTo(kg, 6);
  });

  it('round-trips cm and feet/inches including 12-inch rollover', () => {
    expect(cmToFeetInches(180)).toEqual({ feet: 5, inches: 11 });
    expect(cmToFeetInches(182.88)).toEqual({ feet: 6, inches: 0 });
    expect(cmToFeetInches(182.5)).toEqual({ feet: 6, inches: 0 });
    expect(feetInchesToCm(5, 11)).toBeCloseTo(180.34, 2);
    expect(feetInchesToCm(6, 0)).toBeCloseTo(182.88, 2);
  });

  it('formats weights and heights from internal SI values', () => {
    expect(formatWeight(108, 'metric')).toBe('108 kg');
    expect(formatWeight(108, 'imperial')).toBe('238.1 lb');
    expect(formatHeight(180, 'metric')).toBe('180 cm');
    expect(formatHeight(180, 'imperial')).toBe('5\'11"');
  });

  it('computes BMI and WHO active aerobic minutes accurately', () => {
    expect(computeBmi(108, 180)).toBeCloseTo(33.33, 2);
    // 4 x 5-min walks with 3 min moderate each = 720s moderate, 0s vigorous => 12 min
    expect(activeAerobicMinutes(720, 0)).toBe(12);
    // 10 min moderate + 5 min vigorous = 20 WHO aerobic minutes
    expect(activeAerobicMinutes(600, 300)).toBe(20);
  });

  it('rejects negative, NaN, and non-finite inputs', () => {
    expect(() => kgToLb(-1)).toThrow(RangeError);
    expect(() => lbToKg(Number.NaN)).toThrow(RangeError);
    expect(() => cmToFeetInches(Number.POSITIVE_INFINITY)).toThrow(RangeError);
    expect(() => feetInchesToCm(-5, 2)).toThrow(RangeError);
    expect(() => computeBmi(0, 180)).toThrow(RangeError);
    expect(() => activeAerobicMinutes(-10, 0)).toThrow(RangeError);
  });
});

describe('frozen domain contract structural compatibility', () => {
  it('constructs a cohesive end-to-end profile, safety, variant, plan, and result graph in SI units', () => {
    const profile: UserProfile = {
      id: 'user_1',
      goalPrimary: 'stamina',
      ageYears: 38,
      weightKg: 108,
      heightCm: 178,
      displayWeight: false,
      preferredUnit: 'metric',
      sessionFormat: 'standard_30m',
      daysPerWeek: 3,
      preferredWindows: ['morning'],
      bedtimeLocal: '23:00',
      timezone: 'Europe/Berlin',
      equipment: ['chair', 'wall'],
      capacityTier: 1,
      jointFlags: [{ joint: 'knee', severity: 1 }],
      conditionFlags: [],
      capabilityFlags: [],
      intensityDisplay: 'talk',
    };

    const decision: SafetyDecision = {
      state: 'eligible',
      assessedAt: '2026-12-20T17:00:00Z',
      policyVersion: '1.0.0',
      maxImpactTier: 1,
      maxZone: 3,
      excludedTags: ['plyometric', 'prone'],
      noRapidFloorTransitions: true,
      lateVigorousBufferMin: 120,
      reassessOnChange: true,
    };

    const rule: SafetyRule = {
      id: 'rule_high_bw_impact_gate',
      version: 1,
      title: 'Impact gate for unconditioned beginners',
      category: 'biomechanical',
      triggerCondition: 'capacityTier <= 1 && !impact_cleared',
      maxImpactTier: 1,
      noRapidFloorTransitions: true,
      userGuidance: 'Use grounded, low-impact options until passing the Impact Gate.',
    };

    const variant: MovementVariant = {
      id: 'chair_sit_to_stand',
      version: 1,
      name: 'High Chair Sit-to-Stand',
      pattern: 'squat',
      equipmentTier: 'BW',
      requiredEquipment: ['chair'],
      impactTier: 1,
      difficultyScore: 2,
      posture: 'seated',
      requiresFloorTransition: false,
      laterality: 'bilateral',
      jointStress: { knee: 1, hip: 1 },
      contraindicationTags: [],
      muscleRoles: [
        { muscleId: 'vastus_lateralis', displayGroup: 'quadriceps', role: 'primary' },
        { muscleId: 'gluteus_maximus', displayGroup: 'glutes', role: 'primary' },
      ],
      instructions: {
        setup: ['Sit near the front of a sturdy chair, feet flat.'],
        steps: ['Lean slightly forward and stand smoothly.', 'Lower under control to the seat.'],
        breathing: 'Exhale as you stand, inhale as you sit.',
        defaultTempo: '2-1-2-0',
        commonMistakes: [{ mistake: 'Knees collapsing inward', fix: 'Track knees over middle toes.' }],
        stopIf: ['Sharp knee pain above 5/10'],
      },
      officeSafe: true,
      quiet: true,
      assetSetId: 'chair_sit_to_stand_v1',
    };

    const edge: ExerciseEdge = {
      fromVariantId: 'chair_sit_to_stand',
      toVariantId: 'box_squat_parallel',
      relation: 'progression',
      gate: {
        minSets: 2,
        minReps: 12,
        maxRpe: 6,
        consecutiveSessions: 2,
        requiresPainFree: true,
      },
    };

    const block: SessionBlock = {
      id: 'blk_main',
      phase: 'main',
      structure: {
        type: 'intervals',
        workSec: 20,
        restSec: 40,
        rounds: 6,
        includeLastRest: true,
        restZone: 1,
        extendableRest: true,
      },
      curve: {
        shape: 'ramp_up',
        startZone: 1,
        peakZone: 3,
        endZone: 1,
        keyframes: [
          { t: 0, zone: 1 },
          { t: 0.7, zone: 3 },
          { t: 1, zone: 1 },
        ],
      },
      intensityTarget: {
        zone: 2,
        rpeRange: [3, 4],
        talkCue: 'full_sentences',
      },
      optional: false,
      stations: [{ variantId: variant.id, dose: { seconds: 20 } }],
    };

    const segment: CompiledSegment = {
      id: 'seg_1',
      blockId: block.id,
      phase: 'main',
      kind: 'work',
      variantId: variant.id,
      label: variant.name,
      durationSec: 20,
      roundIndex: 1,
      totalRounds: 6,
      intensityTarget: block.intensityTarget,
      countsAsActiveAerobic: true,
    };

    const occurrence: ScheduledOccurrence = {
      id: 'occ_1',
      userId: profile.id,
      templateVersion: 'stamina_v1',
      localDate: '2026-12-21',
      localTime: '08:00',
      timezone: profile.timezone,
      durationCapSec: 1200,
      curvePreset: 'ramp_up',
      blocks: [block],
      compiledSegments: [segment],
      state: 'planned',
    };

    const plan: WeekPlan = {
      id: 'week_2026_w52',
      userId: profile.id,
      weekStartDate: '2026-12-21',
      timezone: profile.timezone,
      templateId: 'stamina_stabilizer',
      templateVersion: '1.0.0',
      safetyPolicyVersion: decision.policyVersion,
      isCalibrationWeek: true,
      targetActiveAerobicMin: 60,
      occurrences: [occurrence],
      uncoveredMovementGaps: ['loaded_pull'],
      generatedAt: '2026-12-20T17:05:00Z',
    };

    const result: SessionResult = {
      occurrenceId: occurrence.id,
      completedAt: '2026-12-21T08:22:00Z',
      elapsedSec: 1200,
      activeModerateSec: 720,
      activeVigorousSec: 0,
      completionPct: 100,
      feedbackEffort: 'just_right',
      variantLogs: [
        {
          variantId: variant.id,
          setsCompleted: 2,
          repsPerSet: [12, 12],
          peakRpe: 5,
          painFree: true,
        },
      ],
    };

    expect(profile.weightKg).toBe(108);
    expect(rule.maxImpactTier).toBe(decision.maxImpactTier);
    expect(edge.fromVariantId).toBe(variant.id);
    expect(plan.occurrences).toHaveLength(1);
    expect(activeAerobicMinutes(result.activeModerateSec, result.activeVigorousSec)).toBe(12);
  });
});
