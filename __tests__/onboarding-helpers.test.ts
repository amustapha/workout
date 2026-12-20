import { describe, expect, it } from 'vitest';
import {
  buildPlanExplanationBadges,
  buildUserProfileFromDraft,
  compileWeekPlan,
  createDefaultOnboardingDraft,
  createUnknownSafetyDecision,
  deriveCapacityTier,
  evaluateOnboardingSafety,
  getCurrentWeekStartDate,
  getLocalizedEmergencyGuidance,
  mapEquipmentOptionsToProfile,
  normalizeBedtime,
  resolveBootstrapRoute,
  validateStep2Body,
} from '../src/engine';

describe('onboarding helpers — SI conversion & defaults', () => {
  it('defaults displayWeight to false on new drafts and built profiles', () => {
    const draft = createDefaultOnboardingDraft('America/New_York');
    expect(draft.displayWeight).toBe(false);

    const profile = buildUserProfileFromDraft(draft);
    expect(profile.displayWeight).toBe(false);
    expect(profile.weightKg).toBe(75);
    expect(profile.timezone).toBe('America/New_York');
  });

  it('converts imperial weight (lb) and height (ft/in) into SI kg and cm', () => {
    const draft = createDefaultOnboardingDraft('America/Chicago');
    draft.preferredUnit = 'imperial';
    draft.weightInput = 238; // ~108.0 kg
    draft.heightFeetInput = 5;
    draft.heightInchesInput = 10; // 70 in = 177.8 cm
    draft.displayWeight = true;

    const profile = buildUserProfileFromDraft(draft);
    expect(profile.preferredUnit).toBe('imperial');
    expect(profile.weightKg).toBeCloseTo(108.0, 1);
    expect(profile.heightCm).toBeCloseTo(177.8, 1);
    expect(profile.displayWeight).toBe(true);
  });

  it('keeps metric weight and optional height in SI directly', () => {
    const draft = createDefaultOnboardingDraft('Europe/Berlin');
    draft.preferredUnit = 'metric';
    draft.weightInput = 82.5;
    draft.heightCmInput = 180;

    const profile = buildUserProfileFromDraft(draft);
    expect(profile.weightKg).toBe(82.5);
    expect(profile.heightCm).toBe(180);
  });

  it('normalizes valid HH:MM bedtime and ignores malformed values', () => {
    expect(normalizeBedtime('22:30')).toBe('22:30');
    expect(normalizeBedtime('9:05')).toBe('09:05');
    expect(normalizeBedtime('25:00')).toBeUndefined();
    expect(normalizeBedtime('abc')).toBeUndefined();
  });

  it('maps equipment option chips cleanly to engine equipment strings', () => {
    expect(mapEquipmentOptionsToProfile(['none'])).toEqual([]);
    expect(mapEquipmentOptionsToProfile(['bands_dumbbells', 'bench_step'])).toEqual([
      'bench',
      'dumbbells',
      'resistance_band',
      'step',
    ]);
    expect(mapEquipmentOptionsToProfile(['gym', 'pool'])).toEqual(['gym', 'pool']);
  });
});

describe('onboarding helpers — capacityTier derivation', () => {
  it('defaults to T0 gentle familiarization when stamina step is skipped', () => {
    expect(deriveCapacityTier(undefined, true)).toBe(0);
    expect(
      deriveCapacityTier(
        {
          briskWalk: '30_plus',
          twoFlightsStairs: 'easy',
          weeklyActivity: 'vigorous_5_plus',
        },
        true,
      ),
    ).toBe(0);
  });

  it('derives T0 through T4 across increasing stamina baselines', () => {
    expect(
      deriveCapacityTier({
        briskWalk: 'under_5',
        twoFlightsStairs: 'stop_to_catch_breath',
        weeklyActivity: 'none',
      }),
    ).toBe(0);

    expect(
      deriveCapacityTier({
        briskWalk: '5_to_15',
        twoFlightsStairs: 'winded_settles_fast',
        weeklyActivity: 'light_1_2',
      }),
    ).toBe(1);

    expect(
      deriveCapacityTier({
        briskWalk: '15_to_30',
        twoFlightsStairs: 'comfortable',
        weeklyActivity: 'light_1_2',
      }),
    ).toBe(2);

    expect(
      deriveCapacityTier({
        briskWalk: '30_plus',
        twoFlightsStairs: 'comfortable',
        weeklyActivity: 'moderate_3_4',
      }),
    ).toBe(3);

    expect(
      deriveCapacityTier({
        briskWalk: '30_plus',
        twoFlightsStairs: 'easy',
        weeklyActivity: 'vigorous_5_plus',
      }),
    ).toBe(4);
  });
});

describe('onboarding helpers — safety triage & bootstrap routing', () => {
  it('routes new or unknown users to /onboarding', () => {
    expect(resolveBootstrapRoute(null, null)).toBe('/onboarding');

    const draft = createDefaultOnboardingDraft('UTC');
    draft.safetyAnswers = { screenSkipped: true };
    const { profile, decision } = evaluateOnboardingSafety(draft, {
      assessedAt: '2026-01-05T10:00:00.000Z',
    });
    expect(decision.state).toBe('unknown');
    expect(resolveBootstrapRoute(profile, decision)).toBe('/onboarding');
  });

  it('routes severe distress to emergency hard-stop and generates zero occurrences', () => {
    const draft = createDefaultOnboardingDraft('America/New_York');
    draft.safetyAnswers = { severeBreathlessnessAtRest: true };

    const { profile, decision } = evaluateOnboardingSafety(draft, {
      assessedAt: '2026-01-05T10:00:00.000Z',
    });
    expect(decision.state).toBe('emergency');
    expect(resolveBootstrapRoute(profile, decision)).toBe('/emergency');
    // Even without a saved profile, an emergency decision must route to /emergency.
    expect(resolveBootstrapRoute(null, decision)).toBe('/emergency');

    const plan = compileWeekPlan(profile, decision, '2026-01-05');
    expect(plan.occurrences).toHaveLength(0);
  });

  it('routes breathless while dressing to review, then clears cleanly on clinician acknowledgment', () => {
    const draft = createDefaultOnboardingDraft('Europe/London');
    draft.weightInput = 108;
    draft.safetyAnswers = { breathlessAtRestOrDressing: true };

    const initial = evaluateOnboardingSafety(draft, {
      assessedAt: '2026-01-05T10:00:00.000Z',
    });
    expect(initial.decision.state).toBe('review');
    expect(resolveBootstrapRoute(initial.profile, initial.decision)).toBe('/emergency');

    const clearedDraft = { ...draft, clinicianCleared: true };
    const cleared = evaluateOnboardingSafety(clearedDraft, {
      assessedAt: '2026-01-05T10:05:00.000Z',
    });
    expect(cleared.decision.state).toBe('eligible');
    expect(resolveBootstrapRoute(cleared.profile, cleared.decision)).toBe('/');
  });

  it('routes restricted users (e.g., PEM or pregnancy) to Home with capped zones and badges', () => {
    const draft = createDefaultOnboardingDraft('America/New_York');
    draft.conditionFlags = ['beta_blocker'];
    draft.safetyAnswers = { pemOrPostViralFatigue: true };
    draft.bedtimeLocal = '22:30';
    draft.equipmentOptions = ['none'];

    const { profile, decision } = evaluateOnboardingSafety(draft, {
      assessedAt: '2026-01-05T10:00:00.000Z',
    });
    expect(decision.state).toBe('restricted');
    expect(decision.maxZone).toBeLessThanOrEqual(2);
    expect(decision.excludedTags).toContain('no_valsalva');
    expect(decision.excludedTags).toContain('hr_targets_disabled');
    expect(resolveBootstrapRoute(profile, decision)).toBe('/');

    const plan = compileWeekPlan(profile, decision, '2026-01-05');
    const badges = buildPlanExplanationBadges(profile, decision, plan);
    const badgeIds = badges.map((b) => b.id);
    expect(badgeIds).toContain('calibration_week');
    expect(badgeIds).toContain('restricted_caps');
    expect(badgeIds).toContain('beta_blocker_mode');
    expect(badgeIds).toContain('bedtime_buffer');
    expect(badgeIds).toContain('gap_0');
  });

  it('routes eligible users with clear screen to Home', () => {
    const draft = createDefaultOnboardingDraft('America/New_York');
    draft.safetyAnswers = { ordinaryExertionBreathlessness: true };
    const { profile, decision } = evaluateOnboardingSafety(draft, {
      assessedAt: '2026-01-05T10:00:00.000Z',
    });
    expect(decision.state).toBe('eligible');
    expect(resolveBootstrapRoute(profile, decision)).toBe('/');
  });

  it('returns localized emergency numbers and valid Monday week start dates', () => {
    expect(getLocalizedEmergencyGuidance('America/New_York').emergencyNumber).toBe('911');
    expect(getLocalizedEmergencyGuidance('Europe/London').emergencyNumber).toBe('999');
    expect(getLocalizedEmergencyGuidance('Europe/Paris').emergencyNumber).toBe('112');
    expect(getLocalizedEmergencyGuidance('Australia/Sydney').emergencyNumber).toBe('000');

    // 2026-01-07 is a Wednesday -> Monday is 2026-01-05
    expect(getCurrentWeekStartDate(new Date(2026, 0, 7))).toBe('2026-01-05');
  });

  it('validates Step 2 age and weight bounds and resets blocked state to unknown cleanly', () => {
    const validDraft = createDefaultOnboardingDraft('UTC');
    expect(validateStep2Body(validDraft).valid).toBe(true);

    const underAge = { ...validDraft, ageYears: 10 };
    expect(validateStep2Body(underAge).valid).toBe(false);
    expect(validateStep2Body(underAge).ageError).toBeDefined();

    const badWeight = { ...validDraft, weightInput: Number.NaN };
    expect(validateStep2Body(badWeight).valid).toBe(false);
    expect(validateStep2Body(badWeight).weightError).toBeDefined();

    const unknownDecision = createUnknownSafetyDecision('2026-01-05T10:00:00.000Z');
    expect(unknownDecision.state).toBe('unknown');
    expect(resolveBootstrapRoute(buildUserProfileFromDraft(validDraft), unknownDecision)).toBe(
      '/onboarding',
    );
  });
});
