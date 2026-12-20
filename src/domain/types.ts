// Frozen domain contracts for the Workout engine (all internal units are SI: seconds, kg, cm).

// ==================== 1. LITERAL UNIONS & CONSTANTS ====================

export const SAFETY_STATES = [
  'unknown',
  'emergency',
  'urgent',
  'review',
  'restricted',
  'eligible',
] as const;
export type SafetyState = (typeof SAFETY_STATES)[number];

export const CAPACITY_TIERS = [0, 1, 2, 3, 4] as const;
export type CapacityTier = (typeof CAPACITY_TIERS)[number];

export const ZONES = [1, 2, 3, 4, 5] as const;
export type Zone = (typeof ZONES)[number];

export const IMPACT_TIERS = [0, 1, 2, 3] as const;
export type ImpactTier = (typeof IMPACT_TIERS)[number];

export const GOAL_TYPES = [
  'stamina',
  'get_in_shape',
  'lose_weight',
  'strength',
  'hypertrophy',
  'mobility',
  'fit_healthy',
] as const;
export type GoalType = (typeof GOAL_TYPES)[number];

export const PREFERRED_UNITS = ['metric', 'imperial'] as const;
export type PreferredUnit = (typeof PREFERRED_UNITS)[number];

export const SESSION_FORMATS = [
  'snacks_5m',
  'short_10m',
  'standard_30m',
  'extended_60m',
] as const;
export type SessionFormat = (typeof SESSION_FORMATS)[number];

export const TIME_WINDOWS = [
  'morning',
  'midday',
  'afternoon',
  'evening',
  'distributed',
] as const;
export type TimeWindow = (typeof TIME_WINDOWS)[number];

export const JOINTS = ['knee', 'ankle', 'hip', 'lumbar', 'shoulder', 'wrist'] as const;
export type Joint = (typeof JOINTS)[number];

export const CONDITION_FLAGS = [
  'htn',
  't2d',
  'beta_blocker',
  'knee_oa',
  'lbp',
  'osteoporosis',
  'asthma',
  'pem',
  'pregnancy',
] as const;
export type ConditionFlag = (typeof CONDITION_FLAGS)[number];

export const CAPABILITY_FLAGS = [
  'impact_cleared',
  'overhead_cleared',
  'floor_ok',
  'clinician_cleared',
] as const;
export type CapabilityFlag = (typeof CAPABILITY_FLAGS)[number];

export const INTENSITY_DISPLAY_MODES = ['talk', 'rpe', 'hr'] as const;
export type IntensityDisplayMode = (typeof INTENSITY_DISPLAY_MODES)[number];

export const MOVEMENT_PATTERNS = [
  'squat',
  'hinge',
  'lunge',
  'push_h',
  'pull_h',
  'push_v',
  'pull_v',
  'core_anti_ext',
  'core_anti_rot',
  'core_anti_lat',
  'carry_loco',
  'cardio_cyclic',
  'mobility',
] as const;
export type MovementPattern = (typeof MOVEMENT_PATTERNS)[number];

export const MUSCLE_DISPLAY_GROUPS = [
  'quadriceps',
  'hamstrings',
  'glutes',
  'hip_flexors_adductors',
  'calves_shins',
  'chest',
  'front_shoulders',
  'side_shoulders',
  'triceps',
  'lats',
  'upper_back_traps',
  'rear_shoulders',
  'rotator_cuff',
  'biceps',
  'forearms_grip',
  'abs_obliques',
  'lower_back',
  'diaphragm_breathing',
] as const;
export type MuscleDisplayGroup = (typeof MUSCLE_DISPLAY_GROUPS)[number];

export const MUSCLE_ROLES = ['primary', 'secondary', 'stabilizer', 'target_tissue'] as const;
export type MuscleRole = (typeof MUSCLE_ROLES)[number];

export const EQUIPMENT_TIERS = ['BW', 'MIN', 'GYM'] as const;
export type EquipmentTier = (typeof EQUIPMENT_TIERS)[number];

export const POSTURES = [
  'standing',
  'seated',
  'supine',
  'prone',
  'quadruped',
  'kneeling',
  'side_lying',
] as const;
export type Posture = (typeof POSTURES)[number];

export const LATERALITIES = ['bilateral', 'unilateral', 'alternating'] as const;
export type Laterality = (typeof LATERALITIES)[number];

export const CURVE_SHAPES = [
  'flat',
  'ramp_up',
  'taper_down',
  'wave_intervals',
  'pyramid',
  'custom',
] as const;
export type CurveShape = (typeof CURVE_SHAPES)[number];

export const TALK_CUES = [
  'sing',
  'full_sentences',
  'short_phrases',
  'few_words',
  'none',
] as const;
export type TalkCue = (typeof TALK_CUES)[number];

export const SESSION_PHASES = ['warmup', 'main', 'finisher', 'cooldown', 'mobility'] as const;
export type SessionPhase = (typeof SESSION_PHASES)[number];

export const OCCURRENCE_STATES = [
  'planned',
  'completed',
  'partial',
  'skipped',
  'rescheduled',
] as const;
export type OccurrenceState = (typeof OCCURRENCE_STATES)[number];

export const EFFORT_FEEDBACKS = ['too_easy', 'just_right', 'too_hard'] as const;
export type EffortFeedback = (typeof EFFORT_FEEDBACKS)[number];

export const NEXT_DAY_FUNCTIONS = ['normal', 'mild_doms', 'impaired'] as const;
export type NextDayFunction = (typeof NEXT_DAY_FUNCTIONS)[number];

// ==================== 2. USER PROFILE & SAFETY ====================

export interface JointFlag {
  joint: Joint;
  severity: 1 | 2 | 3;
}

export interface UserProfile {
  id: string;
  goalPrimary: GoalType;
  goalSecondary?: GoalType;
  ageYears: number;
  weightKg: number;
  heightCm?: number;
  displayWeight: boolean;
  preferredUnit: PreferredUnit;
  sessionFormat: SessionFormat;
  daysPerWeek: number;
  preferredWindows: TimeWindow[];
  bedtimeLocal?: string;
  timezone: string;
  equipment: string[];
  capacityTier: CapacityTier;
  jointFlags: JointFlag[];
  conditionFlags: ConditionFlag[];
  capabilityFlags: CapabilityFlag[];
  intensityDisplay: IntensityDisplayMode;
  hrMaxMeasured?: number;
  restingHr?: number;
}

export interface SafetyDecision {
  state: SafetyState;
  assessedAt: string;
  policyVersion: string;
  maxImpactTier: ImpactTier;
  maxZone: Zone;
  excludedTags: string[];
  noRapidFloorTransitions: boolean;
  lateVigorousBufferMin: number;
  reassessOnChange: boolean;
}

export interface SafetyRule {
  id: string;
  version: number;
  title: string;
  category: 'triage' | 'biomechanical' | 'cardiovascular' | 'circadian' | 'pain';
  triggerCondition: string;
  resultingState?: SafetyState;
  maxImpactTier?: ImpactTier;
  maxZone?: Zone;
  excludedTags?: string[];
  noRapidFloorTransitions?: boolean;
  lateVigorousBufferMin?: number;
  userGuidance: string;
  clinicalReference?: string;
}

// ==================== 3. MOVEMENT VARIANT & PROGRESSION GRAPH ====================

export interface MuscleRoleAssignment {
  muscleId: string;
  displayGroup: MuscleDisplayGroup;
  role: MuscleRole;
}

export interface MovementInstructions {
  setup: string[];
  steps: string[];
  breathing: string;
  defaultTempo?: string;
  commonMistakes: Array<{ mistake: string; fix: string }>;
  stopIf: string[];
}

export interface MovementVariant {
  id: string;
  version: number;
  name: string;
  pattern: MovementPattern;
  equipmentTier: EquipmentTier;
  requiredEquipment: string[];
  impactTier: ImpactTier;
  difficultyScore: number;
  posture: Posture;
  requiresFloorTransition: boolean;
  laterality: Laterality;
  jointStress: Partial<Record<Joint, 0 | 1 | 2 | 3>>;
  contraindicationTags: string[];
  muscleRoles: MuscleRoleAssignment[];
  instructions: MovementInstructions;
  officeSafe: boolean;
  quiet: boolean;
  assetSetId: string;
  clinicalReviewApprovedAt?: string;
}

export interface ExerciseEdgeGate {
  minSets: number;
  minReps?: number;
  minSeconds?: number;
  maxRpe: number;
  consecutiveSessions: number;
  requiresPainFree: boolean;
  requiredCapabilities?: CapabilityFlag[];
}

export interface ExerciseEdge {
  fromVariantId: string;
  toVariantId: string;
  relation: 'progression' | 'regression' | 'lateral_swap';
  gate?: ExerciseEdgeGate;
}

// ==================== 4. COMPOSABLE SESSION, BLOCKS & CURVES ====================

export interface IntensityTarget {
  zone: Zone;
  rpeRange: [number, number];
  talkCue: TalkCue;
  rirTarget?: number;
}

export interface IntensityCurve {
  shape: CurveShape;
  startZone?: Zone;
  peakZone?: Zone;
  endZone?: Zone;
  keyframes?: Array<{ t: number; zone: Zone }>;
}

export type BlockStructure =
  | { type: 'continuous'; durationSec: number }
  | {
      type: 'intervals';
      workSec: number;
      restSec: number;
      rounds: number;
      includeLastRest: boolean;
      restZone: Zone;
      extendableRest?: boolean;
    }
  | { type: 'emom'; intervalSec: number; rounds: number; minRestSec: number }
  | { type: 'amrap'; capSec: number; rpeCeiling: number }
  | {
      type: 'circuit';
      rounds: number;
      workSec: number;
      restSec: number;
      restBetweenRoundsSec: number;
    }
  | { type: 'straight_sets' | 'superset'; sets: number; restSec: number };

export interface SessionStation {
  variantId: string;
  dose: { reps?: number; repRange?: [number, number]; seconds?: number };
  tempo?: string;
  perSide?: boolean;
}

export interface SessionBlock {
  id: string;
  phase: SessionPhase;
  structure: BlockStructure;
  curve: IntensityCurve;
  intensityTarget: IntensityTarget;
  optional: boolean;
  stations: SessionStation[];
}

export interface CompiledSegment {
  id: string;
  blockId: string;
  phase: SessionPhase;
  kind: 'work' | 'rest' | 'transition' | 'breathing_reset';
  variantId?: string;
  label: string;
  durationSec: number;
  targetReps?: number;
  targetRepRange?: [number, number];
  tempo?: string;
  perSide?: boolean;
  roundIndex: number;
  totalRounds: number;
  intensityTarget: IntensityTarget;
  countsAsActiveAerobic: boolean;
  extendableRest?: boolean;
}

// ==================== 5. TEMPLATES, CALENDAR & TELEMETRY ====================

export interface ProgramTemplate {
  id: string;
  version: string;
  name: string;
  targetGoals: GoalType[];
  minCapacityTier: CapacityTier;
  maxCapacityTier: CapacityTier;
  sessionFormat: SessionFormat;
  daysPerWeek: number;
  defaultCurve: CurveShape;
  weekOneVolumeScale: number;
  blocksByDay: Record<number, SessionBlock[]>;
}

export interface ScheduledOccurrence {
  id: string;
  userId: string;
  templateVersion: string;
  localDate: string;
  localTime?: string;
  timezone: string;
  slotGroupId?: string;
  durationCapSec: number;
  curvePreset: CurveShape;
  blocks: SessionBlock[];
  compiledSegments?: CompiledSegment[];
  state: OccurrenceState;
}

export interface WeekPlan {
  id: string;
  userId: string;
  weekStartDate: string;
  timezone: string;
  templateId: string;
  templateVersion: string;
  safetyPolicyVersion: string;
  isCalibrationWeek: boolean;
  targetActiveAerobicMin: number;
  occurrences: ScheduledOccurrence[];
  uncoveredMovementGaps: string[];
  generatedAt: string;
}

export interface VariantPerformanceLog {
  variantId: string;
  setsCompleted: number;
  repsPerSet?: number[];
  secondsPerSet?: number[];
  peakRpe: number;
  painFree: boolean;
}

export interface SessionResult {
  occurrenceId: string;
  completedAt: string;
  elapsedSec: number;
  activeModerateSec: number;
  activeVigorousSec: number;
  completionPct: number;
  feedbackEffort: EffortFeedback;
  variantLogs?: VariantPerformanceLog[];
  painFlags?: Array<{ joint: Joint; score: number }>;
  symptomRouteTriggered?: SafetyState;
  nextDayFunction?: NextDayFunction;
}

export interface Adaptation {
  id: string;
  userId: string;
  appliedAt: string;
  trigger: 'two_easy' | 'two_hard' | 'pain_flag' | 'missed_week' | 'deload' | 'manual_swap';
  dimension: 'duration' | 'frequency' | 'volume' | 'intensity' | 'variant' | 'deload';
  summary: string;
  affectedOccurrenceIds: string[];
}
