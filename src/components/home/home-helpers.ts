import { getVariantById } from '../../data/catalog';
import type {
  CurveShape,
  SafetyDecision,
  ScheduledOccurrence,
  UserProfile,
  Zone,
} from '../../domain/types';
import {
  calculateSessionDurationSec,
  compileSessionTimeline,
  timelineZones,
} from '../../engine';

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
  if (safety.state === 'restricted') badges.push(`Restricted plan · max Z${safety.maxZone}`);
  if (safety.noRapidFloorTransitions) badges.push('No rapid floor transitions');
  if (uncoveredGaps.length > 0) badges.push(`Pulling gap: ${uncoveredGaps.join(', ')}`);
  return badges;
}
