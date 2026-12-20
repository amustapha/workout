import {
  CAPACITY_TIERS,
  CURVE_SHAPES,
  EFFORT_FEEDBACKS,
  GOAL_TYPES,
  IMPACT_TIERS,
  JOINTS,
  MOVEMENT_PATTERNS,
  MUSCLE_DISPLAY_GROUPS,
  OCCURRENCE_STATES,
  SAFETY_STATES,
  SESSION_FORMATS,
  ZONES,
  type CapacityTier,
  type CurveShape,
  type EffortFeedback,
  type GoalType,
  type ImpactTier,
  type Joint,
  type MovementPattern,
  type MuscleDisplayGroup,
  type OccurrenceState,
  type SafetyState,
  type SessionFormat,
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

export function isSessionFormat(value: unknown): value is SessionFormat {
  return isMember(SESSION_FORMATS, value);
}

export function isJoint(value: unknown): value is Joint {
  return isMember(JOINTS, value);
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

export function isOccurrenceState(value: unknown): value is OccurrenceState {
  return isMember(OCCURRENCE_STATES, value);
}

export function isEffortFeedback(value: unknown): value is EffortFeedback {
  return isMember(EFFORT_FEEDBACKS, value);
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
