import { getVariantById } from '../../data/catalog';
import type {
  CurveShape,
  SafetyDecision,
  ScheduledOccurrence,
  SessionResult,
  UserProfile,
  WeekPlan,
  Zone,
} from '../../domain/types';
import {
  addLocalDays,
  calculateSessionDurationSec,
  compileSessionTimeline,
  timelineZones,
} from '../../engine';
import { ZONE_WORDS } from '../effort-helpers';

export type DayKind = 'strength' | 'cardio' | 'snack' | 'rest';

const CURVE_PHRASES: Record<CurveShape, string> = {
  flat: 'Steady effort',
  ramp_up: 'Gentle ramp',
  taper_down: 'Easing down',
  wave_intervals: 'Wave intervals',
  pyramid: 'Build and ease',
  custom: 'Custom effort',
};

const JOINT_LABELS: Record<string, string> = {
  knee: 'Knee-friendly',
  ankle: 'Ankle-friendly',
  hip: 'Hip-friendly',
  lumbar: 'Back-friendly',
  shoulder: 'Shoulder-friendly',
  wrist: 'Wrist-friendly',
};

export function todayLocalDate(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function occurrenceMinutes(occ: ScheduledOccurrence): number {
  return Math.max(1, Math.round(calculateSessionDurationSec(occ.blocks) / 60));
}

export function describeOccurrence(occ: ScheduledOccurrence, profile: UserProfile): string {
  const parts = [`${occurrenceMinutes(occ)} min`, CURVE_PHRASES[occ.curvePreset]];
  const flagged = profile.jointFlags[0];
  if (flagged) {
    parts.push(JOINT_LABELS[flagged.joint] ?? 'Joint-friendly');
  }
  return parts.join(' · ');
}

export function classifyOccurrence(occ: ScheduledOccurrence): Exclude<DayKind, 'rest'> {
  if (occ.slotGroupId) return 'snack';
  const main = occ.blocks.filter((b) => b.phase === 'main');
  const patterns = main.flatMap((b) =>
    b.stations.map((s) => getVariantById(s.variantId)?.pattern),
  );
  const cardio = patterns.filter((p) => p === 'cardio_cyclic').length;
  if (patterns.length > 0 && cardio * 2 >= patterns.length) return 'cardio';
  return 'strength';
}

const KIND_LABELS: Record<DayKind, string> = {
  strength: 'Strength',
  cardio: 'Cardio',
  snack: 'Snacks',
  rest: 'Rest',
};

export function dayPillLabel(occs: readonly ScheduledOccurrence[]): string {
  const first = occs[0];
  if (!first) return KIND_LABELS.rest;
  if (occs.every((o) => o.state === 'completed')) return 'Done';
  return KIND_LABELS[classifyOccurrence(first)];
}

export function occurrenceZones(occ: ScheduledOccurrence, samples = 16): Zone[] {
  const segments = occ.compiledSegments ?? compileSessionTimeline(occ);
  return timelineZones(segments, samples);
}

export interface StationRef {
  index: number;
  variantId: string;
  name: string;
}

/** Flat station list in the same order swapExerciseVariant indexes stations. */
export function listStations(occ: ScheduledOccurrence): StationRef[] {
  const out: StationRef[] = [];
  let index = 0;
  for (const block of occ.blocks) {
    for (const station of block.stations) {
      out.push({
        index,
        variantId: station.variantId,
        name: getVariantById(station.variantId)?.name ?? station.variantId,
      });
      index += 1;
    }
  }
  return out;
}

export interface SnackProgress {
  done: number;
  total: number;
  next?: ScheduledOccurrence;
}

export function snackProgress(todays: readonly ScheduledOccurrence[]): SnackProgress {
  const snacks = todays.filter((o) => o.slotGroupId);
  const done = snacks.filter((o) => o.state === 'completed').length;
  const next = snacks.find((o) => o.state !== 'completed');
  return { done, total: snacks.length, next };
}

export function isSnackMode(profile: UserProfile, todays: readonly ScheduledOccurrence[]): boolean {
  return profile.sessionFormat === 'snacks_5m' || todays.some((o) => Boolean(o.slotGroupId));
}

export function safetyBadges(
  safety: SafetyDecision,
  uncoveredGaps: readonly string[],
): string[] {
  const badges: string[] = [];
  if (safety.state === 'restricted') badges.push(`Gentler plan · up to ${ZONE_WORDS[safety.maxZone].toLowerCase()}`);
  if (safety.noRapidFloorTransitions) badges.push('No rapid floor transitions');
  if (uncoveredGaps.length > 0) badges.push('Limited pulling moves');
  return badges;
}

/* ---------- Friendly display helpers (Sunrise redesign) ---------- */

const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;
const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

export function greetingFor(now: Date = new Date()): string {
  const h = now.getHours();
  if (h < 5) return 'Hello, night owl';
  if (h < 12) return 'Good morning';
  if (h < 18) return 'Good afternoon';
  return 'Good evening';
}

function parseLocalDate(localDate: string): Date {
  const [y = '1970', m = '1', d = '1'] = localDate.split('-');
  return new Date(Date.UTC(Number(y), Number(m) - 1, Number(d)));
}

/** "Sunday, 20 December" (deterministic, no locale dependency). */
export function formatLongDate(localDate: string): string {
  const dt = parseLocalDate(localDate);
  return `${WEEKDAY_NAMES[dt.getUTCDay()] ?? ''}, ${dt.getUTCDate()} ${MONTH_NAMES[dt.getUTCMonth()] ?? ''}`;
}

export function weekdayShort(localDate: string): string {
  return (WEEKDAY_NAMES[parseLocalDate(localDate).getUTCDay()] ?? '').slice(0, 3);
}

export function occurrenceTitle(occ: ScheduledOccurrence): string {
  return CURVE_PHRASES[occ.curvePreset];
}

/** "28 min · Strength · Knee-friendly" */
export function occurrenceMeta(occ: ScheduledOccurrence, profile: UserProfile): string {
  const parts = [`${occurrenceMinutes(occ)} min`, KIND_LABELS[classifyOccurrence(occ)]];
  const flagged = profile.jointFlags[0];
  if (flagged) parts.push(JOINT_LABELS[flagged.joint] ?? 'Joint-friendly');
  return parts.join(' · ');
}

export type DayStatus = 'done' | 'planned' | 'skipped' | 'rest';

export function dayStatus(occs: readonly ScheduledOccurrence[]): DayStatus {
  if (occs.length === 0) return 'rest';
  if (occs.every((o) => o.state === 'completed')) return 'done';
  if (occs.every((o) => o.state === 'skipped')) return 'skipped';
  return 'planned';
}

export interface WeekProgress {
  done: number;
  total: number;
  unit: 'sessions' | 'snacks';
  activeMin: number;
  targetMin: number;
}

export function weekProgress(
  plan: Pick<WeekPlan, 'weekStartDate' | 'occurrences' | 'targetActiveAerobicMin'>,
  results: ReadonlyArray<Pick<SessionResult, 'completedAt' | 'activeModerateSec' | 'activeVigorousSec'>>,
): WeekProgress {
  const counted = plan.occurrences.filter((o) => o.state !== 'skipped');
  const done = counted.filter((o) => o.state === 'completed').length;
  const snacks = counted.length > 0 && counted.every((o) => Boolean(o.slotGroupId));
  const end = addLocalDays(plan.weekStartDate, 6);
  let activeSec = 0;
  for (const r of results) {
    const day = todayLocalDate(new Date(r.completedAt));
    if (day >= plan.weekStartDate && day <= end) activeSec += r.activeModerateSec + r.activeVigorousSec;
  }
  return {
    done,
    total: counted.length,
    unit: snacks ? 'snacks' : 'sessions',
    activeMin: Math.round(activeSec / 60),
    targetMin: plan.targetActiveAerobicMin,
  };
}

/** Encouraging one-liner for the weekly progress card. */
export function weekHeadline(p: Pick<WeekProgress, 'done' | 'total' | 'unit'>): string {
  const left = Math.max(0, p.total - p.done);
  const noun = p.unit === 'snacks' ? 'snack' : 'session';
  if (p.total === 0) return 'A gentle week of rest';
  if (left === 0) return 'Week complete — amazing work!';
  if (p.done === 0) return `${p.total} ${noun}s planned this week`;
  if (left === 1) return `One more ${noun} to finish the week`;
  return `${left} ${noun}s to go this week`;
}

export interface StationTile extends StationRef {
  dose: string;
  assetSetId: string;
}

function setsFor(occBlock: ScheduledOccurrence['blocks'][number]): number | undefined {
  const s = occBlock.structure;
  switch (s.type) {
    case 'straight_sets':
    case 'superset':
      return s.sets;
    case 'circuit':
    case 'intervals':
      return s.rounds;
    default:
      return undefined;
  }
}

function doseText(station: ScheduledOccurrence['blocks'][number]['stations'][number]): string {
  const side = station.perSide ? ' / side' : '';
  if (station.dose.reps) return `${station.dose.reps} reps${side}`;
  if (station.dose.repRange) return `${station.dose.repRange[0]}–${station.dose.repRange[1]} reps${side}`;
  if (station.dose.seconds) {
    const s = station.dose.seconds;
    return s >= 90 ? `${Math.round(s / 60)} min${side}` : `${s} s${side}`;
  }
  return '';
}

/** Station list (same order/indexing as listStations) with a short human dose line. */
export function listStationTiles(occ: ScheduledOccurrence): StationTile[] {
  const out: StationTile[] = [];
  let index = 0;
  for (const block of occ.blocks) {
    const sets = setsFor(block);
    for (const station of block.stations) {
      const variant = getVariantById(station.variantId);
      const dose = doseText(station);
      let line = dose;
      if (sets && sets > 1 && dose) line = `${sets} × ${dose}`;
      if (!line) line = block.phase === 'main' ? 'Main set' : block.phase.replace('warmup', 'Warm-up').replace('cooldown', 'Cool-down');
      out.push({
        index,
        variantId: station.variantId,
        name: variant?.name ?? station.variantId,
        assetSetId: variant?.assetSetId ?? '',
        dose: line,
      });
      index += 1;
    }
  }
  return out;
}
