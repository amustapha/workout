import type {
  ImpactTier,
  IntensityDisplayMode,
  Joint,
  SafetyDecision,
  SafetyRule,
  SafetyState,
  UserProfile,
  Zone,
} from '../domain/types';

export const SAFETY_POLICY_VERSION = '1.0.0';

export interface SafetyTriageAnswers {
  screenSkipped?: boolean;
  // Emergency triggers (immediate hard stop, localized emergency action)
  chestPainAtRest?: boolean;
  severeBreathlessnessAtRest?: boolean;
  cyanosisOrBlueLips?: boolean;
  syncopeOrCollapse?: boolean;
  confusionOrStrokeSigns?: boolean;
  // Urgent triggers (urgent clinical assessment)
  newOrWorseningBreathlessness?: boolean;
  coughingBlood?: boolean;
  unilateralCalfSwellingWithDyspnea?: boolean;
  newSymptomaticPalpitations?: boolean;
  // Review triggers (pause generated workouts until medically cleared)
  breathlessAtRestOrDressing?: boolean;
  orthopnea?: boolean;
  unexplainedDizziness?: boolean;
  exertionalChestDiscomfort?: boolean;
  ankleSwelling?: boolean;
  // Ordinary exertion breathlessness (explicitly non-pathological when settling in 1-2 min)
  ordinaryExertionBreathlessness?: boolean;
  // Restricted triggers (capped low-to-moderate training or medical clearance notice)
  knownCardiovascularMetabolicRenalInactive?: boolean;
  acuteIllnessOrFever?: boolean;
  recentSurgeryOrInjury?: boolean;
  uncontrolledHypertension?: boolean;
  pemOrPostViralFatigue?: boolean;
  pregnant?: boolean;
  // Circadian preference
  sleepSensitive?: boolean;
  // Optional deterministic timestamp for testing
  assessedAt?: string;
}

export const SAFETY_RULES: readonly SafetyRule[] = Object.freeze([
  Object.freeze({
    id: 'SR-001',
    version: 1,
    title: 'Emergency cardiopulmonary or neurological red flags',
    category: 'triage',
    triggerCondition:
      'chestPainAtRest || severeBreathlessnessAtRest || cyanosisOrBlueLips || syncopeOrCollapse || confusionOrStrokeSigns',
    resultingState: 'emergency',
    maxImpactTier: 0,
    maxZone: 1,
    userGuidance:
      'Stop immediately and seek emergency medical care. Guided workouts and timers are disabled.',
    clinicalReference: 'ACSM Preparticipation Health Screening / PAR-Q+',
  }),
  Object.freeze({
    id: 'SR-002',
    version: 1,
    title: 'Urgent cardiopulmonary warning signs',
    category: 'triage',
    triggerCondition:
      'newOrWorseningBreathlessness || coughingBlood || unilateralCalfSwellingWithDyspnea || newSymptomaticPalpitations',
    resultingState: 'urgent',
    maxImpactTier: 0,
    maxZone: 1,
    userGuidance:
      'Seek urgent clinical evaluation before exercising. Escalate to emergency care if symptoms worsen.',
    clinicalReference: 'ACSM Preparticipation Health Screening',
  }),
  Object.freeze({
    id: 'SR-003',
    version: 1,
    title: 'Pathological dyspnea at rest/dressing or exertional warning signs',
    category: 'triage',
    triggerCondition:
      '(breathlessAtRestOrDressing || orthopnea || unexplainedDizziness || exertionalChestDiscomfort || ankleSwelling) && !clinician_cleared',
    resultingState: 'review',
    maxImpactTier: 0,
    maxZone: 1,
    userGuidance:
      'Breathlessness at rest or during daily tasks like dressing requires medical review before starting guided workouts.',
    clinicalReference: 'ACSM / PAR-Q+ Dyspnea Triage',
  }),
  Object.freeze({
    id: 'SR-004',
    version: 1,
    title: 'Restricted training conditions (inactive CV/metabolic, PEM, pregnancy, acute illness)',
    category: 'cardiovascular',
    triggerCondition:
      'knownCardiovascularMetabolicRenalInactive || acuteIllnessOrFever || recentSurgeryOrInjury || uncontrolledHypertension || pemOrPostViralFatigue || pregnant',
    resultingState: 'restricted',
    maxImpactTier: 1,
    maxZone: 3,
    excludedTags: ['no_valsalva', 'impact_restricted'],
    userGuidance:
      'Training is capped at gentle-to-moderate effort without breath-holding until cleared by a clinician.',
    clinicalReference: 'ACSM Guidelines 11th Ed.',
  }),
  Object.freeze({
    id: 'SR-005',
    version: 1,
    title: 'Impact Gate (decoupled from weight alone)',
    category: 'biomechanical',
    triggerCondition:
      '!impact_cleared && (capacityTier <= 1 || weightKg >= 100 || bmi >= 35)',
    maxImpactTier: 1,
    excludedTags: ['impact_restricted'],
    userGuidance:
      'High-impact plyometrics stay locked until base conditioning and joint readiness criteria are met.',
    clinicalReference: 'Ground Reaction Force / Impact Gate Protocol',
  }),
  Object.freeze({
    id: 'SR-006',
    version: 1,
    title: 'Orthostatic and floor-transition protection',
    category: 'biomechanical',
    triggerCondition: '!floor_ok || capacityTier <= 1 || ageYears >= 65 || pregnancy || restricted',
    noRapidFloorTransitions: true,
    excludedTags: ['no_floor_transition'],
    userGuidance:
      'Use upright, seated, or inclined setups and avoid rapid floor-to-standing transitions.',
    clinicalReference: 'Orthostatic & Diaphragmatic Comfort Guideline',
  }),
  Object.freeze({
    id: 'SR-007',
    version: 1,
    title: 'Beta-blocker and hypertension breathing/intensity guardrail',
    category: 'cardiovascular',
    triggerCondition: 'beta_blocker || htn',
    excludedTags: ['no_valsalva', 'hr_targets_disabled'],
    userGuidance:
      'Exhale through effort (no Valsalva breath-holding) and pace using Talk Test or CR-10 RPE instead of heart rate.',
    clinicalReference: 'ACSM / AHA Exercise Prescription on Beta-Blockers',
  }),
  Object.freeze({
    id: 'SR-008',
    version: 1,
    title: 'Late-evening vigorous exercise sleep buffer',
    category: 'circadian',
    triggerCondition: 'vigorousSessionWithinBedtimeBuffer',
    lateVigorousBufferMin: 120,
    userGuidance:
      'Finish vigorous sessions at least 2 hours before bedtime (4 hours if sleep-sensitive), or switch to steady Z1-Z2/mobility.',
    clinicalReference: 'Stutz 2019; Leota 2025 Nature Communications',
  }),
  Object.freeze({
    id: 'SR-009',
    version: 1,
    title: 'Silbernagel pain-monitoring threshold',
    category: 'pain',
    triggerCondition: 'painScore >= 4 || nextDayFunction === "impaired"',
    userGuidance:
      'Stop or swap the joint-offending movement when joint pain reaches 4/10 or impairs next-day function.',
    clinicalReference: 'Silbernagel Pain-Monitoring Model',
  }),
]);

function computeBmi(profile: UserProfile): number | undefined {
  if (!profile.heightCm || profile.heightCm <= 0) {
    return undefined;
  }
  const heightM = profile.heightCm / 100;
  return profile.weightKg / (heightM * heightM);
}

function hasEmergencyTrigger(answers: SafetyTriageAnswers): boolean {
  return Boolean(
    answers.chestPainAtRest ||
      answers.severeBreathlessnessAtRest ||
      answers.cyanosisOrBlueLips ||
      answers.syncopeOrCollapse ||
      answers.confusionOrStrokeSigns,
  );
}

function hasUrgentTrigger(answers: SafetyTriageAnswers): boolean {
  return Boolean(
    answers.newOrWorseningBreathlessness ||
      answers.coughingBlood ||
      answers.unilateralCalfSwellingWithDyspnea ||
      answers.newSymptomaticPalpitations,
  );
}

function hasReviewTrigger(answers: SafetyTriageAnswers): boolean {
  return Boolean(
    answers.breathlessAtRestOrDressing ||
      answers.orthopnea ||
      answers.unexplainedDizziness ||
      answers.exertionalChestDiscomfort ||
      answers.ankleSwelling,
  );
}

function hasRestrictedTrigger(answers: SafetyTriageAnswers, profile: UserProfile): boolean {
  return Boolean(
    answers.knownCardiovascularMetabolicRenalInactive ||
      answers.acuteIllnessOrFever ||
      answers.recentSurgeryOrInjury ||
      answers.uncontrolledHypertension ||
      answers.pemOrPostViralFatigue ||
      answers.pregnant ||
      profile.conditionFlags.includes('pem') ||
      profile.conditionFlags.includes('pregnancy'),
  );
}

function resolveState(answers: SafetyTriageAnswers, profile: UserProfile): SafetyState {
  if (hasEmergencyTrigger(answers)) {
    return 'emergency';
  }
  if (hasUrgentTrigger(answers)) {
    return 'urgent';
  }
  if (answers.screenSkipped) {
    return 'unknown';
  }
  const clinicianCleared = profile.capabilityFlags.includes('clinician_cleared');
  if (hasReviewTrigger(answers) && !clinicianCleared) {
    return 'review';
  }
  if (hasRestrictedTrigger(answers, profile)) {
    return 'restricted';
  }
  return 'eligible';
}

function getJointSeverity(profile: UserProfile, joint: Joint): number {
  let max = 0;
  for (const flag of profile.jointFlags) {
    if (flag.joint === joint && flag.severity > max) {
      max = flag.severity;
    }
  }
  return max;
}

function resolveMaxImpactTier(state: SafetyState, profile: UserProfile): ImpactTier {
  if (state === 'emergency' || state === 'urgent' || state === 'review' || state === 'unknown') {
    return 0;
  }

  const impactCleared = profile.capabilityFlags.includes('impact_cleared');
  const bmi = computeBmi(profile);
  const highMassNeedsGate = profile.weightKg >= 100 || (bmi !== undefined && bmi >= 35);

  let tier: ImpactTier;
  if (profile.capacityTier >= 3 && impactCleared) {
    tier = 3;
  } else if (profile.capacityTier >= 2 && impactCleared) {
    tier = 2;
  } else if (profile.capacityTier >= 2 && !highMassNeedsGate) {
    tier = 2;
  } else {
    tier = 1;
  }

  if (state === 'restricted') {
    tier = Math.min(tier, 1) as ImpactTier;
  }

  if (
    profile.conditionFlags.includes('osteoporosis') ||
    profile.conditionFlags.includes('knee_oa') ||
    profile.conditionFlags.includes('pregnancy')
  ) {
    tier = Math.min(tier, 1) as ImpactTier;
  }

  const lowerLimbSeverity = Math.max(
    getJointSeverity(profile, 'knee'),
    getJointSeverity(profile, 'ankle'),
    getJointSeverity(profile, 'hip'),
  );
  if (lowerLimbSeverity >= 3) {
    tier = 0;
  } else if (lowerLimbSeverity === 2) {
    tier = Math.min(tier, 1) as ImpactTier;
  }

  return tier;
}

function resolveMaxZone(
  state: SafetyState,
  answers: SafetyTriageAnswers,
  profile: UserProfile,
): Zone {
  if (state === 'emergency' || state === 'urgent' || state === 'review' || state === 'unknown') {
    return 1;
  }

  let capByTier: Zone;
  switch (profile.capacityTier) {
    case 0:
      capByTier = 2;
      break;
    case 1:
      capByTier = 3;
      break;
    case 2:
      capByTier = 4;
      break;
    case 3:
    case 4:
      capByTier = 5;
      break;
  }

  if (state === 'restricted') {
    if (
      answers.pemOrPostViralFatigue ||
      answers.uncontrolledHypertension ||
      profile.conditionFlags.includes('pem')
    ) {
      return Math.min(capByTier, 2) as Zone;
    }
    return Math.min(capByTier, 3) as Zone;
  }

  return capByTier;
}

function resolveExcludedTags(
  state: SafetyState,
  profile: UserProfile,
  maxImpactTier: ImpactTier,
  noRapidFloorTransitions: boolean,
): string[] {
  const tags = new Set<string>();

  if (maxImpactTier <= 1) {
    tags.add('impact_restricted');
  }
  if (noRapidFloorTransitions) {
    tags.add('no_floor_transition');
  }

  if (profile.conditionFlags.includes('htn')) {
    tags.add('htn');
    tags.add('heavy_axial_load');
    tags.add('no_valsalva');
  }
  if (profile.conditionFlags.includes('beta_blocker')) {
    tags.add('no_valsalva');
    tags.add('hr_targets_disabled');
  }
  if (profile.conditionFlags.includes('osteoporosis')) {
    tags.add('osteoporosis');
    tags.add('heavy_axial_load');
  }
  if (profile.conditionFlags.includes('knee_oa')) {
    tags.add('knee_oa');
  }
  if (profile.conditionFlags.includes('lbp')) {
    tags.add('acute_lbp');
  }
  if (profile.conditionFlags.includes('pregnancy')) {
    tags.add('pregnancy');
    tags.add('no_valsalva');
  }
  if (profile.conditionFlags.includes('asthma')) {
    tags.add('asthma_trigger_check');
  }
  if (state === 'restricted') {
    tags.add('no_valsalva');
  }

  if (getJointSeverity(profile, 'knee') >= 2) {
    tags.add('severe_knee_pain');
  }
  if (getJointSeverity(profile, 'wrist') >= 2) {
    tags.add('wrist_pain');
  }
  if (getJointSeverity(profile, 'shoulder') >= 2) {
    tags.add('shoulder_impingement');
    tags.add('overhead');
  }
  if (getJointSeverity(profile, 'lumbar') >= 2) {
    tags.add('acute_lbp');
  }
  if (getJointSeverity(profile, 'ankle') >= 2) {
    tags.add('achilles_pain');
  }

  return Array.from(tags).sort();
}

export function evaluateSafetyTriage(
  answers: SafetyTriageAnswers,
  profile: UserProfile,
): SafetyDecision {
  const state = resolveState(answers, profile);
  const maxImpactTier = resolveMaxImpactTier(state, profile);
  const maxZone = resolveMaxZone(state, answers, profile);

  const noRapidFloorTransitions = Boolean(
    !profile.capabilityFlags.includes('floor_ok') ||
      profile.capacityTier <= 1 ||
      profile.ageYears >= 65 ||
      profile.conditionFlags.includes('pregnancy') ||
      state === 'restricted',
  );

  const excludedTags = resolveExcludedTags(state, profile, maxImpactTier, noRapidFloorTransitions);
  const lateVigorousBufferMin = answers.sleepSensitive ? 240 : 120;

  return {
    state,
    assessedAt: answers.assessedAt ?? new Date().toISOString(),
    policyVersion: SAFETY_POLICY_VERSION,
    maxImpactTier,
    maxZone,
    excludedTags,
    noRapidFloorTransitions,
    lateVigorousBufferMin,
    reassessOnChange: true,
  };
}

export function canGenerateWorkout(decision: SafetyDecision): boolean {
  return decision.state === 'eligible' || decision.state === 'restricted';
}

export function resolveIntensityDisplayMode(profile: UserProfile): IntensityDisplayMode {
  if (profile.conditionFlags.includes('beta_blocker')) {
    return profile.intensityDisplay === 'talk' ? 'talk' : 'rpe';
  }
  if (profile.intensityDisplay === 'hr' && profile.hrMaxMeasured === undefined) {
    return 'talk';
  }
  return profile.intensityDisplay;
}

export function requiresEquipmentWeightCheck(profile: UserProfile): boolean {
  return profile.weightKg >= 100;
}

export function getEffectiveSafetyGuidance(
  decision: SafetyDecision,
  profile: UserProfile,
): string[] {
  const guidance: string[] = [];

  if (decision.state === 'emergency') {
    guidance.push(
      'Emergency symptoms reported. Seek immediate emergency medical care; guided workouts are disabled.',
    );
    return guidance;
  }
  if (decision.state === 'urgent') {
    guidance.push(
      'Urgent symptoms reported. Seek prompt clinical evaluation before starting any workout.',
    );
    return guidance;
  }
  if (decision.state === 'review') {
    guidance.push(
      'Medical review is required before generating workouts or fitness tests. Unlock once cleared by a clinician.',
    );
    return guidance;
  }
  if (decision.state === 'unknown') {
    guidance.push('Complete the brief health & safety screen before starting guided sessions.');
    return guidance;
  }

  if (decision.excludedTags.includes('no_valsalva')) {
    guidance.push('Breathe continuously and exhale on effort; never hold your breath (no Valsalva).');
  }
  if (profile.conditionFlags.includes('beta_blocker')) {
    guidance.push(
      'Heart-rate targets are disabled for beta-blocker use; pace strictly by Talk Test or CR-10 RPE.',
    );
  }
  if (decision.noRapidFloorTransitions) {
    guidance.push('Stay upright, seated, or inclined and avoid rapid floor-to-standing transitions.');
  }
  if (requiresEquipmentWeightCheck(profile)) {
    guidance.push(
      'Verify chair, bench, and step weight ratings before loading and prioritize sturdy non-rolling support.',
    );
  }

  return guidance;
}
