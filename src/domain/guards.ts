import {
  CAPABILITY_FLAGS,
  CAPACITY_TIERS,
  CONDITION_FLAGS,
  CURVE_SHAPES,
  EFFORT_FEEDBACKS,
  GOAL_TYPES,
  IMPACT_TIERS,
  INTENSITY_DISPLAY_MODES,
  JOINTS,
  MOVEMENT_PATTERNS,
  MUSCLE_DISPLAY_GROUPS,
  NEXT_DAY_FUNCTIONS,
  OCCURRENCE_STATES,
  PREFERRED_UNITS,
  SAFETY_STATES,
  SESSION_FORMATS,
  SESSION_PHASES,
  TALK_CUES,
  TIME_WINDOWS,
  ZONES,
  type BlockStructure,
  type CapabilityFlag,
  type CapacityTier,
  type CompiledSegment,
  type ConditionFlag,
  type CurveShape,
  type EffortFeedback,
  type GoalType,
  type ImpactTier,
  type IntensityCurve,
  type IntensityDisplayMode,
  type IntensityTarget,
  type Joint,
  type JointFlag,
  type MovementPattern,
  type MuscleDisplayGroup,
  type NextDayFunction,
  type OccurrenceState,
  type PreferredUnit,
  type SafetyDecision,
  type SafetyState,
  type ScheduledOccurrence,
  type SessionBlock,
  type SessionFormat,
  type SessionPhase,
  type SessionResult,
  type SessionStation,
  type TalkCue,
  type TimeWindow,
  type UserProfile,
  type VariantPerformanceLog,
  type WeekPlan,
  type Zone,
} from './types';

function isMember<T extends string | number>(list: readonly T[], value: unknown): value is T {
  return list.includes(value as T);
}

export function isSafetyState(value: unknown): value is SafetyState {
  return isMember(SAFETY_STATES, value);
}

export function isCapacityTier(value: unknown): value is CapacityTier {
  return isMember(CAPACITY_TIERS, value);
}

export function isZone(value: unknown): value is Zone {
  return isMember(ZONES, value);
}

export function isImpactTier(value: unknown): value is ImpactTier {
  return isMember(IMPACT_TIERS, value);
}

export function isGoalType(value: unknown): value is GoalType {
  return isMember(GOAL_TYPES, value);
}

export function isPreferredUnit(value: unknown): value is PreferredUnit {
  return isMember(PREFERRED_UNITS, value);
}

export function isSessionFormat(value: unknown): value is SessionFormat {
  return isMember(SESSION_FORMATS, value);
}

export function isTimeWindow(value: unknown): value is TimeWindow {
  return isMember(TIME_WINDOWS, value);
}

export function isJoint(value: unknown): value is Joint {
  return isMember(JOINTS, value);
}

export function isConditionFlag(value: unknown): value is ConditionFlag {
  return isMember(CONDITION_FLAGS, value);
}

export function isCapabilityFlag(value: unknown): value is CapabilityFlag {
  return isMember(CAPABILITY_FLAGS, value);
}

export function isIntensityDisplayMode(value: unknown): value is IntensityDisplayMode {
  return isMember(INTENSITY_DISPLAY_MODES, value);
}

export function isMovementPattern(value: unknown): value is MovementPattern {
  return isMember(MOVEMENT_PATTERNS, value);
}

export function isMuscleDisplayGroup(value: unknown): value is MuscleDisplayGroup {
  return isMember(MUSCLE_DISPLAY_GROUPS, value);
}

export function isCurveShape(value: unknown): value is CurveShape {
  return isMember(CURVE_SHAPES, value);
}

export function isTalkCue(value: unknown): value is TalkCue {
  return isMember(TALK_CUES, value);
}

export function isSessionPhase(value: unknown): value is SessionPhase {
  return isMember(SESSION_PHASES, value);
}

export function isOccurrenceState(value: unknown): value is OccurrenceState {
  return isMember(OCCURRENCE_STATES, value);
}

export function isEffortFeedback(value: unknown): value is EffortFeedback {
  return isMember(EFFORT_FEEDBACKS, value);
}

export function isNextDayFunction(value: unknown): value is NextDayFunction {
  return isMember(NEXT_DAY_FUNCTIONS, value);
}

export function isValidLocalDate(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const [yearStr, monthStr, dayStr] = value.split('-');
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

export function isValidLocalTime(value: string): boolean {
  if (!/^\d{2}:\d{2}$/.test(value)) {
    return false;
  }
  const [hourStr, minStr] = value.split(':');
  const hour = Number(hourStr);
  const minute = Number(minStr);
  return hour >= 0 && hour <= 23 && minute >= 0 && minute <= 59;
}

// ==================== RUNTIME PERSISTENCE PARSERS ====================

const SEGMENT_KINDS = ['work', 'rest', 'transition', 'breathing_reset'] as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isString(value: unknown): value is string {
  return typeof value === 'string';
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.length > 0;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isPositiveNumber(value: unknown): value is number {
  return isFiniteNumber(value) && value > 0;
}

function isNonNegativeNumber(value: unknown): value is number {
  return isFiniteNumber(value) && value >= 0;
}

function isBoolean(value: unknown): value is boolean {
  return typeof value === 'boolean';
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every(isString);
}

function isNumberTuple2(value: unknown): value is [number, number] {
  return Array.isArray(value) && value.length === 2 && isFiniteNumber(value[0]) && isFiniteNumber(value[1]);
}

function parseJointFlag(value: unknown): JointFlag | null {
  if (!isRecord(value)) return null;
  if (!isJoint(value.joint)) return null;
  if (value.severity !== 1 && value.severity !== 2 && value.severity !== 3) return null;
  return { joint: value.joint, severity: value.severity };
}

function parseIntensityTarget(value: unknown): IntensityTarget | null {
  if (!isRecord(value)) return null;
  if (!isZone(value.zone)) return null;
  if (!isNumberTuple2(value.rpeRange)) return null;
  if (value.rpeRange[0] < 0 || value.rpeRange[1] < 0) return null;
  if (!isTalkCue(value.talkCue)) return null;
  if (value.rirTarget !== undefined && !isNonNegativeNumber(value.rirTarget)) return null;

  const out: IntensityTarget = {
    zone: value.zone,
    rpeRange: [value.rpeRange[0], value.rpeRange[1]],
    talkCue: value.talkCue,
  };
  if (value.rirTarget !== undefined) out.rirTarget = value.rirTarget;
  return out;
}

function parseIntensityCurve(value: unknown): IntensityCurve | null {
  if (!isRecord(value)) return null;
  if (!isCurveShape(value.shape)) return null;
  if (value.startZone !== undefined && !isZone(value.startZone)) return null;
  if (value.peakZone !== undefined && !isZone(value.peakZone)) return null;
  if (value.endZone !== undefined && !isZone(value.endZone)) return null;

  let keyframes: Array<{ t: number; zone: Zone }> | undefined;
  if (value.keyframes !== undefined) {
    if (!Array.isArray(value.keyframes)) return null;
    keyframes = [];
    for (const item of value.keyframes) {
      if (!isRecord(item) || !isFiniteNumber(item.t) || !isZone(item.zone)) return null;
      keyframes.push({ t: item.t, zone: item.zone });
    }
  }

  const out: IntensityCurve = { shape: value.shape };
  if (value.startZone !== undefined) out.startZone = value.startZone;
  if (value.peakZone !== undefined) out.peakZone = value.peakZone;
  if (value.endZone !== undefined) out.endZone = value.endZone;
  if (keyframes !== undefined) out.keyframes = keyframes;
  return out;
}

function parseBlockStructure(value: unknown): BlockStructure | null {
  if (!isRecord(value) || !isString(value.type)) return null;

  switch (value.type) {
    case 'continuous':
      if (!isNonNegativeNumber(value.durationSec)) return null;
      return { type: 'continuous', durationSec: value.durationSec };

    case 'intervals': {
      if (
        !isNonNegativeNumber(value.workSec) ||
        !isNonNegativeNumber(value.restSec) ||
        !isPositiveNumber(value.rounds) ||
        !isBoolean(value.includeLastRest) ||
        !isZone(value.restZone)
      ) {
        return null;
      }
      if (value.extendableRest !== undefined && !isBoolean(value.extendableRest)) return null;
      const out: Extract<BlockStructure, { type: 'intervals' }> = {
        type: 'intervals',
        workSec: value.workSec,
        restSec: value.restSec,
        rounds: value.rounds,
        includeLastRest: value.includeLastRest,
        restZone: value.restZone,
      };
      if (value.extendableRest !== undefined) out.extendableRest = value.extendableRest;
      return out;
    }

    case 'emom':
      if (
        !isPositiveNumber(value.intervalSec) ||
        !isPositiveNumber(value.rounds) ||
        !isNonNegativeNumber(value.minRestSec)
      ) {
        return null;
      }
      return {
        type: 'emom',
        intervalSec: value.intervalSec,
        rounds: value.rounds,
        minRestSec: value.minRestSec,
      };

    case 'amrap':
      if (!isPositiveNumber(value.capSec) || !isNonNegativeNumber(value.rpeCeiling)) return null;
      return { type: 'amrap', capSec: value.capSec, rpeCeiling: value.rpeCeiling };

    case 'circuit':
      if (
        !isPositiveNumber(value.rounds) ||
        !isNonNegativeNumber(value.workSec) ||
        !isNonNegativeNumber(value.restSec) ||
        !isNonNegativeNumber(value.restBetweenRoundsSec)
      ) {
        return null;
      }
      return {
        type: 'circuit',
        rounds: value.rounds,
        workSec: value.workSec,
        restSec: value.restSec,
        restBetweenRoundsSec: value.restBetweenRoundsSec,
      };

    case 'straight_sets':
    case 'superset':
      if (!isPositiveNumber(value.sets) || !isNonNegativeNumber(value.restSec)) return null;
      return { type: value.type, sets: value.sets, restSec: value.restSec };

    default:
      return null;
  }
}

function parseSessionStation(value: unknown): SessionStation | null {
  if (!isRecord(value)) return null;
  if (!isNonEmptyString(value.variantId)) return null;
  if (!isRecord(value.dose)) return null;

  const dose: SessionStation['dose'] = {};
  if (value.dose.reps !== undefined) {
    if (!isPositiveNumber(value.dose.reps)) return null;
    dose.reps = value.dose.reps;
  }
  if (value.dose.repRange !== undefined) {
    if (!isNumberTuple2(value.dose.repRange) || value.dose.repRange[0] <= 0 || value.dose.repRange[1] <= 0) {
      return null;
    }
    dose.repRange = [value.dose.repRange[0], value.dose.repRange[1]];
  }
  if (value.dose.seconds !== undefined) {
    if (!isNonNegativeNumber(value.dose.seconds)) return null;
    dose.seconds = value.dose.seconds;
  }

  if (value.tempo !== undefined && !isString(value.tempo)) return null;
  if (value.perSide !== undefined && !isBoolean(value.perSide)) return null;

  const out: SessionStation = { variantId: value.variantId, dose };
  if (value.tempo !== undefined) out.tempo = value.tempo;
  if (value.perSide !== undefined) out.perSide = value.perSide;
  return out;
}

function parseSessionBlock(value: unknown): SessionBlock | null {
  if (!isRecord(value)) return null;
  if (!isNonEmptyString(value.id)) return null;
  if (!isSessionPhase(value.phase)) return null;
  const structure = parseBlockStructure(value.structure);
  if (!structure) return null;
  const curve = parseIntensityCurve(value.curve);
  if (!curve) return null;
  const intensityTarget = parseIntensityTarget(value.intensityTarget);
  if (!intensityTarget) return null;
  if (!isBoolean(value.optional)) return null;
  if (!Array.isArray(value.stations)) return null;

  const stations: SessionStation[] = [];
  for (const rawStation of value.stations) {
    const parsed = parseSessionStation(rawStation);
    if (!parsed) return null;
    stations.push(parsed);
  }

  return {
    id: value.id,
    phase: value.phase,
    structure,
    curve,
    intensityTarget,
    optional: value.optional,
    stations,
  };
}

function parseCompiledSegment(value: unknown): CompiledSegment | null {
  if (!isRecord(value)) return null;
  if (!isNonEmptyString(value.id) || !isNonEmptyString(value.blockId)) return null;
  if (!isSessionPhase(value.phase)) return null;
  if (!isMember(SEGMENT_KINDS, value.kind)) return null;
  if (value.variantId !== undefined && !isNonEmptyString(value.variantId)) return null;
  if (!isString(value.label)) return null;
  if (!isNonNegativeNumber(value.durationSec)) return null;
  if (value.targetReps !== undefined && !isPositiveNumber(value.targetReps)) return null;
  if (value.targetRepRange !== undefined && !isNumberTuple2(value.targetRepRange)) return null;
  if (value.tempo !== undefined && !isString(value.tempo)) return null;
  if (value.perSide !== undefined && !isBoolean(value.perSide)) return null;
  if (!isNonNegativeNumber(value.roundIndex) || !isNonNegativeNumber(value.totalRounds)) return null;
  const intensityTarget = parseIntensityTarget(value.intensityTarget);
  if (!intensityTarget) return null;
  if (!isBoolean(value.countsAsActiveAerobic)) return null;
  if (value.extendableRest !== undefined && !isBoolean(value.extendableRest)) return null;

  const out: CompiledSegment = {
    id: value.id,
    blockId: value.blockId,
    phase: value.phase,
    kind: value.kind,
    label: value.label,
    durationSec: value.durationSec,
    roundIndex: value.roundIndex,
    totalRounds: value.totalRounds,
    intensityTarget,
    countsAsActiveAerobic: value.countsAsActiveAerobic,
  };
  if (value.variantId !== undefined) out.variantId = value.variantId;
  if (value.targetReps !== undefined) out.targetReps = value.targetReps;
  if (value.targetRepRange !== undefined) out.targetRepRange = [value.targetRepRange[0], value.targetRepRange[1]];
  if (value.tempo !== undefined) out.tempo = value.tempo;
  if (value.perSide !== undefined) out.perSide = value.perSide;
  if (value.extendableRest !== undefined) out.extendableRest = value.extendableRest;
  return out;
}

function parseVariantPerformanceLog(value: unknown): VariantPerformanceLog | null {
  if (!isRecord(value)) return null;
  if (!isNonEmptyString(value.variantId)) return null;
  if (!isNonNegativeNumber(value.setsCompleted)) return null;
  if (!isNonNegativeNumber(value.peakRpe)) return null;
  if (!isBoolean(value.painFree)) return null;

  if (
    value.repsPerSet !== undefined &&
    (!Array.isArray(value.repsPerSet) || !value.repsPerSet.every(isNonNegativeNumber))
  ) {
    return null;
  }
  if (
    value.secondsPerSet !== undefined &&
    (!Array.isArray(value.secondsPerSet) || !value.secondsPerSet.every(isNonNegativeNumber))
  ) {
    return null;
  }

  const out: VariantPerformanceLog = {
    variantId: value.variantId,
    setsCompleted: value.setsCompleted,
    peakRpe: value.peakRpe,
    painFree: value.painFree,
  };
  if (value.repsPerSet !== undefined) out.repsPerSet = [...value.repsPerSet];
  if (value.secondsPerSet !== undefined) out.secondsPerSet = [...value.secondsPerSet];
  return out;
}

export function parseUserProfile(value: unknown): UserProfile | null {
  if (!isRecord(value)) return null;
  if (!isNonEmptyString(value.id)) return null;
  if (!isGoalType(value.goalPrimary)) return null;
  if (value.goalSecondary !== undefined && !isGoalType(value.goalSecondary)) return null;
  if (!isPositiveNumber(value.ageYears)) return null;
  if (!isPositiveNumber(value.weightKg)) return null;
  if (value.heightCm !== undefined && !isPositiveNumber(value.heightCm)) return null;
  if (!isBoolean(value.displayWeight)) return null;
  if (!isPreferredUnit(value.preferredUnit)) return null;
  if (!isSessionFormat(value.sessionFormat)) return null;
  if (!isFiniteNumber(value.daysPerWeek) || !Number.isInteger(value.daysPerWeek) || value.daysPerWeek < 1 || value.daysPerWeek > 7) {
    return null;
  }
  if (!Array.isArray(value.preferredWindows) || !value.preferredWindows.every(isTimeWindow)) return null;
  if (value.bedtimeLocal !== undefined && (!isString(value.bedtimeLocal) || !isValidLocalTime(value.bedtimeLocal))) {
    return null;
  }
  if (!isNonEmptyString(value.timezone)) return null;
  if (!isStringArray(value.equipment)) return null;
  if (!isCapacityTier(value.capacityTier)) return null;
  if (!Array.isArray(value.jointFlags)) return null;

  const jointFlags: JointFlag[] = [];
  for (const rawFlag of value.jointFlags) {
    const parsed = parseJointFlag(rawFlag);
    if (!parsed) return null;
    jointFlags.push(parsed);
  }

  if (!Array.isArray(value.conditionFlags) || !value.conditionFlags.every(isConditionFlag)) return null;
  if (!Array.isArray(value.capabilityFlags) || !value.capabilityFlags.every(isCapabilityFlag)) return null;
  if (!isIntensityDisplayMode(value.intensityDisplay)) return null;
  if (value.hrMaxMeasured !== undefined && !isPositiveNumber(value.hrMaxMeasured)) return null;
  if (value.restingHr !== undefined && !isPositiveNumber(value.restingHr)) return null;

  const out: UserProfile = {
    id: value.id,
    goalPrimary: value.goalPrimary,
    ageYears: value.ageYears,
    weightKg: value.weightKg,
    displayWeight: value.displayWeight,
    preferredUnit: value.preferredUnit,
    sessionFormat: value.sessionFormat,
    daysPerWeek: value.daysPerWeek,
    preferredWindows: [...value.preferredWindows],
    timezone: value.timezone,
    equipment: [...value.equipment],
    capacityTier: value.capacityTier,
    jointFlags,
    conditionFlags: [...value.conditionFlags],
    capabilityFlags: [...value.capabilityFlags],
    intensityDisplay: value.intensityDisplay,
  };
  if (value.goalSecondary !== undefined) out.goalSecondary = value.goalSecondary;
  if (value.heightCm !== undefined) out.heightCm = value.heightCm;
  if (value.bedtimeLocal !== undefined) out.bedtimeLocal = value.bedtimeLocal;
  if (value.hrMaxMeasured !== undefined) out.hrMaxMeasured = value.hrMaxMeasured;
  if (value.restingHr !== undefined) out.restingHr = value.restingHr;
  return out;
}

export function parseSafetyDecision(value: unknown): SafetyDecision | null {
  if (!isRecord(value)) return null;
  if (!isSafetyState(value.state)) return null;
  if (!isNonEmptyString(value.assessedAt)) return null;
  if (!isNonEmptyString(value.policyVersion)) return null;
  if (!isImpactTier(value.maxImpactTier)) return null;
  if (!isZone(value.maxZone)) return null;
  if (!isStringArray(value.excludedTags)) return null;
  if (!isBoolean(value.noRapidFloorTransitions)) return null;
  if (!isNonNegativeNumber(value.lateVigorousBufferMin)) return null;
  if (!isBoolean(value.reassessOnChange)) return null;

  return {
    state: value.state,
    assessedAt: value.assessedAt,
    policyVersion: value.policyVersion,
    maxImpactTier: value.maxImpactTier,
    maxZone: value.maxZone,
    excludedTags: [...value.excludedTags],
    noRapidFloorTransitions: value.noRapidFloorTransitions,
    lateVigorousBufferMin: value.lateVigorousBufferMin,
    reassessOnChange: value.reassessOnChange,
  };
}

export function parseScheduledOccurrence(value: unknown): ScheduledOccurrence | null {
  if (!isRecord(value)) return null;
  if (!isNonEmptyString(value.id)) return null;
  if (!isNonEmptyString(value.userId)) return null;
  if (!isString(value.templateVersion)) return null;
  if (!isString(value.localDate) || !isValidLocalDate(value.localDate)) return null;
  if (value.localTime !== undefined && (!isString(value.localTime) || !isValidLocalTime(value.localTime))) {
    return null;
  }
  if (!isNonEmptyString(value.timezone)) return null;
  if (value.slotGroupId !== undefined && !isString(value.slotGroupId)) return null;
  if (!isNonNegativeNumber(value.durationCapSec)) return null;
  if (!isCurveShape(value.curvePreset)) return null;
  if (!Array.isArray(value.blocks)) return null;

  const blocks: SessionBlock[] = [];
  for (const rawBlock of value.blocks) {
    const parsed = parseSessionBlock(rawBlock);
    if (!parsed) return null;
    blocks.push(parsed);
  }

  let compiledSegments: CompiledSegment[] | undefined;
  if (value.compiledSegments !== undefined) {
    if (!Array.isArray(value.compiledSegments)) return null;
    compiledSegments = [];
    for (const rawSegment of value.compiledSegments) {
      const parsed = parseCompiledSegment(rawSegment);
      if (!parsed) return null;
      compiledSegments.push(parsed);
    }
  }

  if (!isOccurrenceState(value.state)) return null;

  const out: ScheduledOccurrence = {
    id: value.id,
    userId: value.userId,
    templateVersion: value.templateVersion,
    localDate: value.localDate,
    timezone: value.timezone,
    durationCapSec: value.durationCapSec,
    curvePreset: value.curvePreset,
    blocks,
    state: value.state,
  };
  if (value.localTime !== undefined) out.localTime = value.localTime;
  if (value.slotGroupId !== undefined) out.slotGroupId = value.slotGroupId;
  if (compiledSegments !== undefined) out.compiledSegments = compiledSegments;
  return out;
}

export function parseWeekPlan(value: unknown): WeekPlan | null {
  if (!isRecord(value)) return null;
  if (!isNonEmptyString(value.id)) return null;
  if (!isNonEmptyString(value.userId)) return null;
  if (!isString(value.weekStartDate) || !isValidLocalDate(value.weekStartDate)) return null;
  if (!isNonEmptyString(value.timezone)) return null;
  if (!isNonEmptyString(value.templateId)) return null;
  if (!isString(value.templateVersion)) return null;
  if (!isString(value.safetyPolicyVersion)) return null;
  if (!isBoolean(value.isCalibrationWeek)) return null;
  if (!isNonNegativeNumber(value.targetActiveAerobicMin)) return null;
  if (!Array.isArray(value.occurrences)) return null;

  const occurrences: ScheduledOccurrence[] = [];
  for (const rawOccurrence of value.occurrences) {
    const parsed = parseScheduledOccurrence(rawOccurrence);
    if (!parsed) return null;
    occurrences.push(parsed);
  }

  if (!isStringArray(value.uncoveredMovementGaps)) return null;
  if (!isNonEmptyString(value.generatedAt)) return null;

  return {
    id: value.id,
    userId: value.userId,
    weekStartDate: value.weekStartDate,
    timezone: value.timezone,
    templateId: value.templateId,
    templateVersion: value.templateVersion,
    safetyPolicyVersion: value.safetyPolicyVersion,
    isCalibrationWeek: value.isCalibrationWeek,
    targetActiveAerobicMin: value.targetActiveAerobicMin,
    occurrences,
    uncoveredMovementGaps: [...value.uncoveredMovementGaps],
    generatedAt: value.generatedAt,
  };
}

export function parseSessionResult(value: unknown): SessionResult | null {
  if (!isRecord(value)) return null;
  if (!isNonEmptyString(value.occurrenceId)) return null;
  if (!isNonEmptyString(value.completedAt)) return null;
  if (!isNonNegativeNumber(value.elapsedSec)) return null;
  if (!isNonNegativeNumber(value.activeModerateSec)) return null;
  if (!isNonNegativeNumber(value.activeVigorousSec)) return null;
  if (!isNonNegativeNumber(value.completionPct)) return null;
  if (!isEffortFeedback(value.feedbackEffort)) return null;

  let variantLogs: VariantPerformanceLog[] | undefined;
  if (value.variantLogs !== undefined) {
    if (!Array.isArray(value.variantLogs)) return null;
    variantLogs = [];
    for (const rawLog of value.variantLogs) {
      const parsed = parseVariantPerformanceLog(rawLog);
      if (!parsed) return null;
      variantLogs.push(parsed);
    }
  }

  let painFlags: Array<{ joint: Joint; score: number }> | undefined;
  if (value.painFlags !== undefined) {
    if (!Array.isArray(value.painFlags)) return null;
    painFlags = [];
    for (const rawFlag of value.painFlags) {
      if (!isRecord(rawFlag) || !isJoint(rawFlag.joint) || !isNonNegativeNumber(rawFlag.score)) {
        return null;
      }
      painFlags.push({ joint: rawFlag.joint, score: rawFlag.score });
    }
  }

  if (value.symptomRouteTriggered !== undefined && !isSafetyState(value.symptomRouteTriggered)) {
    return null;
  }
  if (value.nextDayFunction !== undefined && !isNextDayFunction(value.nextDayFunction)) {
    return null;
  }

  const out: SessionResult = {
    occurrenceId: value.occurrenceId,
    completedAt: value.completedAt,
    elapsedSec: value.elapsedSec,
    activeModerateSec: value.activeModerateSec,
    activeVigorousSec: value.activeVigorousSec,
    completionPct: value.completionPct,
    feedbackEffort: value.feedbackEffort,
  };
  if (variantLogs !== undefined) out.variantLogs = variantLogs;
  if (painFlags !== undefined) out.painFlags = painFlags;
  if (value.symptomRouteTriggered !== undefined) out.symptomRouteTriggered = value.symptomRouteTriggered;
  if (value.nextDayFunction !== undefined) out.nextDayFunction = value.nextDayFunction;
  return out;
}

export function parseValidList<T>(value: unknown, parser: (item: unknown) => T | null): T[] {
  if (!Array.isArray(value)) return [];
  const out: T[] = [];
  for (const item of value) {
    const parsed = parser(item);
    if (parsed !== null) out.push(parsed);
  }
  return out;
}
