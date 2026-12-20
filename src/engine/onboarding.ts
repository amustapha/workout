import type {
  CapabilityFlag,
  CapacityTier,
  ConditionFlag,
  GoalType,
  Joint,
  JointFlag,
  PreferredUnit,
  SafetyDecision,
  SessionFormat,
  TimeWindow,
  UserProfile,
  WeekPlan,
} from '../domain/types';
import { feetInchesToCm, lbToKg } from '../domain/units';
import {
  evaluateSafetyTriage,
  requiresEquipmentWeightCheck,
  resolveIntensityDisplayMode,
  type SafetyTriageAnswers,
} from './safety';

// ==================== 1. ONBOARDING DRAFT & TYPES ====================

export type EquipmentOptionId =
  | 'none'
  | 'bands_dumbbells'
  | 'kettlebell'
  | 'bench_step'
  | 'gym'
  | 'stationary_bike'
  | 'pool';

export type BriskWalkOption = 'under_5' | '5_to_15' | '15_to_30' | '30_plus';
export type TwoFlightsStairsOption =
  | 'stop_to_catch_breath'
  | 'winded_settles_fast'
  | 'comfortable'
  | 'easy';
export type WeeklyActivityOption = 'none' | 'light_1_2' | 'moderate_3_4' | 'vigorous_5_plus';

export interface StaminaBaselineInput {
  briskWalk: BriskWalkOption;
  twoFlightsStairs: TwoFlightsStairsOption;
  weeklyActivity: WeeklyActivityOption;
}

export interface OnboardingDraft {
  goalPrimary: GoalType;
  goalSecondary?: GoalType;
  ageYears: number;
  preferredUnit: PreferredUnit;
  /** Weight in the currently selected preferredUnit (kg when metric, lb when imperial). */
  weightInput: number;
  /** Optional height in cm (metric) or total inches via heightFeet/heightInches (imperial). */
  heightCmInput?: number;
  heightFeetInput?: number;
  heightInchesInput?: number;
  /** Default false: hide weight on daily screens unless user opts in. */
  displayWeight: boolean;
  sessionFormat: SessionFormat;
  daysPerWeek: number;
  preferredWindows: TimeWindow[];
  /** Optional usual bedtime in HH:MM 24h format (e.g. "22:30"). */
  bedtimeLocal?: string;
  equipmentOptions: EquipmentOptionId[];
  jointFlags: JointFlag[];
  staminaSkipped: boolean;
  staminaBaseline?: StaminaBaselineInput;
  conditionFlags: ConditionFlag[];
  safetyAnswers: SafetyTriageAnswers;
  clinicianCleared: boolean;
  timezone: string;
}

export type BootstrapRoute = '/onboarding' | '/emergency' | '/';

export interface PlanExplanationBadge {
  id: string;
  label: string;
  detail: string;
  tone: 'info' | 'safety' | 'warning';
}

export interface EmergencyGuidanceInfo {
  regionLabel: string;
  emergencyNumber: string;
  callActionLabel: string;
  fallbackGuidance: string;
}

// ==================== 2. DEFAULTS & EQUIPMENT MAPPING ====================

export function detectLocalTimezone(): string {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (typeof tz === 'string' && tz.length > 0) {
      return tz;
    }
  } catch {
    // Fallback below when Intl timezone is unavailable.
  }
  return 'UTC';
}

export function createDefaultOnboardingDraft(timezone?: string): OnboardingDraft {
  return {
    goalPrimary: 'get_in_shape',
    ageYears: 35,
    preferredUnit: 'metric',
    weightInput: 75,
    displayWeight: false,
    sessionFormat: 'standard_30m',
    daysPerWeek: 3,
    preferredWindows: ['morning'],
    equipmentOptions: ['none'],
    jointFlags: [],
    staminaSkipped: false,
    conditionFlags: [],
    safetyAnswers: {},
    clinicianCleared: false,
    timezone: timezone ?? detectLocalTimezone(),
  };
}

const EQUIPMENT_OPTION_MAP: Record<EquipmentOptionId, readonly string[]> = {
  none: [],
  bands_dumbbells: ['resistance_band', 'dumbbells'],
  kettlebell: ['kettlebell'],
  bench_step: ['bench', 'step'],
  gym: ['gym'],
  stationary_bike: ['stationary_bike'],
  pool: ['pool'],
};

export function mapEquipmentOptionsToProfile(options: readonly EquipmentOptionId[]): string[] {
  const items = new Set<string>();
  for (const opt of options) {
    if (opt === 'none') continue;
    for (const mapped of EQUIPMENT_OPTION_MAP[opt]) {
      items.add(mapped);
    }
  }
  return Array.from(items).sort();
}

// ==================== 3. STAMINA BASELINE -> CAPACITY TIER ====================

const WALK_SCORE: Record<BriskWalkOption, number> = {
  under_5: 0,
  '5_to_15': 1,
  '15_to_30': 2,
  '30_plus': 3,
};

const STAIRS_SCORE: Record<TwoFlightsStairsOption, number> = {
  stop_to_catch_breath: 0,
  winded_settles_fast: 1,
  comfortable: 2,
  easy: 3,
};

const ACTIVITY_SCORE: Record<WeeklyActivityOption, number> = {
  none: 0,
  light_1_2: 1,
  moderate_3_4: 2,
  vigorous_5_plus: 3,
};

/**
 * Derives CapacityTier (0..4) from the 3-tap stamina baseline.
 * When skipped or missing, defaults to 0 (gentle familiarization).
 */
export function deriveCapacityTier(
  baseline?: StaminaBaselineInput | null,
  skipped = false,
): CapacityTier {
  if (skipped || !baseline) {
    return 0;
  }
  const score =
    WALK_SCORE[baseline.briskWalk] +
    STAIRS_SCORE[baseline.twoFlightsStairs] +
    ACTIVITY_SCORE[baseline.weeklyActivity];

  if (score <= 1) return 0;
  if (score <= 3) return 1;
  if (score <= 5) return 2;
  if (score <= 7) return 3;
  return 4;
}

// ==================== 4. DRAFT -> USER PROFILE (SI UNITS) ====================

function round1(value: number): number {
  return Math.round(value * 10) / 10;
}

export function normalizeBedtime(value?: string): string | undefined {
  if (!value) return undefined;
  const trimmed = value.trim();
  const match = /^([01]?\d|2[0-3]):([0-5]\d)$/.exec(trimmed);
  if (!match || !match[1] || !match[2]) {
    return undefined;
  }
  return `${match[1].padStart(2, '0')}:${match[2]}`;
}

export function resolveDraftWeightKg(draft: OnboardingDraft): number {
  const safeInput = Number.isFinite(draft.weightInput) && draft.weightInput > 0 ? draft.weightInput : 75;
  if (draft.preferredUnit === 'imperial') {
    return round1(lbToKg(safeInput));
  }
  return round1(safeInput);
}

export function resolveDraftHeightCm(draft: OnboardingDraft): number | undefined {
  if (draft.preferredUnit === 'imperial') {
    const feet = draft.heightFeetInput;
    const inches = draft.heightInchesInput ?? 0;
    if (feet !== undefined && Number.isFinite(feet) && feet > 0 && Number.isFinite(inches) && inches >= 0) {
      return round1(feetInchesToCm(feet, inches));
    }
    return undefined;
  }
  if (draft.heightCmInput !== undefined && Number.isFinite(draft.heightCmInput) && draft.heightCmInput > 0) {
    return round1(draft.heightCmInput);
  }
  return undefined;
}

function mergeConditionFlags(draft: OnboardingDraft): ConditionFlag[] {
  const flags = new Set<ConditionFlag>(draft.conditionFlags);
  if (draft.safetyAnswers.uncontrolledHypertension) {
    flags.add('htn');
  }
  if (draft.safetyAnswers.pemOrPostViralFatigue) {
    flags.add('pem');
  }
  if (draft.safetyAnswers.pregnant) {
    flags.add('pregnancy');
  }
  return Array.from(flags).sort();
}

function hasSevereJointFlag(jointFlags: readonly JointFlag[], joint: Joint): boolean {
  return jointFlags.some((flag) => flag.joint === joint && flag.severity >= 3);
}

export function buildUserProfileFromDraft(
  draft: OnboardingDraft,
  options?: { id?: string; timezone?: string },
): UserProfile {
  const capacityTier = deriveCapacityTier(draft.staminaBaseline, draft.staminaSkipped);
  const ageYears = Math.max(13, Math.min(110, Math.round(Number.isFinite(draft.ageYears) ? draft.ageYears : 35)));
  const weightKg = resolveDraftWeightKg(draft);
  const heightCm = resolveDraftHeightCm(draft);
  const conditionFlags = mergeConditionFlags(draft);

  const capabilityFlags: CapabilityFlag[] = [];
  if (draft.clinicianCleared) {
    capabilityFlags.push('clinician_cleared');
  }
  const canFloor =
    capacityTier >= 2 &&
    ageYears < 65 &&
    !conditionFlags.includes('pregnancy') &&
    !hasSevereJointFlag(draft.jointFlags, 'knee') &&
    !hasSevereJointFlag(draft.jointFlags, 'lumbar');
  if (canFloor) {
    capabilityFlags.push('floor_ok');
  }

  const preferredWindows: TimeWindow[] =
    draft.preferredWindows.length > 0 ? [...draft.preferredWindows] : ['morning'];

  const daysPerWeek = Math.max(2, Math.min(7, Math.round(draft.daysPerWeek)));
  const bedtimeLocal = normalizeBedtime(draft.bedtimeLocal);

  const baseProfile: UserProfile = {
    id: options?.id ?? 'user_local',
    goalPrimary: draft.goalPrimary,
    ageYears,
    weightKg,
    displayWeight: draft.displayWeight === true,
    preferredUnit: draft.preferredUnit,
    sessionFormat: draft.sessionFormat,
    daysPerWeek,
    preferredWindows,
    timezone: options?.timezone ?? draft.timezone,
    equipment: mapEquipmentOptionsToProfile(draft.equipmentOptions),
    capacityTier,
    jointFlags: draft.jointFlags.map((flag) => ({ joint: flag.joint, severity: flag.severity })),
    conditionFlags,
    capabilityFlags,
    intensityDisplay: conditionFlags.includes('beta_blocker') ? 'rpe' : 'talk',
  };

  if (draft.goalSecondary && draft.goalSecondary !== draft.goalPrimary) {
    baseProfile.goalSecondary = draft.goalSecondary;
  }
  if (heightCm !== undefined) {
    baseProfile.heightCm = heightCm;
  }
  if (bedtimeLocal !== undefined) {
    baseProfile.bedtimeLocal = bedtimeLocal;
  }

  return baseProfile;
}

export function evaluateOnboardingSafety(
  draft: OnboardingDraft,
  options?: { id?: string; timezone?: string; assessedAt?: string },
): { profile: UserProfile; decision: SafetyDecision } {
  const profile = buildUserProfileFromDraft(draft, options);
  const answers: SafetyTriageAnswers = {
    ...draft.safetyAnswers,
    assessedAt: options?.assessedAt ?? draft.safetyAnswers.assessedAt,
  };
  const decision = evaluateSafetyTriage(answers, profile);
  return { profile, decision };
}

export interface Step2ValidationResult {
  valid: boolean;
  ageError?: string;
  weightError?: string;
}

export function validateStep2Body(draft: OnboardingDraft): Step2ValidationResult {
  const result: Step2ValidationResult = { valid: true };
  if (!Number.isFinite(draft.ageYears) || draft.ageYears < 13 || draft.ageYears > 110) {
    result.valid = false;
    result.ageError = 'Please enter an age between 13 and 110.';
  }
  const minWeight = draft.preferredUnit === 'imperial' ? 45 : 20;
  const maxWeight = draft.preferredUnit === 'imperial' ? 770 : 350;
  if (
    !Number.isFinite(draft.weightInput) ||
    draft.weightInput < minWeight ||
    draft.weightInput > maxWeight
  ) {
    result.valid = false;
    result.weightError =
      draft.preferredUnit === 'imperial'
        ? `Please enter a weight between ${minWeight} and ${maxWeight} lb.`
        : `Please enter a weight between ${minWeight} and ${maxWeight} kg.`;
  }
  return result;
}

export function createUnknownSafetyDecision(assessedAt?: string): SafetyDecision {
  return {
    state: 'unknown',
    assessedAt: assessedAt ?? new Date().toISOString(),
    policyVersion: '1.0.0',
    maxImpactTier: 0,
    maxZone: 1,
    excludedTags: [],
    noRapidFloorTransitions: true,
    lateVigorousBufferMin: 120,
    reassessOnChange: true,
  };
}

// ==================== 5. ROUTING & SAFETY GATE ====================

export function isSafetyBlockedState(state: SafetyDecision['state']): boolean {
  return state === 'emergency' || state === 'urgent' || state === 'review';
}

/**
 * Determines the startup route. Never bypasses safety gates:
 * - emergency / urgent / review -> '/emergency'
 * - missing profile, missing safety decision, or unknown safety -> '/onboarding'
 * - eligible / restricted -> '/'
 */
export function resolveBootstrapRoute(
  profile: UserProfile | null,
  safetyDecision: SafetyDecision | null,
): BootstrapRoute {
  if (safetyDecision && isSafetyBlockedState(safetyDecision.state)) {
    return '/emergency';
  }
  if (!profile || !safetyDecision || safetyDecision.state === 'unknown') {
    return '/onboarding';
  }
  return '/';
}

// ==================== 6. PLAN EXPLANATION BADGES & LOCALIZED EMERGENCY ====================

export function buildPlanExplanationBadges(
  profile: UserProfile,
  safety: SafetyDecision,
  weekPlan: WeekPlan,
): PlanExplanationBadge[] {
  const badges: PlanExplanationBadge[] = [];

  if (weekPlan.isCalibrationWeek) {
    badges.push({
      id: 'calibration_week',
      label: 'Week-1 Calibration (65% volume)',
      detail: 'Starts gently so you build consistency without heavy first-week soreness.',
      tone: 'info',
    });
  }

  if (safety.state === 'restricted') {
    badges.push({
      id: 'restricted_caps',
      label: `Restricted cap: Z1–Z${safety.maxZone}`,
      detail: 'Effort is capped with continuous breathing (no Valsalva) until clinician clearance.',
      tone: 'safety',
    });
  }

  if (profile.conditionFlags.includes('beta_blocker')) {
    const mode = resolveIntensityDisplayMode(profile);
    badges.push({
      id: 'beta_blocker_mode',
      label: mode === 'talk' ? 'Talk-Test pacing' : 'RPE-only pacing',
      detail: 'Heart-rate targets are disabled for beta-blocker safety.',
      tone: 'safety',
    });
  }

  if (safety.maxImpactTier <= 1) {
    badges.push({
      id: 'impact_gate',
      label: 'Low-impact protection',
      detail: 'High-impact jumps stay locked until base stamina and joint readiness are built.',
      tone: 'info',
    });
  }

  if (safety.noRapidFloorTransitions) {
    badges.push({
      id: 'upright_setup',
      label: 'Upright & supported setups',
      detail: 'Avoids rapid floor-to-standing transitions for comfort and balance.',
      tone: 'info',
    });
  }

  if (profile.bedtimeLocal) {
    badges.push({
      id: 'bedtime_buffer',
      label: `Sleep buffer (${Math.round(safety.lateVigorousBufferMin / 60)}h before ${profile.bedtimeLocal})`,
      detail: 'Protects sleep by keeping late-evening sessions calm or nudging hard work earlier.',
      tone: 'info',
    });
  }

  if (requiresEquipmentWeightCheck(profile)) {
    badges.push({
      id: 'equipment_check',
      label: 'Sturdy support check',
      detail: 'Verify chair, bench, or step weight ratings before loading.',
      tone: 'safety',
    });
  }

  for (let i = 0; i < weekPlan.uncoveredMovementGaps.length; i += 1) {
    const gap = weekPlan.uncoveredMovementGaps[i];
    if (!gap) continue;
    badges.push({
      id: `gap_${i}`,
      label: 'Loaded pulling gap disclosed',
      detail: gap.replace(/^loaded_pull:\s*/i, ''),
      tone: 'warning',
    });
  }

  return badges;
}

export function getLocalizedEmergencyGuidance(timezone?: string): EmergencyGuidanceInfo {
  const tz = (timezone ?? detectLocalTimezone()).toLowerCase();

  if (tz.startsWith('america/')) {
    return {
      regionLabel: 'North America',
      emergencyNumber: '911',
      callActionLabel: 'Call 911',
      fallbackGuidance: 'If outside North America, call your local emergency number immediately.',
    };
  }
  if (tz === 'europe/london') {
    return {
      regionLabel: 'United Kingdom',
      emergencyNumber: '999',
      callActionLabel: 'Call 999 (or 112)',
      fallbackGuidance: 'For non-emergency urgent clinical advice in the UK, contact NHS 111.',
    };
  }
  if (tz.startsWith('europe/')) {
    return {
      regionLabel: 'Europe',
      emergencyNumber: '112',
      callActionLabel: 'Call 112',
      fallbackGuidance: '112 works across European Union and EEA emergency services.',
    };
  }
  if (tz.startsWith('australia/')) {
    return {
      regionLabel: 'Australia',
      emergencyNumber: '000',
      callActionLabel: 'Call 000',
      fallbackGuidance: 'From mobile networks with weak signal, 112 also reaches emergency services.',
    };
  }
  if (tz.startsWith('pacific/auckland')) {
    return {
      regionLabel: 'New Zealand',
      emergencyNumber: '111',
      callActionLabel: 'Call 111',
      fallbackGuidance: 'Contact local emergency services immediately if symptoms persist.',
    };
  }

  return {
    regionLabel: 'Local Emergency Services',
    emergencyNumber: '112 / 911',
    callActionLabel: 'Call Local Emergency Services',
    fallbackGuidance: 'Dial your local emergency number (e.g., 112, 911, or 999) right away.',
  };
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

/** Returns Monday YYYY-MM-DD of the local calendar week containing `now`. */
export function getCurrentWeekStartDate(now: Date = new Date()): string {
  const year = now.getFullYear();
  const month = now.getMonth();
  const day = now.getDate();
  const dow = (now.getDay() + 6) % 7; // Mon=0 .. Sun=6
  const monday = new Date(year, month, day - dow);
  return `${monday.getFullYear()}-${pad2(monday.getMonth() + 1)}-${pad2(monday.getDate())}`;
}
