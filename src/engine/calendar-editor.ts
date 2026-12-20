import { getVariantById } from '../data/catalog';
import { sampleCurveZones } from '../data/intensity-sampling';
import type {
  CurveShape,
  IntensityCurve,
  MuscleDisplayGroup,
  MuscleRole,
  SafetyDecision,
  ScheduledOccurrence,
  SessionBlock,
  TimeWindow,
  UserProfile,
  WeekPlan,
  Zone,
} from '../domain/types';
import { MUSCLE_DISPLAY_GROUPS } from '../domain/types';
import {
  addLocalDays,
  calculateSessionDurationSec,
  checkBedtimeNudge,
  clampZone,
  compileSessionTimeline,
  diffLocalDays,
  evaluateCurveZone,
  selectSafeVariant,
  zoneToIntensityTarget,
} from './compiler';

export type VisualCurveShape = Exclude<CurveShape, 'custom'>;

export interface IntensityCurvePresetInfo {
  shape: VisualCurveShape;
  title: string;
  subtitle: string;
  bestFor: string;
}

export const INTENSITY_CURVE_PRESETS: readonly IntensityCurvePresetInfo[] = Object.freeze([
  Object.freeze({
    shape: 'flat',
    title: 'Steady Low',
    subtitle: 'Even Z1–Z2 conversational pace',
    bestFor: 'Base building, recovery, late evenings',
  }),
  Object.freeze({
    shape: 'ramp_up',
    title: 'Gentle Ramp',
    subtitle: 'Gradual build from easy to brisk',
    bestFor: 'Mornings, stiff joints, steady progression',
  }),
  Object.freeze({
    shape: 'taper_down',
    title: 'Hard Start → Easy Finish',
    subtitle: 'Warm up, peak early, ease down smoothly',
    bestFor: 'Quality strength & calmer finish',
  }),
  Object.freeze({
    shape: 'wave_intervals',
    title: 'Wave / Bursts',
    subtitle: 'Alternating brisk peaks & easy valleys',
    bestFor: 'Cardio bursts with full breath recovery',
  }),
  Object.freeze({
    shape: 'pyramid',
    title: 'Balanced Pyramid',
    subtitle: 'Build to a mid-session peak, then taper',
    bestFor: 'Standalone 30-min conditioning',
  }),
]);

export const TIME_WINDOW_DEFAULT_TIMES: Record<TimeWindow, string> = {
  morning: '07:30',
  midday: '12:30',
  afternoon: '17:00',
  evening: '21:00',
  distributed: '08:00',
};

export const TIME_WINDOW_LABELS: Record<TimeWindow, string> = {
  morning: 'Morning',
  midday: 'Midday',
  afternoon: 'Afternoon',
  evening: 'Evening',
  distributed: 'Distributed',
};

export function inferTimeWindow(localTime?: string, slotGroupId?: string): TimeWindow {
  if (slotGroupId) return 'distributed';
  if (!localTime) return 'morning';
  const [hStr = '8'] = localTime.split(':');
  const hour = Number(hStr);
  if (hour < 11) return 'morning';
  if (hour < 15) return 'midday';
  if (hour < 19) return 'afternoon';
  return 'evening';
}

export type CalendarGuardrailKind =
  | 'muscle_recovery_48h'
  | 'sleep_buffer'
  | 'same_day_overlap'
  | 'rest_day_warning';

export type CalendarGuardrailFixAction =
  | { type: 'swap_to_active_recovery'; label: string; targetOccurrenceId: string }
  | { type: 'lighten_to_z2'; label: string; targetOccurrenceId: string }
  | { type: 'move_earlier'; label: string; targetOccurrenceId: string; targetLocalTime: string }
  | { type: 'shift_to_open_day'; label: string; targetOccurrenceId: string; targetLocalDate: string };

export interface CalendarGuardrail {
  id: string;
  kind: CalendarGuardrailKind;
  severity: 'info' | 'warning';
  occurrenceId: string;
  conflictingOccurrenceId?: string;
  overlappingMuscles?: MuscleDisplayGroup[];
  message: string;
  fixAction?: CalendarGuardrailFixAction;
}

export interface CalendarRescheduleResult {
  weekPlan: WeekPlan;
  movedOccurrenceId: string;
  guardrails: CalendarGuardrail[];
}

export interface WeeklyMuscleBalance {
  setsByGroup: Record<MuscleDisplayGroup, number>;
  maxSingleSessionSets: Record<MuscleDisplayGroup, number>;
  overloadedGroups: MuscleDisplayGroup[];
  neglectedGroups: MuscleDisplayGroup[];
  mapRoles: Array<{ displayGroup: MuscleDisplayGroup; role: MuscleRole }>;
  totalWeeklySets: number;
  estimatedActiveAerobicMin: number;
  totalPlannedMinutes: number;
  activeDaysCount: number;
  restDaysCount: number;
}

const MAJOR_BALANCE_GROUPS: readonly MuscleDisplayGroup[] = [
  'quadriceps',
  'hamstrings',
  'glutes',
  'chest',
  'lats',
  'upper_back_traps',
  'abs_obliques',
];

const OVERLOAD_SESSION_SET_LIMIT = 10;

function cloneOccurrence(occ: ScheduledOccurrence): ScheduledOccurrence {
  return {
    ...occ,
    blocks: occ.blocks.map((b) => ({
      ...b,
      structure: { ...b.structure },
      curve: {
        ...b.curve,
        keyframes: b.curve.keyframes ? b.curve.keyframes.map((k) => ({ ...k })) : undefined,
      },
      intensityTarget: {
        ...b.intensityTarget,
        rpeRange: [...b.intensityTarget.rpeRange],
      },
      stations: b.stations.map((st) => ({
        ...st,
        dose: {
          ...st.dose,
          repRange: st.dose.repRange ? [...st.dose.repRange] : undefined,
        },
      })),
    })),
    compiledSegments: occ.compiledSegments ? occ.compiledSegments.map((s) => ({ ...s })) : undefined,
  };
}

function cloneWeekPlan(weekPlan: WeekPlan): WeekPlan {
  return {
    ...weekPlan,
    occurrences: weekPlan.occurrences.map(cloneOccurrence),
    uncoveredMovementGaps: [...weekPlan.uncoveredMovementGaps],
  };
}

function getEffectiveMaxZone(profile: UserProfile, safety: SafetyDecision): Zone {
  const sprintAllowed =
    safety.state === 'eligible' && profile.capacityTier >= 3 && safety.maxZone >= 5;
  if (sprintAllowed) {
    return safety.maxZone;
  }
  return Math.min(safety.maxZone, 4) as Zone;
}

function getPrimaryResistanceMuscles(occ: ScheduledOccurrence): Set<MuscleDisplayGroup> {
  const result = new Set<MuscleDisplayGroup>();
  if (occ.state === 'skipped') return result;

  for (const block of occ.blocks) {
    if (block.phase === 'warmup' || block.phase === 'cooldown' || block.phase === 'mobility') {
      continue;
    }
    if (block.structure.type === 'continuous' || block.structure.type === 'intervals') {
      continue;
    }
    for (const station of block.stations) {
      const variant = getVariantById(station.variantId);
      if (!variant) continue;
      for (const role of variant.muscleRoles) {
        if (role.role === 'primary') {
          result.add(role.displayGroup);
        }
      }
    }
  }
  return result;
}

function intersectMuscles(
  a: ReadonlySet<MuscleDisplayGroup>,
  b: ReadonlySet<MuscleDisplayGroup>,
): MuscleDisplayGroup[] {
  const overlap: MuscleDisplayGroup[] = [];
  for (const m of a) {
    if (b.has(m)) overlap.push(m);
  }
  return overlap;
}

function findOpenDateInWeek(
  weekPlan: WeekPlan,
  excludeOccurrenceId: string,
  muscles: ReadonlySet<MuscleDisplayGroup>,
): string | undefined {
  for (let offset = 0; offset < 7; offset += 1) {
    const candidate = addLocalDays(weekPlan.weekStartDate, offset);
    const sameDayOccupied = weekPlan.occurrences.some(
      (o) =>
        o.id !== excludeOccurrenceId &&
        o.state !== 'skipped' &&
        !o.slotGroupId &&
        o.localDate === candidate,
    );
    if (sameDayOccupied) continue;

    if (muscles.size > 0) {
      const adjacentConflict = weekPlan.occurrences.some((o) => {
        if (o.id === excludeOccurrenceId || o.state === 'skipped') return false;
        const gap = Math.abs(diffLocalDays(candidate, o.localDate));
        if (gap > 1) return false;
        return intersectMuscles(muscles, getPrimaryResistanceMuscles(o)).length > 0;
      });
      if (adjacentConflict) continue;
    }
    return candidate;
  }
  return undefined;
}

function buildActiveRecoveryBlocks(
  occ: ScheduledOccurrence,
  profile: UserProfile,
  safety: SafetyDecision,
): SessionBlock[] {
  const cardio =
    selectSafeVariant('cardio_cyclic', profile, safety, {
      preferSeated: profile.capacityTier === 0,
    }) ?? getVariantById('cd_flat_walk');
  const mob =
    selectSafeVariant('mobility', profile, safety, { preferSeated: true }) ??
    getVariantById('mb_seated_cat_cow');
  const recoveryZone = clampZone(2, safety.maxZone);
  const mainSec = Math.max(180, Math.min(1200, occ.durationCapSec - 180));

  return [
    {
      id: `${occ.id}_active_rec_cardio`,
      phase: 'main',
      structure: { type: 'continuous', durationSec: mainSec },
      curve: { shape: 'flat', startZone: recoveryZone, peakZone: recoveryZone, endZone: 1 },
      intensityTarget: zoneToIntensityTarget(recoveryZone),
      optional: false,
      stations: [{ variantId: cardio?.id ?? 'cd_seated_march', dose: { seconds: mainSec } }],
    },
    {
      id: `${occ.id}_active_rec_cooldown`,
      phase: 'cooldown',
      structure: { type: 'continuous', durationSec: 180 },
      curve: { shape: 'flat', startZone: 1, peakZone: 1, endZone: 1 },
      intensityTarget: zoneToIntensityTarget(1),
      optional: false,
      stations: [{ variantId: mob?.id ?? 'mb_seated_cat_cow', dose: { seconds: 180 } }],
    },
  ];
}

export function evaluateWeekGuardrails(
  weekPlan: WeekPlan,
  profile: UserProfile,
  safety: SafetyDecision,
): CalendarGuardrail[] {
  const guardrails: CalendarGuardrail[] = [];
  const active = weekPlan.occurrences.filter((o) => o.state !== 'skipped');
  const muscleCache = new Map<string, Set<MuscleDisplayGroup>>();

  for (const occ of active) {
    muscleCache.set(occ.id, getPrimaryResistanceMuscles(occ));
  }

  // 1. 48h same-muscle recovery collisions & same-day double-booking
  for (let i = 0; i < active.length; i += 1) {
    const a = active[i]!;
    for (let j = i + 1; j < active.length; j += 1) {
      const b = active[j]!;
      if (a.slotGroupId && b.slotGroupId && a.slotGroupId === b.slotGroupId) {
        continue;
      }

      const gap = Math.abs(diffLocalDays(a.localDate, b.localDate));
      const aMuscles = muscleCache.get(a.id) ?? new Set<MuscleDisplayGroup>();
      const bMuscles = muscleCache.get(b.id) ?? new Set<MuscleDisplayGroup>();
      const overlap = intersectMuscles(aMuscles, bMuscles);

      if (gap <= 1 && overlap.length > 0) {
        const sameDay = gap === 0;
        const msg = sameDay
          ? 'Two sessions targeting the same muscles are on the same day. Swap one to Active Recovery to avoid doubling volume.'
          : 'Back-to-back resistance days hit the same muscles within 48h. Swap one to Active Recovery or space them out.';
        guardrails.push({
          id: `gr_48h_${a.id}_${b.id}`,
          kind: 'muscle_recovery_48h',
          severity: 'warning',
          occurrenceId: b.id,
          conflictingOccurrenceId: a.id,
          overlappingMuscles: overlap,
          message: msg,
          fixAction: {
            type: 'swap_to_active_recovery',
            label: 'Swap to Active Recovery',
            targetOccurrenceId: b.id,
          },
        });
      } else if (gap === 0 && !a.slotGroupId && !b.slotGroupId) {
        const openDate = findOpenDateInWeek(weekPlan, b.id, bMuscles);
        const fixAction: CalendarGuardrailFixAction = openDate
          ? {
              type: 'shift_to_open_day',
              label: `Move to ${openDate}`,
              targetOccurrenceId: b.id,
              targetLocalDate: openDate,
            }
          : {
              type: 'swap_to_active_recovery',
              label: 'Swap to Active Recovery',
              targetOccurrenceId: b.id,
            };
        guardrails.push({
          id: `gr_sameday_${a.id}_${b.id}`,
          kind: 'same_day_overlap',
          severity: 'warning',
          occurrenceId: b.id,
          conflictingOccurrenceId: a.id,
          message: 'Two full sessions are scheduled on the same day. Space them out to avoid doubling volume.',
          fixAction,
        });
      }
    }
  }

  // 2. Late-evening vigorous sleep-buffer conflicts
  for (const occ of active) {
    const nudge = checkBedtimeNudge(occ, profile, safety);
    if (nudge) {
      guardrails.push({
        id: `gr_sleep_${occ.id}`,
        kind: 'sleep_buffer',
        severity: 'warning',
        occurrenceId: occ.id,
        message: nudge.message,
        fixAction: {
          type: 'lighten_to_z2',
          label: 'Switch to Steady Z2',
          targetOccurrenceId: occ.id,
        },
      });
    }
  }

  // 3. Rest day preservation check (non-snack mode)
  const nonSnackActive = active.filter((o) => !o.slotGroupId);
  const nonSnackDates = new Set(nonSnackActive.map((o) => o.localDate));
  if (nonSnackDates.size >= 7) {
    const lastByDate = [...nonSnackActive].sort((a, b) => a.localDate.localeCompare(b.localDate)).pop();
    if (lastByDate) {
      guardrails.push({
        id: `gr_rest_${weekPlan.id}`,
        kind: 'rest_day_warning',
        severity: 'info',
        occurrenceId: lastByDate.id,
        message: 'Every day has a scheduled session. Consider keeping at least 1 full rest day for recovery.',
        fixAction: {
          type: 'swap_to_active_recovery',
          label: 'Lighten last day',
          targetOccurrenceId: lastByDate.id,
        },
      });
    }
  }

  return guardrails;
}

export function rescheduleOccurrenceDay(
  weekPlan: WeekPlan,
  occurrenceId: string,
  targetLocalDate: string,
  profile: UserProfile,
  safety: SafetyDecision,
  targetLocalTime?: string,
): CalendarRescheduleResult {
  const nextPlan = cloneWeekPlan(weekPlan);
  const offset = diffLocalDays(weekPlan.weekStartDate, targetLocalDate);
  const target = nextPlan.occurrences.find((o) => o.id === occurrenceId);

  if (!target || offset < 0 || offset > 6) {
    return {
      weekPlan: nextPlan,
      movedOccurrenceId: occurrenceId,
      guardrails: evaluateWeekGuardrails(nextPlan, profile, safety),
    };
  }

  target.localDate = targetLocalDate;
  if (targetLocalTime !== undefined) {
    target.localTime = targetLocalTime;
  }
  if (target.state !== 'skipped') {
    target.state = 'rescheduled';
  }
  target.compiledSegments = compileSessionTimeline(target);

  return {
    weekPlan: nextPlan,
    movedOccurrenceId: occurrenceId,
    guardrails: evaluateWeekGuardrails(nextPlan, profile, safety),
  };
}

export function updateOccurrenceTimeWindow(
  weekPlan: WeekPlan,
  occurrenceId: string,
  timeWindow: TimeWindow,
  profile: UserProfile,
  safety: SafetyDecision,
  customLocalTime?: string,
): CalendarRescheduleResult {
  const nextPlan = cloneWeekPlan(weekPlan);
  const target = nextPlan.occurrences.find((o) => o.id === occurrenceId);
  if (!target) {
    return {
      weekPlan: nextPlan,
      movedOccurrenceId: occurrenceId,
      guardrails: evaluateWeekGuardrails(nextPlan, profile, safety),
    };
  }

  target.localTime = customLocalTime ?? TIME_WINDOW_DEFAULT_TIMES[timeWindow];
  if (target.state === 'planned') {
    target.state = 'rescheduled';
  }
  target.compiledSegments = compileSessionTimeline(target);

  return {
    weekPlan: nextPlan,
    movedOccurrenceId: occurrenceId,
    guardrails: evaluateWeekGuardrails(nextPlan, profile, safety),
  };
}

export function toggleOccurrenceSkipped(
  weekPlan: WeekPlan,
  occurrenceId: string,
  profile: UserProfile,
  safety: SafetyDecision,
): CalendarRescheduleResult {
  const nextPlan = cloneWeekPlan(weekPlan);
  const target = nextPlan.occurrences.find((o) => o.id === occurrenceId);
  if (target) {
    target.state = target.state === 'skipped' ? 'planned' : 'skipped';
  }
  return {
    weekPlan: nextPlan,
    movedOccurrenceId: occurrenceId,
    guardrails: evaluateWeekGuardrails(nextPlan, profile, safety),
  };
}

export function applyCalendarGuardrailFix(
  weekPlan: WeekPlan,
  guardrail: CalendarGuardrail,
  profile: UserProfile,
  safety: SafetyDecision,
): CalendarRescheduleResult {
  const action = guardrail.fixAction;
  if (!action) {
    return {
      weekPlan: cloneWeekPlan(weekPlan),
      movedOccurrenceId: guardrail.occurrenceId,
      guardrails: evaluateWeekGuardrails(weekPlan, profile, safety),
    };
  }

  const nextPlan = cloneWeekPlan(weekPlan);
  const target = nextPlan.occurrences.find((o) => o.id === action.targetOccurrenceId);
  if (!target) {
    return {
      weekPlan: nextPlan,
      movedOccurrenceId: action.targetOccurrenceId,
      guardrails: evaluateWeekGuardrails(nextPlan, profile, safety),
    };
  }

  switch (action.type) {
    case 'swap_to_active_recovery': {
      target.blocks = buildActiveRecoveryBlocks(target, profile, safety);
      target.curvePreset = 'flat';
      target.state = 'rescheduled';
      target.compiledSegments = compileSessionTimeline(target);
      break;
    }
    case 'lighten_to_z2': {
      const lightened = applyIntensityCurvePreset(target, 'flat', profile, safety);
      const maxZ2 = clampZone(2, safety.maxZone);
      lightened.blocks = lightened.blocks.map((block) => {
        if (block.phase === 'warmup' || block.phase === 'cooldown' || block.phase === 'mobility') {
          return block;
        }
        return {
          ...block,
          curve: { shape: 'flat', startZone: maxZ2, peakZone: maxZ2, endZone: 1 },
          intensityTarget: zoneToIntensityTarget(maxZ2, block.intensityTarget.rirTarget),
        };
      });
      lightened.compiledSegments = compileSessionTimeline(lightened);
      const idx = nextPlan.occurrences.findIndex((o) => o.id === target.id);
      if (idx !== -1) {
        nextPlan.occurrences[idx] = lightened;
      }
      break;
    }
    case 'move_earlier': {
      target.localTime = action.targetLocalTime;
      target.state = 'rescheduled';
      target.compiledSegments = compileSessionTimeline(target);
      break;
    }
    case 'shift_to_open_day': {
      target.localDate = action.targetLocalDate;
      target.state = 'rescheduled';
      target.compiledSegments = compileSessionTimeline(target);
      break;
    }
  }

  return {
    weekPlan: nextPlan,
    movedOccurrenceId: action.targetOccurrenceId,
    guardrails: evaluateWeekGuardrails(nextPlan, profile, safety),
  };
}

function buildPresetCurveConfig(
  curveShape: VisualCurveShape,
  profile: UserProfile,
  safety: SafetyDecision,
): IntensityCurve {
  const maxZone = getEffectiveMaxZone(profile, safety);
  const steadyZone = clampZone(2, maxZone);
  const briskZone = clampZone(profile.capacityTier >= 2 ? 3 : 2, maxZone);
  const hardZone = clampZone(profile.capacityTier >= 2 ? 4 : 3, maxZone);

  switch (curveShape) {
    case 'flat':
      return { shape: 'flat', startZone: steadyZone, peakZone: steadyZone, endZone: 1 };
    case 'ramp_up':
      return { shape: 'ramp_up', startZone: 1, peakZone: hardZone, endZone: hardZone };
    case 'taper_down':
      return { shape: 'taper_down', startZone: hardZone, peakZone: hardZone, endZone: steadyZone };
    case 'wave_intervals':
      return { shape: 'wave_intervals', startZone: briskZone === 2 ? 1 : 2, peakZone: hardZone, endZone: 1 };
    case 'pyramid':
      return { shape: 'pyramid', startZone: 1, peakZone: hardZone, endZone: 1 };
  }
}

export function previewCurvePresetZones(
  curveShape: VisualCurveShape,
  profile: UserProfile,
  safety: SafetyDecision,
  samples = 12,
): Zone[] {
  const curve = buildPresetCurveConfig(curveShape, profile, safety);
  const maxZone = getEffectiveMaxZone(profile, safety);
  return sampleCurveZones(curve, samples).map((z) => clampZone(z, maxZone));
}

export function applyIntensityCurvePreset(
  occurrence: ScheduledOccurrence,
  curveShape: VisualCurveShape,
  profile: UserProfile,
  safety: SafetyDecision,
): ScheduledOccurrence {
  const working = cloneOccurrence(occurrence);
  const maxZone = getEffectiveMaxZone(profile, safety);
  const presetCurve = buildPresetCurveConfig(curveShape, profile, safety);

  const workIndices: number[] = [];
  working.blocks.forEach((b, idx) => {
    if (b.phase !== 'warmup' && b.phase !== 'cooldown' && b.phase !== 'mobility') {
      workIndices.push(idx);
    }
  });

  const totalWork = workIndices.length;
  working.blocks = working.blocks.map((block, idx) => {
    // Preserve warm-up, cooldown, and mobility invariants untouched
    if (block.phase === 'warmup' || block.phase === 'cooldown' || block.phase === 'mobility') {
      return block;
    }

    const workPos = workIndices.indexOf(idx);
    let targetZone: Zone;
    if (curveShape === 'flat') {
      targetZone = clampZone(2, maxZone);
    } else if (totalWork <= 1) {
      targetZone = clampZone(presetCurve.peakZone ?? 2, maxZone);
    } else {
      const progress = workPos / (totalWork - 1);
      targetZone = evaluateCurveZone(presetCurve, progress, maxZone);
    }

    return {
      ...block,
      curve: { ...presetCurve },
      intensityTarget: zoneToIntensityTarget(targetZone, block.intensityTarget.rirTarget),
    };
  });

  working.curvePreset = curveShape;
  working.compiledSegments = compileSessionTimeline(working);
  return working;
}

function getBlockResistanceSets(block: SessionBlock): number {
  if (block.phase === 'warmup' || block.phase === 'cooldown' || block.phase === 'mobility') {
    return 0;
  }
  const s = block.structure;
  switch (s.type) {
    case 'straight_sets':
    case 'superset':
      return s.sets;
    case 'circuit':
      return s.rounds;
    case 'emom':
      return Math.max(1, Math.round(s.rounds / Math.max(1, block.stations.length)));
    case 'amrap':
      return 2;
    case 'continuous':
    case 'intervals':
      return 0;
  }
}

export function computeWeeklyMuscleBalance(weekPlan: WeekPlan): WeeklyMuscleBalance {
  const setsByGroup = Object.fromEntries(
    MUSCLE_DISPLAY_GROUPS.map((g) => [g, 0]),
  ) as Record<MuscleDisplayGroup, number>;
  const maxSingleSessionSets = Object.fromEntries(
    MUSCLE_DISPLAY_GROUPS.map((g) => [g, 0]),
  ) as Record<MuscleDisplayGroup, number>;
  const targetTissueGroups = new Set<MuscleDisplayGroup>();

  let totalPlannedSec = 0;
  let activeAerobicWeightedSec = 0;
  const activeDates = new Set<string>();

  for (const occ of weekPlan.occurrences) {
    if (occ.state === 'skipped') continue;
    activeDates.add(occ.localDate);
    totalPlannedSec += calculateSessionDurationSec(occ.blocks);

    const segments = occ.compiledSegments ?? compileSessionTimeline(occ);
    for (const seg of segments) {
      if (!seg.countsAsActiveAerobic) continue;
      const weight = seg.intensityTarget.zone >= 4 ? 2 : 1;
      activeAerobicWeightedSec += seg.durationSec * weight;
    }

    const sessionSets = Object.fromEntries(
      MUSCLE_DISPLAY_GROUPS.map((g) => [g, 0]),
    ) as Record<MuscleDisplayGroup, number>;

    for (const block of occ.blocks) {
      if (block.phase === 'mobility' || block.phase === 'warmup' || block.phase === 'cooldown') {
        for (const station of block.stations) {
          const variant = getVariantById(station.variantId);
          if (!variant) continue;
          for (const mr of variant.muscleRoles) {
            if (mr.role === 'target_tissue') {
              targetTissueGroups.add(mr.displayGroup);
            }
          }
        }
        continue;
      }

      const sets = getBlockResistanceSets(block);
      if (sets <= 0) continue;

      for (const station of block.stations) {
        const variant = getVariantById(station.variantId);
        if (!variant) continue;
        // Take the highest set credit per displayGroup per station so duplicate sub-muscles do not double-count
        const stationCredits = new Map<MuscleDisplayGroup, number>();
        for (const mr of variant.muscleRoles) {
          let credit = 0;
          if (mr.role === 'primary') {
            credit = 1;
          } else if (mr.role === 'secondary') {
            credit = 0.5;
          }
          if (credit > 0) {
            const prev = stationCredits.get(mr.displayGroup) ?? 0;
            if (credit > prev) {
              stationCredits.set(mr.displayGroup, credit);
            }
          }
        }
        for (const [group, credit] of stationCredits.entries()) {
          sessionSets[group] += sets * credit;
        }
      }
    }

    for (const group of MUSCLE_DISPLAY_GROUPS) {
      setsByGroup[group] = Math.round((setsByGroup[group] + sessionSets[group]) * 10) / 10;
      if (sessionSets[group] > maxSingleSessionSets[group]) {
        maxSingleSessionSets[group] = Math.round(sessionSets[group] * 10) / 10;
      }
    }
  }

  const overloadedGroups = MUSCLE_DISPLAY_GROUPS.filter(
    (g) => maxSingleSessionSets[g] > OVERLOAD_SESSION_SET_LIMIT,
  );
  const neglectedGroups = MAJOR_BALANCE_GROUPS.filter((g) => setsByGroup[g] === 0);

  const mapRoles: Array<{ displayGroup: MuscleDisplayGroup; role: MuscleRole }> = [];
  for (const group of MUSCLE_DISPLAY_GROUPS) {
    const sets = setsByGroup[group];
    if (sets >= 3) {
      mapRoles.push({ displayGroup: group, role: 'primary' });
    } else if (sets > 0) {
      mapRoles.push({ displayGroup: group, role: 'secondary' });
    } else if (targetTissueGroups.has(group)) {
      mapRoles.push({ displayGroup: group, role: 'target_tissue' });
    }
  }

  const totalWeeklySets =
    Math.round(MUSCLE_DISPLAY_GROUPS.reduce((sum, g) => sum + setsByGroup[g], 0) * 10) / 10;
  const activeDaysCount = Math.min(7, activeDates.size);
  const restDaysCount = Math.max(0, 7 - activeDaysCount);

  return {
    setsByGroup,
    maxSingleSessionSets,
    overloadedGroups,
    neglectedGroups,
    mapRoles,
    totalWeeklySets,
    estimatedActiveAerobicMin: Math.round(activeAerobicWeightedSec / 60),
    totalPlannedMinutes: Math.round(totalPlannedSec / 60),
    activeDaysCount,
    restDaysCount,
  };
}
