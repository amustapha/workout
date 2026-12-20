import {
  findSafeSubstitutes,
  getMuscleCoverage,
  getVariantById,
  getVariantsByPattern,
  isVariantAllowed,
  type SubstituteConstraints,
} from '../data/catalog';
import { BALANCE_VARIANT_IDS, MOVEMENT_VARIANTS, OPT_IN_VARIANT_IDS } from '../data/exercises';
import type {
  CompiledSegment,
  CurveShape,
  EquipmentTier,
  IntensityCurve,
  IntensityTarget,
  Joint,
  MovementPattern,
  MovementVariant,
  MuscleDisplayGroup,
  SafetyDecision,
  ScheduledOccurrence,
  SessionBlock,
  SessionStation,
  TalkCue,
  UserProfile,
  WeekPlan,
  Zone,
} from '../domain/types';
import { canGenerateWorkout } from './safety';

export const COMPILER_VERSION = '1.0.0';

export interface CompileWeekOptions {
  isCalibrationWeek?: boolean;
  weekNumber?: number;
  generatedAt?: string;
  snackSlotsPerDay?: 4 | 5;
  customSnackTimes?: readonly string[];
}

export interface ZonedInstant {
  isoUtc: string;
  localDate: string;
  adjustedLocalTime: string;
  dstTransition: 'none' | 'spring_forward_gap' | 'fall_back_overlap';
}

export interface BedtimeNudge {
  code: 'late_vigorous_session';
  message: string;
  suggestedAction: 'lighten_to_z2_or_move_earlier';
  minutesBeforeBedtime: number;
}

export interface RescheduleResult {
  weekPlan: WeekPlan;
  movedOccurrenceId: string;
  collisionResolved: boolean;
  adjustedOccurrenceIds: string[];
  advisories: string[];
}

export interface ValidationResult {
  occurrence: ScheduledOccurrence;
  modifications: string[];
  advisories: string[];
}

// ==================== 1. INTENSITY & CURVE HELPERS ====================

const ZONE_RPE_MAP: Record<Zone, [number, number]> = {
  1: [1, 2],
  2: [3, 4],
  3: [5, 6],
  4: [7, 8],
  5: [9, 10],
};

const ZONE_TALK_MAP: Record<Zone, TalkCue> = {
  1: 'sing',
  2: 'full_sentences',
  3: 'short_phrases',
  4: 'few_words',
  5: 'none',
};

export function clampZone(zone: number, maxZone: Zone): Zone {
  const clamped = Math.max(1, Math.min(maxZone, Math.round(zone)));
  return clamped as Zone;
}

export function zoneToIntensityTarget(zone: Zone, rirTarget?: number): IntensityTarget {
  const base: IntensityTarget = {
    zone,
    rpeRange: [...ZONE_RPE_MAP[zone]],
    talkCue: ZONE_TALK_MAP[zone],
  };
  if (rirTarget !== undefined) {
    base.rirTarget = rirTarget;
  }
  return base;
}

export function evaluateCurveZone(curve: IntensityCurve, progress01: number, maxZone: Zone): Zone {
  const p = Math.max(0, Math.min(1, progress01));
  const start = clampZone(curve.startZone ?? 1, maxZone);
  const peak = clampZone(curve.peakZone ?? Math.min(3, maxZone), maxZone);
  const end = clampZone(curve.endZone ?? 1, maxZone);

  if (curve.shape === 'flat') {
    return clampZone(curve.startZone ?? 2, maxZone);
  }
  if (curve.shape === 'ramp_up') {
    return clampZone(start + (peak - start) * p, maxZone);
  }
  if (curve.shape === 'taper_down') {
    return clampZone(peak - (peak - end) * p, maxZone);
  }
  if (curve.shape === 'pyramid') {
    if (p <= 0.5) {
      return clampZone(start + (peak - start) * (p * 2), maxZone);
    }
    return clampZone(peak - (peak - end) * ((p - 0.5) * 2), maxZone);
  }
  if (curve.shape === 'wave_intervals') {
    return p % 0.5 < 0.25 ? peak : start;
  }
  if (curve.shape === 'custom' && curve.keyframes && curve.keyframes.length > 0) {
    const sorted = [...curve.keyframes].sort((a, b) => a.t - b.t);
    let chosen = sorted[0];
    for (const kf of sorted) {
      if (kf.t <= p) {
        chosen = kf;
      }
    }
    return clampZone(chosen ? chosen.zone : start, maxZone);
  }
  return start;
}

// ==================== 2. DST-SAFE IANA LOCAL SCHEDULING ====================

interface LocalDateParts {
  year: number;
  month: number;
  day: number;
}

function parseLocalDate(localDate: string): LocalDateParts {
  const [yStr, mStr, dStr] = localDate.split('-');
  return {
    year: Number(yStr),
    month: Number(mStr),
    day: Number(dStr),
  };
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function addLocalDays(localDate: string, days: number): string {
  const { year, month, day } = parseLocalDate(localDate);
  const dt = new Date(Date.UTC(year, month - 1, day + days));
  return `${dt.getUTCFullYear()}-${pad2(dt.getUTCMonth() + 1)}-${pad2(dt.getUTCDate())}`;
}

export function diffLocalDays(fromDate: string, toDate: string): number {
  const a = parseLocalDate(fromDate);
  const b = parseLocalDate(toDate);
  const msA = Date.UTC(a.year, a.month - 1, a.day);
  const msB = Date.UTC(b.year, b.month - 1, b.day);
  return Math.round((msB - msA) / 86_400_000);
}

function getZonedDateTimeParts(utcMs: number, timezone: string): {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
  second: number;
} {
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: timezone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
  const parts = formatter.formatToParts(new Date(utcMs));
  const lookup: Record<string, number> = {};
  for (const part of parts) {
    if (part.type !== 'literal') {
      lookup[part.type] = Number(part.value);
    }
  }
  const hour = lookup.hour === 24 ? 0 : (lookup.hour ?? 0);
  return {
    year: lookup.year ?? 1970,
    month: lookup.month ?? 1,
    day: lookup.day ?? 1,
    hour,
    minute: lookup.minute ?? 0,
    second: lookup.second ?? 0,
  };
}

function getTimezoneOffsetMs(utcMs: number, timezone: string): number {
  const p = getZonedDateTimeParts(utcMs, timezone);
  const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return asUtc - utcMs;
}

function matchesLocalWallClock(
  utcMs: number,
  timezone: string,
  y: number,
  m: number,
  d: number,
  hh: number,
  mm: number,
): boolean {
  const p = getZonedDateTimeParts(utcMs, timezone);
  return p.year === y && p.month === m && p.day === d && p.hour === hh && p.minute === mm;
}

export function resolveZonedInstant(
  localDate: string,
  localTime: string,
  timezone: string,
): ZonedInstant {
  const { year, month, day } = parseLocalDate(localDate);
  const [hhStr, mmStr] = localTime.split(':');
  const hh = Number(hhStr);
  const mm = Number(mmStr);

  const naiveUtc = Date.UTC(year, month - 1, day, hh, mm, 0);
  const approxUtc = naiveUtc - getTimezoneOffsetMs(naiveUtc, timezone);
  const probeWindowMs = 4 * 3_600_000;
  const offsetBefore = getTimezoneOffsetMs(approxUtc - probeWindowMs, timezone);
  const offsetAfter = getTimezoneOffsetMs(approxUtc + probeWindowMs, timezone);

  const candBefore = naiveUtc - offsetBefore;
  const candAfter = naiveUtc - offsetAfter;

  const beforeMatches = matchesLocalWallClock(candBefore, timezone, year, month, day, hh, mm);
  const afterMatches = matchesLocalWallClock(candAfter, timezone, year, month, day, hh, mm);

  if (beforeMatches && afterMatches) {
    if (candBefore !== candAfter) {
      const earlier = Math.min(candBefore, candAfter);
      return {
        isoUtc: new Date(earlier).toISOString(),
        localDate,
        adjustedLocalTime: localTime,
        dstTransition: 'fall_back_overlap',
      };
    }
    return {
      isoUtc: new Date(candBefore).toISOString(),
      localDate,
      adjustedLocalTime: localTime,
      dstTransition: 'none',
    };
  }

  if (beforeMatches) {
    return {
      isoUtc: new Date(candBefore).toISOString(),
      localDate,
      adjustedLocalTime: localTime,
      dstTransition: 'none',
    };
  }

  if (afterMatches) {
    return {
      isoUtc: new Date(candAfter).toISOString(),
      localDate,
      adjustedLocalTime: localTime,
      dstTransition: 'none',
    };
  }

  // Spring-forward nonexistent wall-clock time: candBefore = naiveUtc - offsetBefore
  // lands at or after the transition instant, shifting forward by the gap duration in all zones.
  const shiftedParts = getZonedDateTimeParts(candBefore, timezone);
  return {
    isoUtc: new Date(candBefore).toISOString(),
    localDate: `${shiftedParts.year}-${pad2(shiftedParts.month)}-${pad2(shiftedParts.day)}`,
    adjustedLocalTime: `${pad2(shiftedParts.hour)}:${pad2(shiftedParts.minute)}`,
    dstTransition: 'spring_forward_gap',
  };
}

export interface ScheduledSnackSlot {
  localDate: string;
  localTime: string;
  resolved: ZonedInstant;
}

const DEFAULT_SNACK_TIMES_4 = ['08:00', '11:00', '14:00', '17:00'] as const;
const DEFAULT_SNACK_TIMES_5 = ['08:00', '11:00', '14:00', '17:00', '20:00'] as const;

export function scheduleSnackSlots(
  localDate: string,
  timezone: string,
  count: number,
  customTimes?: readonly string[],
): ScheduledSnackSlot[] {
  const defaults = count >= 5 ? DEFAULT_SNACK_TIMES_5 : DEFAULT_SNACK_TIMES_4;
  const times = customTimes && customTimes.length > 0 ? customTimes.slice(0, count) : defaults.slice(0, count);
  const seenUtc = new Set<string>();
  const slots: ScheduledSnackSlot[] = [];

  for (const t of times) {
    const resolved = resolveZonedInstant(localDate, t, timezone);
    if (seenUtc.has(resolved.isoUtc)) {
      continue;
    }
    seenUtc.add(resolved.isoUtc);
    slots.push({
      localDate: resolved.localDate,
      localTime: resolved.adjustedLocalTime,
      resolved,
    });
  }

  return slots;
}

// ==================== 3. EQUIPMENT & SAFE VARIANT SELECTION ====================

interface EquipmentProfile {
  tiers: EquipmentTier[];
  normalized: string[];
  hasBand: boolean;
  hasAnchor: boolean;
  hasDumbbellsOrKb: boolean;
  hasGym: boolean;
}

export function analyzeEquipment(equipment: readonly string[]): EquipmentProfile {
  const normalized = equipment.map((e) => e.trim().toLowerCase());
  const hasGym = normalized.some(
    (e) =>
      e.includes('gym') ||
      e.includes('machine') ||
      e.includes('barbell') ||
      e.includes('cable') ||
      e.includes('treadmill') ||
      e.includes('recumbent') ||
      e.includes('ergometer') ||
      e.includes('trap bar'),
  );
  const hasBand = normalized.some((e) => e.includes('band'));
  const hasAnchor = normalized.some((e) => e.includes('anchor') || e.includes('pullup') || e.includes('pull-up'));
  const hasDumbbellsOrKb = normalized.some(
    (e) => e.includes('dumbbell') || e === 'db' || e === 'dbs' || e.includes('kettlebell') || e === 'kb',
  );

  const tiers: EquipmentTier[] = ['BW'];
  if (hasBand || hasDumbbellsOrKb || hasGym || normalized.includes('min') || normalized.includes('minimal')) {
    tiers.push('MIN');
  }
  if (hasGym) {
    tiers.push('GYM');
  }

  return {
    tiers,
    normalized,
    hasBand,
    hasAnchor,
    hasDumbbellsOrKb,
    hasGym,
  };
}

export function buildSafetyConstraints(
  profile: UserProfile,
  safety: SafetyDecision,
  overrideEquipment?: readonly string[],
): SubstituteConstraints {
  const eq = analyzeEquipment(overrideEquipment ?? profile.equipment);
  const jointStressLimits: Partial<Record<Joint, 0 | 1 | 2 | 3>> = {};
  for (const flag of profile.jointFlags) {
    let allowed: 0 | 1 | 2 | 3 = 2;
    if (flag.severity >= 3) {
      allowed = 0;
    } else if (flag.severity === 2) {
      allowed = 1;
    }
    const prev = jointStressLimits[flag.joint];
    jointStressLimits[flag.joint] = prev === undefined ? allowed : (Math.min(prev, allowed) as 0 | 1 | 2 | 3);
  }

  return {
    maxImpactTier: safety.maxImpactTier,
    jointStressLimits,
    excludedTags: safety.excludedTags,
    noFloorTransitions: safety.noRapidFloorTransitions || !profile.capabilityFlags.includes('floor_ok'),
    availableEquipmentTiers: eq.tiers,
  };
}

function variantMatchesSpecificEquipment(variant: MovementVariant, eq: EquipmentProfile): boolean {
  if (variant.equipmentTier === 'BW') {
    return true;
  }
  if (eq.hasGym) {
    return true;
  }
  if (variant.equipmentTier === 'GYM') {
    return variant.requiredEquipment.every((req) =>
      eq.normalized.some((item) => item.includes(req.toLowerCase()) || req.toLowerCase().includes(item)),
    );
  }
  // MIN tier: verify required items are actually present
  for (const req of variant.requiredEquipment) {
    const r = req.toLowerCase();
    if (r.includes('optional') || r.includes('chair') || r.includes('wall') || r.includes('mat')) {
      continue;
    }
    if (r.includes('band') && !eq.hasBand) {
      return false;
    }
    if (r === 'bench' && !eq.normalized.some((item) => item.includes('bench'))) {
      return false;
    }
    if (r.includes('anchor') && !eq.hasAnchor) {
      return false;
    }
    if ((r.includes('dumbbell') || r.includes('kettlebell')) && !eq.hasDumbbellsOrKb) {
      return false;
    }
  }
  return true;
}

export function selectSafeVariant(
  pattern: MovementPattern,
  profile: UserProfile,
  safety: SafetyDecision,
  options?: {
    officeSafeOnly?: boolean;
    preferSeated?: boolean;
    overrideEquipment?: readonly string[];
    excludeIds?: ReadonlySet<string>;
  },
): MovementVariant | undefined {
  const constraints = buildSafetyConstraints(profile, safety, options?.overrideEquipment);
  const eq = analyzeEquipment(options?.overrideEquipment ?? profile.equipment);
  const candidates = getVariantsByPattern(pattern).filter((v) => {
    if (options?.excludeIds?.has(v.id)) return false;
    if (OPT_IN_VARIANT_IDS.has(v.id)) return false;
    if (options?.officeSafeOnly && !v.officeSafe) return false;
    if (!isVariantAllowed(v, constraints)) return false;
    if (!variantMatchesSpecificEquipment(v, eq)) return false;
    return true;
  });

  if (candidates.length === 0) {
    return undefined;
  }

  // Target difficulty aligned to capacityTier (not weight)
  const targetDiff = Math.min(5, Math.max(1, profile.capacityTier + 1));

  return [...candidates].sort((a, b) => {
    if (options?.preferSeated) {
      const aSeated = a.posture === 'seated' ? 0 : 1;
      const bSeated = b.posture === 'seated' ? 0 : 1;
      if (aSeated !== bSeated) return aSeated - bSeated;
    }
    const diffA = Math.abs(a.difficultyScore - targetDiff);
    const diffB = Math.abs(b.difficultyScore - targetDiff);
    if (diffA !== diffB) return diffA - diffB;
    return a.id.localeCompare(b.id);
  })[0];
}

export function detectUncoveredMovementGaps(
  profile: UserProfile,
  safety: SafetyDecision,
): string[] {
  const eq = analyzeEquipment(profile.equipment);
  const gaps: string[] = [];

  const canDoLoadedPull = eq.hasBand || eq.hasDumbbellsOrKb || eq.hasGym;
  const noFloor = safety.noRapidFloorTransitions || !profile.capabilityFlags.includes('floor_ok');

  if (!canDoLoadedPull) {
    if (noFloor) {
      gaps.push(
        'loaded_pull: No resistance band, pull anchor, or floor access available; using standing/seated bodyweight scapular work (add a resistance band or secure anchor for loaded pulling).',
      );
    } else {
      gaps.push(
        'loaded_pull: No resistance band or pulling equipment available; bodyweight scapular work used instead (never suspend body weight from household doors).',
      );
    }
  }

  return gaps;
}

// ==================== 4. BLOCK DURATION & TIMELINE COMPILATION ====================

function estimateStationWorkSec(station: SessionStation): number {
  if (station.dose.seconds !== undefined) {
    return station.perSide ? station.dose.seconds * 2 : station.dose.seconds;
  }
  const reps = station.dose.reps ?? (station.dose.repRange ? Math.round((station.dose.repRange[0] + station.dose.repRange[1]) / 2) : 10);
  const baseSec = reps * 4;
  return station.perSide ? baseSec * 2 : baseSec;
}

export function calculateBlockDurationSec(block: SessionBlock): number {
  const s = block.structure;
  switch (s.type) {
    case 'continuous':
      return s.durationSec;
    case 'intervals': {
      const restCount = s.includeLastRest ? s.rounds : Math.max(0, s.rounds - 1);
      return s.rounds * s.workSec + restCount * s.restSec;
    }
    case 'emom':
      return s.rounds * s.intervalSec;
    case 'amrap':
      return s.capSec;
    case 'circuit': {
      const stationCount = Math.max(1, block.stations.length);
      const perRound = stationCount * (s.workSec + s.restSec);
      const betweenRounds = Math.max(0, s.rounds - 1) * s.restBetweenRoundsSec;
      return s.rounds * perRound + betweenRounds;
    }
    case 'straight_sets':
    case 'superset': {
      const stationWork = block.stations.reduce((sum, st) => sum + estimateStationWorkSec(st), 0);
      const restCount = Math.max(0, s.sets - 1);
      return s.sets * stationWork + restCount * s.restSec;
    }
  }
}

export function calculateSessionDurationSec(blocks: readonly SessionBlock[]): number {
  return blocks.reduce((sum, b) => sum + calculateBlockDurationSec(b), 0);
}

function isAerobicWorkBlock(block: SessionBlock): boolean {
  if (block.phase === 'warmup' || block.phase === 'cooldown' || block.phase === 'mobility') {
    return false;
  }
  if (block.structure.type === 'straight_sets' || block.structure.type === 'superset') {
    return false;
  }
  return block.intensityTarget.zone >= 2;
}

export function compileSessionTimeline(occurrence: ScheduledOccurrence): CompiledSegment[] {
  const segments: CompiledSegment[] = [];
  let seq = 0;

  const nextId = (blockId: string, kind: string): string => {
    seq += 1;
    return `${occurrence.id}_${blockId}_${kind}_${seq}`;
  };

  for (const block of occurrence.blocks) {
    const s = block.structure;
    const aerobicEligible = isAerobicWorkBlock(block);
    const primaryStation = block.stations[0];
    const primaryVariant = primaryStation ? getVariantById(primaryStation.variantId) : undefined;

    if (s.type === 'continuous') {
      const isBreathing =
        primaryVariant?.contraindicationTags.includes('breathing') ?? false;
      segments.push({
        id: nextId(block.id, isBreathing ? 'breathing_reset' : 'work'),
        blockId: block.id,
        phase: block.phase,
        kind: isBreathing ? 'breathing_reset' : 'work',
        variantId: primaryStation?.variantId,
        label: primaryVariant?.name ?? block.phase,
        durationSec: s.durationSec,
        targetReps: primaryStation?.dose.reps,
        targetRepRange: primaryStation?.dose.repRange,
        tempo: primaryStation?.tempo,
        perSide: primaryStation?.perSide,
        roundIndex: 1,
        totalRounds: 1,
        intensityTarget: block.intensityTarget,
        countsAsActiveAerobic: aerobicEligible,
      });
    } else if (s.type === 'intervals') {
      for (let r = 1; r <= s.rounds; r += 1) {
        const station = block.stations[(r - 1) % Math.max(1, block.stations.length)];
        const variant = station ? getVariantById(station.variantId) : undefined;
        segments.push({
          id: nextId(block.id, 'work'),
          blockId: block.id,
          phase: block.phase,
          kind: 'work',
          variantId: station?.variantId,
          label: variant?.name ?? `Work Round ${r}`,
          durationSec: s.workSec,
          targetReps: station?.dose.reps,
          targetRepRange: station?.dose.repRange,
          tempo: station?.tempo,
          perSide: station?.perSide,
          roundIndex: r,
          totalRounds: s.rounds,
          intensityTarget: block.intensityTarget,
          countsAsActiveAerobic: aerobicEligible,
        });

        const includeThisRest = r < s.rounds || s.includeLastRest;
        if (includeThisRest && s.restSec > 0) {
          segments.push({
            id: nextId(block.id, 'rest'),
            blockId: block.id,
            phase: block.phase,
            kind: 'rest',
            label: `Recovery ${r}`,
            durationSec: s.restSec,
            roundIndex: r,
            totalRounds: s.rounds,
            intensityTarget: zoneToIntensityTarget(s.restZone),
            countsAsActiveAerobic: false,
            extendableRest: s.extendableRest,
          });
        }
      }
    } else if (s.type === 'emom') {
      const workSec = Math.max(10, s.intervalSec - s.minRestSec);
      const restSec = s.intervalSec - workSec;
      for (let r = 1; r <= s.rounds; r += 1) {
        const station = block.stations[(r - 1) % Math.max(1, block.stations.length)];
        const variant = station ? getVariantById(station.variantId) : undefined;
        segments.push({
          id: nextId(block.id, 'work'),
          blockId: block.id,
          phase: block.phase,
          kind: 'work',
          variantId: station?.variantId,
          label: variant?.name ?? `EMOM Minute ${r}`,
          durationSec: workSec,
          targetReps: station?.dose.reps,
          targetRepRange: station?.dose.repRange,
          tempo: station?.tempo,
          perSide: station?.perSide,
          roundIndex: r,
          totalRounds: s.rounds,
          intensityTarget: block.intensityTarget,
          countsAsActiveAerobic: aerobicEligible,
        });
        if (restSec > 0) {
          segments.push({
            id: nextId(block.id, 'rest'),
            blockId: block.id,
            phase: block.phase,
            kind: 'rest',
            label: `EMOM Rest ${r}`,
            durationSec: restSec,
            roundIndex: r,
            totalRounds: s.rounds,
            intensityTarget: zoneToIntensityTarget(1),
            countsAsActiveAerobic: false,
          });
        }
      }
    } else if (s.type === 'amrap') {
      segments.push({
        id: nextId(block.id, 'work'),
        blockId: block.id,
        phase: block.phase,
        kind: 'work',
        variantId: primaryStation?.variantId,
        label: primaryVariant?.name ?? 'AMRAP Block',
        durationSec: s.capSec,
        targetReps: primaryStation?.dose.reps,
        targetRepRange: primaryStation?.dose.repRange,
        roundIndex: 1,
        totalRounds: 1,
        intensityTarget: block.intensityTarget,
        countsAsActiveAerobic: aerobicEligible,
      });
    } else if (s.type === 'circuit') {
      for (let r = 1; r <= s.rounds; r += 1) {
        for (const station of block.stations) {
          const variant = getVariantById(station.variantId);
          segments.push({
            id: nextId(block.id, 'work'),
            blockId: block.id,
            phase: block.phase,
            kind: 'work',
            variantId: station.variantId,
            label: variant?.name ?? station.variantId,
            durationSec: s.workSec,
            targetReps: station.dose.reps,
            targetRepRange: station.dose.repRange,
            tempo: station.tempo,
            perSide: station.perSide,
            roundIndex: r,
            totalRounds: s.rounds,
            intensityTarget: block.intensityTarget,
            countsAsActiveAerobic: aerobicEligible,
          });
          if (s.restSec > 0) {
            segments.push({
              id: nextId(block.id, 'rest'),
              blockId: block.id,
              phase: block.phase,
              kind: 'rest',
              label: 'Station Rest',
              durationSec: s.restSec,
              roundIndex: r,
              totalRounds: s.rounds,
              intensityTarget: zoneToIntensityTarget(1),
              countsAsActiveAerobic: false,
            });
          }
        }
        if (r < s.rounds && s.restBetweenRoundsSec > 0) {
          segments.push({
            id: nextId(block.id, 'rest'),
            blockId: block.id,
            phase: block.phase,
            kind: 'rest',
            label: `Round ${r} Rest`,
            durationSec: s.restBetweenRoundsSec,
            roundIndex: r,
            totalRounds: s.rounds,
            intensityTarget: zoneToIntensityTarget(1),
            countsAsActiveAerobic: false,
            extendableRest: true,
          });
        }
      }
    } else {
      // straight_sets | superset
      for (let setIdx = 1; setIdx <= s.sets; setIdx += 1) {
        for (const station of block.stations) {
          const variant = getVariantById(station.variantId);
          segments.push({
            id: nextId(block.id, 'work'),
            blockId: block.id,
            phase: block.phase,
            kind: 'work',
            variantId: station.variantId,
            label: variant?.name ?? station.variantId,
            durationSec: estimateStationWorkSec(station),
            targetReps: station.dose.reps,
            targetRepRange: station.dose.repRange,
            tempo: station.tempo,
            perSide: station.perSide,
            roundIndex: setIdx,
            totalRounds: s.sets,
            intensityTarget: block.intensityTarget,
            countsAsActiveAerobic: false,
          });
        }
        if (setIdx < s.sets && s.restSec > 0) {
          segments.push({
            id: nextId(block.id, 'rest'),
            blockId: block.id,
            phase: block.phase,
            kind: 'rest',
            label: `Set ${setIdx} Rest`,
            durationSec: s.restSec,
            roundIndex: setIdx,
            totalRounds: s.sets,
            intensityTarget: zoneToIntensityTarget(1),
            countsAsActiveAerobic: false,
            extendableRest: true,
          });
        }
      }
    }
  }

  return segments;
}

// ==================== 5. DURATION SHORTENING & CALIBRATION INVARIANTS ====================

export function scaleBlocksForCalibration(blocks: readonly SessionBlock[], scale = 0.65): SessionBlock[] {
  return blocks.map((block) => {
    // Never compress warmup, cooldown, or mobility blocks
    if (block.phase === 'warmup' || block.phase === 'cooldown' || block.phase === 'mobility') {
      return block;
    }
    const s = block.structure;
    if (s.type === 'intervals') {
      return {
        ...block,
        structure: { ...s, rounds: Math.max(1, Math.round(s.rounds * scale)) },
      };
    }
    if (s.type === 'emom') {
      return {
        ...block,
        structure: { ...s, rounds: Math.max(1, Math.round(s.rounds * scale)) },
      };
    }
    if (s.type === 'circuit') {
      return {
        ...block,
        structure: { ...s, rounds: Math.max(1, Math.round(s.rounds * scale)) },
      };
    }
    if (s.type === 'straight_sets' || s.type === 'superset') {
      return {
        ...block,
        structure: { ...s, sets: Math.max(1, Math.round(s.sets * scale)) },
      };
    }
    if (s.type === 'continuous') {
      return {
        ...block,
        structure: { ...s, durationSec: Math.max(180, Math.round((s.durationSec * scale) / 30) * 30) },
      };
    }
    return block;
  });
}

/**
 * Fits blocks within durationCapSec by dropping optional blocks first, then reducing work
 * rounds/sets. NEVER compresses warm-up, cooldown, or rest intervals.
 */
export function fitBlocksToDurationCap(
  blocks: readonly SessionBlock[],
  durationCapSec: number,
): SessionBlock[] {
  const working = blocks.map((b) => ({ ...b, structure: { ...b.structure } }));

  if (calculateSessionDurationSec(working) <= durationCapSec) {
    return working;
  }

  // Step 1: drop optional blocks from last to first
  for (let i = working.length - 1; i >= 0; i -= 1) {
    if (calculateSessionDurationSec(working) <= durationCapSec) {
      return working;
    }
    const block = working[i];
    if (block && block.optional) {
      working.splice(i, 1);
    }
  }

  // Step 2: reduce work rounds/sets on main/finisher blocks (never touch warmup/cooldown/mobility/restSec)
  let guard = 0;
  while (calculateSessionDurationSec(working) > durationCapSec && guard < 40) {
    guard += 1;
    let reduced = false;
    for (let i = working.length - 1; i >= 0; i -= 1) {
      const block = working[i];
      if (!block || block.phase === 'warmup' || block.phase === 'cooldown' || block.phase === 'mobility') {
        continue;
      }
      const s = block.structure;
      if (s.type === 'intervals' && s.rounds > 1) {
        block.structure = { ...s, rounds: s.rounds - 1 };
        reduced = true;
        break;
      }
      if (s.type === 'emom' && s.rounds > 1) {
        block.structure = { ...s, rounds: s.rounds - 1 };
        reduced = true;
        break;
      }
      if (s.type === 'circuit' && s.rounds > 1) {
        block.structure = { ...s, rounds: s.rounds - 1 };
        reduced = true;
        break;
      }
      if ((s.type === 'straight_sets' || s.type === 'superset') && s.sets > 1) {
        block.structure = { ...s, sets: s.sets - 1 };
        reduced = true;
        break;
      }
      if (s.type === 'continuous' && s.durationSec > 120) {
        block.structure = { ...s, durationSec: Math.max(120, s.durationSec - 60) };
        reduced = true;
        break;
      }
      if (s.type === 'amrap' && s.capSec > 180) {
        block.structure = { ...s, capSec: Math.max(180, s.capSec - 60) };
        reduced = true;
        break;
      }
    }
    if (!reduced) {
      break;
    }
  }

  return working;
}

// ==================== 6. BEDTIME NUDGE & 48H COLLISION RESOLUTION ====================

function parseTimeToMinutes(hhmm: string): number {
  const [hStr, mStr] = hhmm.split(':');
  return Number(hStr) * 60 + Number(mStr);
}

export function checkBedtimeNudge(
  occurrence: ScheduledOccurrence,
  profile: UserProfile,
  safety: SafetyDecision,
): BedtimeNudge | null {
  if (!profile.bedtimeLocal || !occurrence.localTime) {
    return null;
  }

  const maxSessionZone = occurrence.blocks.reduce<Zone>(
    (max, b) => (b.intensityTarget.zone > max ? b.intensityTarget.zone : max),
    1,
  );
  const isVigorous = maxSessionZone >= 4 || (maxSessionZone >= 3 && safety.maxZone <= 3);
  if (!isVigorous) {
    return null;
  }

  const startMin = parseTimeToMinutes(occurrence.localTime);
  const durationMin = Math.round(calculateSessionDurationSec(occurrence.blocks) / 60);
  const finishMin = (startMin + durationMin) % 1440;
  const bedtimeMin = parseTimeToMinutes(profile.bedtimeLocal);

  let diffMin = bedtimeMin - finishMin;
  if (diffMin < -720) {
    diffMin += 1440;
  } else if (diffMin > 720) {
    diffMin -= 1440;
  }

  if (diffMin <= safety.lateVigorousBufferMin && diffMin >= -120) {
    const minutesBeforeBedtime = Math.max(0, diffMin);
    return {
      code: 'late_vigorous_session',
      message:
        'Hard workouts close to bedtime can disrupt sleep. Switch to Steady Z2 / Mobility or move this session earlier.',
      suggestedAction: 'lighten_to_z2_or_move_earlier',
      minutesBeforeBedtime,
    };
  }

  return null;
}

function getPrimaryResistanceMuscles(occurrence: ScheduledOccurrence): Set<MuscleDisplayGroup> {
  const variantIds: string[] = [];
  for (const block of occurrence.blocks) {
    if (block.phase === 'warmup' || block.phase === 'cooldown' || block.phase === 'mobility') {
      continue;
    }
    if (block.structure.type === 'continuous' || block.structure.type === 'intervals') {
      continue;
    }
    for (const st of block.stations) {
      variantIds.push(st.variantId);
    }
  }
  const coverage = getMuscleCoverage(variantIds);
  const primary = new Set<MuscleDisplayGroup>();
  for (const [group, credit] of Object.entries(coverage) as Array<[MuscleDisplayGroup, number]>) {
    if (credit >= 1) {
      primary.add(group);
    }
  }
  return primary;
}

function hasMuscleOverlap(a: Set<MuscleDisplayGroup>, b: Set<MuscleDisplayGroup>): boolean {
  for (const m of a) {
    if (b.has(m)) return true;
  }
  return false;
}

/**
 * Moves an occurrence to a new localDate/localTime, resolving 48h same-muscle collisions
 * without ever doubling volume onto a single day.
 */
export function rescheduleOccurrence(
  weekPlan: WeekPlan,
  occurrenceId: string,
  targetLocalDate: string,
  profile: UserProfile,
  safety: SafetyDecision,
  targetLocalTime?: string,
): RescheduleResult {
  const occurrences = weekPlan.occurrences.map((o) => ({
    ...o,
    blocks: o.blocks.map((b) => ({ ...b })),
  }));
  const targetIdx = occurrences.findIndex((o) => o.id === occurrenceId);
  if (targetIdx === -1) {
    return {
      weekPlan,
      movedOccurrenceId: occurrenceId,
      collisionResolved: false,
      adjustedOccurrenceIds: [],
      advisories: [],
    };
  }

  const moved = occurrences[targetIdx]!;
  moved.localDate = targetLocalDate;
  if (targetLocalTime !== undefined) {
    moved.localTime = targetLocalTime;
  }
  moved.state = 'rescheduled';

  const movedMuscles = getPrimaryResistanceMuscles(moved);
  const adjustedIds: string[] = [moved.id];
  const advisories: string[] = [];
  let collisionResolved = false;

  if (movedMuscles.size > 0) {
    // Check for same-day or adjacent-day (<48h) resistance collisions
    for (const other of occurrences) {
      if (other.id === moved.id) continue;
      const dayGap = Math.abs(diffLocalDays(moved.localDate, other.localDate));
      if (dayGap > 1) continue;

      const otherMuscles = getPrimaryResistanceMuscles(other);
      if (!hasMuscleOverlap(movedMuscles, otherMuscles)) continue;

      collisionResolved = true;
      // Find earliest conflict-free date after moved.localDate (>=2 days gap) within the week
      const candidateDates = [
        addLocalDays(moved.localDate, 2),
        addLocalDays(moved.localDate, 3),
        addLocalDays(moved.localDate, -2),
      ];
      let shifted = false;
      for (const cand of candidateDates) {
        const weekOffset = diffLocalDays(weekPlan.weekStartDate, cand);
        if (weekOffset < 0 || weekOffset > 6) continue;
        const conflictsWithAny = occurrences.some((occ) => {
          if (occ.id === other.id) return false;
          const gap = Math.abs(diffLocalDays(cand, occ.localDate));
          if (gap > 1) return false;
          return hasMuscleOverlap(otherMuscles, getPrimaryResistanceMuscles(occ));
        });
        if (!conflictsWithAny) {
          other.localDate = cand;
          other.state = 'rescheduled';
          adjustedIds.push(other.id);
          advisories.push(
            `Shifted ${other.id} to ${cand} to preserve 48h muscle recovery without doubling volume.`,
          );
          shifted = true;
          break;
        }
      }

      if (!shifted) {
        // Convert colliding session to gentle Z2 aerobic / mobility recovery so volume is never doubled
        const cardioVariant = selectSafeVariant('cardio_cyclic', profile, safety) ?? getVariantById('cd_flat_walk')!;
        const mobVariant = selectSafeVariant('mobility', profile, safety) ?? getVariantById('mb_seated_cat_cow')!;
        other.blocks = [
          {
            id: `${other.id}_recovery_walk`,
            phase: 'main',
            structure: { type: 'continuous', durationSec: Math.min(1200, other.durationCapSec) },
            curve: { shape: 'flat', startZone: 2, peakZone: 2, endZone: 1 },
            intensityTarget: zoneToIntensityTarget(2),
            optional: false,
            stations: [{ variantId: cardioVariant.id, dose: { seconds: Math.min(1200, other.durationCapSec) } }],
          },
          {
            id: `${other.id}_recovery_mob`,
            phase: 'cooldown',
            structure: { type: 'continuous', durationSec: 180 },
            curve: { shape: 'flat', startZone: 1, peakZone: 1, endZone: 1 },
            intensityTarget: zoneToIntensityTarget(1),
            optional: false,
            stations: [{ variantId: mobVariant.id, dose: { seconds: 180 } }],
          },
        ];
        other.compiledSegments = compileSessionTimeline(other);
        adjustedIds.push(other.id);
        advisories.push(
          `Converted ${other.id} to gentle Z2 recovery to preserve 48h same-muscle recovery without doubling volume.`,
        );
      }
    }
  }

  const bedtimeNudge = checkBedtimeNudge(moved, profile, safety);
  if (bedtimeNudge) {
    advisories.push(bedtimeNudge.message);
  }

  moved.compiledSegments = compileSessionTimeline(moved);

  return {
    weekPlan: {
      ...weekPlan,
      occurrences,
    },
    movedOccurrenceId: moved.id,
    collisionResolved,
    adjustedOccurrenceIds: adjustedIds,
    advisories,
  };
}

// ==================== 7. L3 / CUSTOM EDIT INVARIANT ENFORCEMENT ====================

/**
 * Enforces identical safety and duration invariants on any custom or L3-edited occurrence.
 * Prevents beginners from accidentally generating maximal Z5 sprints, high-impact moves
 * above maxImpactTier, or floor transitions when restricted.
 */
export function validateAndSanitizeOccurrence(
  occurrence: ScheduledOccurrence,
  profile: UserProfile,
  safety: SafetyDecision,
): ValidationResult {
  const modifications: string[] = [];
  const advisories: string[] = [];
  const constraints = buildSafetyConstraints(profile, safety);

  // Automatic maximal sprints (Z5) require T3+ AND eligible state
  const sprintAllowed = safety.state === 'eligible' && profile.capacityTier >= 3 && safety.maxZone >= 5;
  const effectiveMaxZone: Zone = sprintAllowed ? safety.maxZone : (Math.min(safety.maxZone, 4) as Zone);

  const sanitizedBlocks: SessionBlock[] = occurrence.blocks.map((block) => {
    let targetZone = block.intensityTarget.zone;
    if (targetZone > effectiveMaxZone) {
      modifications.push(
        `Clamped block ${block.id} intensity from Z${targetZone} to Z${effectiveMaxZone} per safety ceiling.`,
      );
      targetZone = effectiveMaxZone;
    }

    const sanitizedStations = block.stations.map((station) => {
      const variant = getVariantById(station.variantId);
      if (!variant) {
        return station;
      }
      if (isVariantAllowed(variant, constraints)) {
        return station;
      }
      const subs = findSafeSubstitutes(variant.id, constraints);
      const fallback =
        subs[0] ??
        selectSafeVariant(variant.pattern, profile, safety) ??
        MOVEMENT_VARIANTS.find((v) => isVariantAllowed(v, constraints));
      if (fallback) {
        modifications.push(
          `Replaced ${variant.name} with ${fallback.name} to enforce impact/posture/joint safety invariants.`,
        );
        return { ...station, variantId: fallback.id };
      }
      return station;
    });

    const sanitizedCurve: IntensityCurve = {
      ...block.curve,
      startZone: block.curve.startZone ? clampZone(block.curve.startZone, effectiveMaxZone) : undefined,
      peakZone: block.curve.peakZone ? clampZone(block.curve.peakZone, effectiveMaxZone) : undefined,
      endZone: block.curve.endZone ? clampZone(block.curve.endZone, effectiveMaxZone) : undefined,
    };

    return {
      ...block,
      curve: sanitizedCurve,
      intensityTarget: zoneToIntensityTarget(targetZone, block.intensityTarget.rirTarget),
      stations: sanitizedStations,
    };
  });

  const fittedBlocks = fitBlocksToDurationCap(sanitizedBlocks, occurrence.durationCapSec);
  if (fittedBlocks.length < sanitizedBlocks.length) {
    modifications.push('Dropped optional blocks to fit duration cap without compressing warmup/cooldown/rest.');
  }

  const updated: ScheduledOccurrence = {
    ...occurrence,
    blocks: fittedBlocks,
  };
  updated.compiledSegments = compileSessionTimeline(updated);

  const bedtimeNudge = checkBedtimeNudge(updated, profile, safety);
  if (bedtimeNudge) {
    advisories.push(bedtimeNudge.message);
  }

  return {
    occurrence: updated,
    modifications,
    advisories,
  };
}

// ==================== 8. SESSION & WEEK PLAN COMPILER ====================

function getPreferredStartTime(profile: UserProfile): string {
  const first = profile.preferredWindows[0] ?? 'morning';
  switch (first) {
    case 'morning':
      return '07:30';
    case 'midday':
      return '12:30';
    case 'afternoon':
      return '17:00';
    case 'evening':
      return '19:00';
    case 'distributed':
      return '08:00';
  }
}

function getDurationCapForFormat(format: UserProfile['sessionFormat']): number {
  switch (format) {
    case 'snacks_5m':
      return 300;
    case 'short_10m':
      return 600;
    case 'standard_30m':
      return 1800;
    case 'extended_60m':
      return 3600;
  }
}

function selectFallbackId(
  pattern: MovementPattern,
  profile: UserProfile,
  safety: SafetyDecision,
  options?: { officeSafeOnly?: boolean; preferSeated?: boolean },
): string {
  const chosen = selectSafeVariant(pattern, profile, safety, options);
  if (chosen) return chosen.id;
  // Safe universal fallback
  if (pattern === 'cardio_cyclic') return 'cd_seated_march';
  if (pattern === 'mobility') return 'mb_seated_cat_cow';
  if (pattern === 'pull_h' || pattern === 'pull_v') return 'pl_standing_w_squeeze';
  if (pattern === 'push_h' || pattern === 'push_v') return 'ph_wall_pushup';
  if (pattern === 'hinge') return 'hg_wall_tap';
  if (pattern === 'core_anti_ext' || pattern === 'core_anti_rot' || pattern === 'core_anti_lat') {
    return 'ca_wall_plank';
  }
  return 'sq_chair_sit_to_stand';
}

function makeWarmupBlock(
  id: string,
  durationSec: number,
  profile: UserProfile,
  safety: SafetyDecision,
  officeSafeOnly = false,
): SessionBlock {
  const mobId = selectFallbackId('mobility', profile, safety, { officeSafeOnly });
  return {
    id,
    phase: 'warmup',
    structure: { type: 'continuous', durationSec },
    curve: { shape: 'ramp_up', startZone: 1, peakZone: clampZone(2, safety.maxZone), endZone: clampZone(2, safety.maxZone) },
    intensityTarget: zoneToIntensityTarget(1),
    optional: false,
    stations: [{ variantId: mobId, dose: { seconds: durationSec } }],
  };
}

function makeCooldownBlock(
  id: string,
  durationSec: number,
  profile: UserProfile,
  safety: SafetyDecision,
): SessionBlock {
  const usePursedLip = profile.capacityTier <= 1 || profile.weightKg >= 100 || safety.state === 'restricted';
  const variantId = usePursedLip
    ? 'mb_pursed_lip_breathing'
    : selectFallbackId('mobility', profile, safety, { preferSeated: true });
  return {
    id,
    phase: 'cooldown',
    structure: { type: 'continuous', durationSec },
    curve: { shape: 'flat', startZone: 1, peakZone: 1, endZone: 1 },
    intensityTarget: zoneToIntensityTarget(1),
    optional: false,
    stations: [{ variantId, dose: { seconds: durationSec } }],
  };
}

function makeBalanceBlockIfSenior(
  id: string,
  profile: UserProfile,
  safety: SafetyDecision,
): SessionBlock | null {
  if (profile.ageYears < 65) return null;
  const constraints = buildSafetyConstraints(profile, safety);
  const balanceId =
    BALANCE_VARIANT_IDS.find((vid) => {
      const v = getVariantById(vid);
      return v !== undefined && isVariantAllowed(v, constraints);
    }) ?? 'mb_tandem_stance';
  return {
    id,
    phase: 'mobility',
    structure: { type: 'continuous', durationSec: 180 },
    curve: { shape: 'flat', startZone: 1, peakZone: 1, endZone: 1 },
    intensityTarget: zoneToIntensityTarget(1),
    optional: false,
    stations: [{ variantId: balanceId, dose: { seconds: 30 }, perSide: true }],
  };
}

function buildPersonaAStructuredBlocks(
  dayKey: string,
  profile: UserProfile,
  safety: SafetyDecision,
  morningBonusSec: number,
): SessionBlock[] {
  const preferSeated = profile.capacityTier === 0;
  const cardioId = selectFallbackId('cardio_cyclic', profile, safety, { preferSeated });
  const squatId = selectFallbackId('squat', profile, safety, { preferSeated });
  const pushId = selectFallbackId('push_h', profile, safety);
  const pullId = selectFallbackId('pull_h', profile, safety);

  const burstZone = clampZone(profile.capacityTier === 0 ? 2 : 3, safety.maxZone);

  const blocks: SessionBlock[] = [
    makeWarmupBlock(`${dayKey}_wu`, 240 + morningBonusSec, profile, safety),
    {
      id: `${dayKey}_bursts`,
      phase: 'main',
      structure: {
        type: 'intervals',
        workSec: 20,
        restSec: 40,
        rounds: 8,
        includeLastRest: true,
        restZone: 1,
        extendableRest: true,
      },
      curve: { shape: 'ramp_up', startZone: 1, peakZone: burstZone, endZone: 2 },
      intensityTarget: zoneToIntensityTarget(burstZone),
      optional: false,
      stations: [{ variantId: cardioId, dose: { seconds: 20 } }],
    },
    {
      id: `${dayKey}_strength`,
      phase: 'main',
      structure: { type: 'straight_sets', sets: 2, restSec: 75 },
      curve: { shape: 'flat', startZone: 2, peakZone: 2, endZone: 2 },
      intensityTarget: zoneToIntensityTarget(clampZone(2, safety.maxZone), 3),
      optional: false,
      stations: [
        { variantId: squatId, dose: { repRange: [8, 10] } },
        { variantId: pushId, dose: { repRange: [8, 10] } },
        { variantId: pullId, dose: { repRange: [10, 12] } },
      ],
    },
    makeCooldownBlock(`${dayKey}_cd`, 180, profile, safety),
  ];

  const balance = makeBalanceBlockIfSenior(`${dayKey}_bal`, profile, safety);
  if (balance) {
    blocks.splice(blocks.length - 1, 0, balance);
  }
  return blocks;
}

function buildEasyCardioBlocks(
  dayKey: string,
  durationSec: number,
  profile: UserProfile,
  safety: SafetyDecision,
): SessionBlock[] {
  const preferSeated = profile.capacityTier === 0;
  const cardioId = selectFallbackId('cardio_cyclic', profile, safety, { preferSeated });
  const warmupSec = Math.min(180, Math.floor(durationSec * 0.15));
  const cooldownSec = Math.min(180, Math.floor(durationSec * 0.15));
  const mainSec = Math.max(180, durationSec - warmupSec - cooldownSec);

  return [
    makeWarmupBlock(`${dayKey}_wu`, warmupSec, profile, safety),
    {
      id: `${dayKey}_z2`,
      phase: 'main',
      structure: { type: 'continuous', durationSec: mainSec },
      curve: { shape: 'flat', startZone: 2, peakZone: clampZone(2, safety.maxZone), endZone: 1 },
      intensityTarget: zoneToIntensityTarget(clampZone(2, safety.maxZone)),
      optional: false,
      stations: [{ variantId: cardioId, dose: { seconds: mainSec } }],
    },
    makeCooldownBlock(`${dayKey}_cd`, cooldownSec, profile, safety),
  ];
}

function buildFullBodyStrengthBlocks(
  dayKey: string,
  profile: UserProfile,
  safety: SafetyDecision,
  durationCapSec: number,
  morningBonusSec: number,
): SessionBlock[] {
  const is60m = durationCapSec >= 3000;
  const is10m = durationCapSec <= 660;
  const isHypertrophy = profile.goalPrimary === 'hypertrophy';
  const isStrength = profile.goalPrimary === 'strength';

  const squatId = selectFallbackId('squat', profile, safety);
  const hingeId = selectFallbackId('hinge', profile, safety);
  const pushId = selectFallbackId('push_h', profile, safety);
  const pullId = selectFallbackId('pull_h', profile, safety);
  const coreId = selectFallbackId('core_anti_ext', profile, safety);
  const cardioId = selectFallbackId('cardio_cyclic', profile, safety);

  if (is10m) {
    const mainZone = clampZone(profile.capacityTier >= 2 ? 3 : 2, safety.maxZone);
    return [
      makeWarmupBlock(`${dayKey}_wu`, 90, profile, safety),
      {
        id: `${dayKey}_emom`,
        phase: 'main',
        structure: { type: 'emom', intervalSec: 60, rounds: 7, minRestSec: 20 },
        curve: { shape: 'ramp_up', startZone: 2, peakZone: mainZone, endZone: mainZone },
        intensityTarget: zoneToIntensityTarget(mainZone, 2),
        optional: false,
        stations: [
          { variantId: squatId, dose: { reps: 10 } },
          { variantId: pushId, dose: { reps: 10 } },
          { variantId: pullId, dose: { reps: 10 } },
        ],
      },
      makeCooldownBlock(`${dayKey}_cd`, 90, profile, safety),
    ];
  }

  const warmupSec = (is60m ? 480 : 240) + (profile.ageYears >= 60 ? 120 : 0) + morningBonusSec;
  const cooldownSec = is60m ? 360 : 180;
  const sets = is60m ? 4 : 3;
  const restSec = isStrength ? 120 : 60;
  let repRange: [number, number] = [8, 12];
  let rir = 2;
  if (isStrength) {
    repRange = [4, 6];
    rir = 2;
  } else if (isHypertrophy) {
    repRange = [8, 12];
    rir = 1;
  }
  const mainZone = clampZone(profile.capacityTier >= 2 ? 3 : 2, safety.maxZone);

  const blocks: SessionBlock[] = [
    makeWarmupBlock(`${dayKey}_wu`, warmupSec, profile, safety),
    {
      id: `${dayKey}_ss1`,
      phase: 'main',
      structure: { type: 'superset', sets, restSec },
      curve: { shape: 'taper_down', startZone: mainZone, peakZone: mainZone, endZone: 2 },
      intensityTarget: zoneToIntensityTarget(mainZone, rir),
      optional: false,
      stations: [
        { variantId: squatId, dose: { repRange } },
        { variantId: pullId, dose: { repRange } },
      ],
    },
    {
      id: `${dayKey}_ss2`,
      phase: 'main',
      structure: { type: 'superset', sets, restSec },
      curve: { shape: 'flat', startZone: mainZone, peakZone: mainZone, endZone: 2 },
      intensityTarget: zoneToIntensityTarget(mainZone, rir),
      optional: false,
      stations: [
        { variantId: hingeId, dose: { repRange } },
        { variantId: pushId, dose: { repRange } },
      ],
    },
    {
      id: `${dayKey}_core`,
      phase: 'main',
      structure: { type: 'straight_sets', sets: 2, restSec: 45 },
      curve: { shape: 'flat', startZone: 2, peakZone: 2, endZone: 2 },
      intensityTarget: zoneToIntensityTarget(clampZone(2, safety.maxZone), 3),
      optional: true,
      stations: [{ variantId: coreId, dose: { seconds: 30 } }],
    },
  ];

  if (profile.capacityTier >= 2 && durationCapSec >= 1800) {
    const finisherZone = clampZone(profile.capacityTier >= 3 ? 4 : 3, safety.maxZone);
    blocks.push({
      id: `${dayKey}_finisher`,
      phase: 'finisher',
      structure: {
        type: 'intervals',
        workSec: 20,
        restSec: 40,
        rounds: 5,
        includeLastRest: false,
        restZone: 1,
        extendableRest: true,
      },
      curve: { shape: 'wave_intervals', startZone: 2, peakZone: finisherZone, endZone: 1 },
      intensityTarget: zoneToIntensityTarget(finisherZone),
      optional: true,
      stations: [{ variantId: cardioId, dose: { seconds: 20 } }],
    });
  }

  const balance = makeBalanceBlockIfSenior(`${dayKey}_bal`, profile, safety);
  if (balance) {
    blocks.push(balance);
  }

  blocks.push(makeCooldownBlock(`${dayKey}_cd`, cooldownSec, profile, safety));
  return blocks;
}

function buildUpperOrLowerBlocks(
  dayKey: string,
  split: 'upper' | 'lower',
  profile: UserProfile,
  safety: SafetyDecision,
  morningBonusSec: number,
): SessionBlock[] {
  const mainZone = clampZone(profile.capacityTier >= 2 ? 3 : 2, safety.maxZone);
  const warmupSec = 420 + morningBonusSec;
  const cooldownSec = 300;
  const sets = profile.goalPrimary === 'hypertrophy' ? 4 : 3;
  const restSec = profile.goalPrimary === 'strength' ? 120 : 75;
  const repRange: [number, number] = profile.goalPrimary === 'strength' ? [4, 6] : [8, 12];

  if (split === 'upper') {
    const pushH = selectFallbackId('push_h', profile, safety);
    const pullH = selectFallbackId('pull_h', profile, safety);
    const pushV = selectFallbackId('push_v', profile, safety);
    const pullV = selectFallbackId('pull_v', profile, safety);
    return [
      makeWarmupBlock(`${dayKey}_wu`, warmupSec, profile, safety),
      {
        id: `${dayKey}_upper_1`,
        phase: 'main',
        structure: { type: 'superset', sets, restSec },
        curve: { shape: 'taper_down', startZone: mainZone, peakZone: mainZone, endZone: 2 },
        intensityTarget: zoneToIntensityTarget(mainZone, 2),
        optional: false,
        stations: [
          { variantId: pushH, dose: { repRange } },
          { variantId: pullH, dose: { repRange } },
        ],
      },
      {
        id: `${dayKey}_upper_2`,
        phase: 'main',
        structure: { type: 'superset', sets: 3, restSec: 60 },
        curve: { shape: 'flat', startZone: mainZone, peakZone: mainZone, endZone: 2 },
        intensityTarget: zoneToIntensityTarget(mainZone, 2),
        optional: true,
        stations: [
          { variantId: pushV, dose: { repRange } },
          { variantId: pullV, dose: { repRange } },
        ],
      },
      makeCooldownBlock(`${dayKey}_cd`, cooldownSec, profile, safety),
    ];
  }

  const squatId = selectFallbackId('squat', profile, safety);
  const hingeId = selectFallbackId('hinge', profile, safety);
  const lungeId = selectFallbackId('lunge', profile, safety);
  const coreId = selectFallbackId('core_anti_ext', profile, safety);
  return [
    makeWarmupBlock(`${dayKey}_wu`, warmupSec, profile, safety),
    {
      id: `${dayKey}_lower_1`,
      phase: 'main',
      structure: { type: 'straight_sets', sets, restSec },
      curve: { shape: 'taper_down', startZone: mainZone, peakZone: mainZone, endZone: 2 },
      intensityTarget: zoneToIntensityTarget(mainZone, 2),
      optional: false,
      stations: [
        { variantId: squatId, dose: { repRange } },
        { variantId: hingeId, dose: { repRange } },
      ],
    },
    {
      id: `${dayKey}_lower_2`,
      phase: 'main',
      structure: { type: 'superset', sets: 3, restSec: 60 },
      curve: { shape: 'flat', startZone: 2, peakZone: mainZone, endZone: 2 },
      intensityTarget: zoneToIntensityTarget(clampZone(2, safety.maxZone), 2),
      optional: true,
      stations: [
        { variantId: lungeId, dose: { repRange: [8, 10] } },
        { variantId: coreId, dose: { seconds: 30 } },
      ],
    },
    makeCooldownBlock(`${dayKey}_cd`, cooldownSec, profile, safety),
  ];
}

function buildMobilityBlocks(
  dayKey: string,
  durationSec: number,
  profile: UserProfile,
  safety: SafetyDecision,
): SessionBlock[] {
  const mob1 = selectFallbackId('mobility', profile, safety, { preferSeated: true });
  const balance = makeBalanceBlockIfSenior(`${dayKey}_bal`, profile, safety);
  const mainSec = Math.max(180, durationSec - (balance ? 300 : 120));
  const blocks: SessionBlock[] = [
    {
      id: `${dayKey}_mob`,
      phase: 'mobility',
      structure: { type: 'continuous', durationSec: mainSec },
      curve: { shape: 'flat', startZone: 1, peakZone: 1, endZone: 1 },
      intensityTarget: zoneToIntensityTarget(1),
      optional: false,
      stations: [{ variantId: mob1, dose: { seconds: mainSec } }],
    },
  ];
  if (balance) {
    blocks.push(balance);
  }
  blocks.push(makeCooldownBlock(`${dayKey}_cd`, 120, profile, safety));
  return blocks;
}

function buildSnackSlotBlocks(
  dayKey: string,
  slotIndex: number,
  profile: UserProfile,
  safety: SafetyDecision,
): SessionBlock[] {
  // Daily volume budget rotation: 0=Mobility+Legs, 1=Upper Push/Pull, 2=Cardio Walk, 3=Hinge+Core, 4=Wind-Down Mobility
  const zone = clampZone(slotIndex === 4 ? 1 : 2, safety.maxZone);
  const wu = makeWarmupBlock(`${dayKey}_wu`, 45, profile, safety, true);
  const cd = makeCooldownBlock(`${dayKey}_cd`, 45, profile, safety);

  if (slotIndex === 0) {
    const squatId = selectFallbackId('squat', profile, safety, { officeSafeOnly: true });
    return [
      wu,
      {
        id: `${dayKey}_legs`,
        phase: 'main',
        structure: { type: 'straight_sets', sets: 2, restSec: 30 },
        curve: { shape: 'flat', startZone: zone, peakZone: zone, endZone: 1 },
        intensityTarget: zoneToIntensityTarget(zone, 3),
        optional: false,
        stations: [{ variantId: squatId, dose: { reps: 10 } }],
      },
      cd,
    ];
  }
  if (slotIndex === 1) {
    const pushId = selectFallbackId('push_h', profile, safety, { officeSafeOnly: true });
    const pullId = selectFallbackId('pull_h', profile, safety, { officeSafeOnly: true });
    return [
      wu,
      {
        id: `${dayKey}_upper`,
        phase: 'main',
        structure: { type: 'superset', sets: 2, restSec: 30 },
        curve: { shape: 'flat', startZone: zone, peakZone: zone, endZone: 1 },
        intensityTarget: zoneToIntensityTarget(zone, 3),
        optional: false,
        stations: [
          { variantId: pushId, dose: { reps: 10 } },
          { variantId: pullId, dose: { reps: 10 } },
        ],
      },
      cd,
    ];
  }
  if (slotIndex === 2) {
    const cardioId = selectFallbackId('cardio_cyclic', profile, safety, { officeSafeOnly: true });
    return [
      wu,
      {
        id: `${dayKey}_walk`,
        phase: 'main',
        structure: { type: 'continuous', durationSec: 210 },
        curve: { shape: 'flat', startZone: zone, peakZone: zone, endZone: 1 },
        intensityTarget: zoneToIntensityTarget(zone),
        optional: false,
        stations: [{ variantId: cardioId, dose: { seconds: 210 } }],
      },
      cd,
    ];
  }
  if (slotIndex === 3) {
    const hingeId = selectFallbackId('hinge', profile, safety, { officeSafeOnly: true });
    const coreId = selectFallbackId('core_anti_ext', profile, safety, { officeSafeOnly: true });
    return [
      wu,
      {
        id: `${dayKey}_hinge_core`,
        phase: 'main',
        structure: { type: 'superset', sets: 2, restSec: 30 },
        curve: { shape: 'flat', startZone: zone, peakZone: zone, endZone: 1 },
        intensityTarget: zoneToIntensityTarget(zone, 3),
        optional: false,
        stations: [
          { variantId: hingeId, dose: { reps: 10 } },
          { variantId: coreId, dose: { seconds: 20 } },
        ],
      },
      cd,
    ];
  }

  // Slot 4 (20:00 evening wind-down): always Z1 mobility
  const mobId = selectFallbackId('mobility', profile, safety, { officeSafeOnly: true, preferSeated: true });
  return [
    {
      id: `${dayKey}_winddown`,
      phase: 'mobility',
      structure: { type: 'continuous', durationSec: 240 },
      curve: { shape: 'flat', startZone: 1, peakZone: 1, endZone: 1 },
      intensityTarget: zoneToIntensityTarget(1),
      optional: false,
      stations: [{ variantId: mobId, dose: { seconds: 240 } }],
    },
    makeCooldownBlock(`${dayKey}_cd`, 60, profile, safety),
  ];
}

function resolveTemplateId(profile: UserProfile): string {
  if (profile.sessionFormat === 'snacks_5m') return 'persona_b_snacks_5m';
  if (profile.sessionFormat === 'short_10m') return 'persona_c_short_10m';
  if (profile.goalPrimary === 'mobility' || profile.ageYears >= 65) return 'persona_f_mobility_senior';
  if (profile.capacityTier <= 1) return 'persona_a_stamina_stabilizer';
  if (profile.sessionFormat === 'extended_60m' && profile.capacityTier >= 3) {
    return 'persona_e_extended_60m';
  }
  if (profile.goalPrimary === 'strength' || profile.goalPrimary === 'hypertrophy') {
    return `persona_f_${profile.goalPrimary}`;
  }
  return 'persona_d_get_in_shape_30m';
}

function resolveTargetAerobicMinutes(profile: UserProfile): number {
  if (profile.capacityTier === 0) return 60;
  if (profile.capacityTier === 1) return 90;
  if (profile.capacityTier === 2) return 150;
  return 180;
}

export function compileWeekPlan(
  profile: UserProfile,
  safety: SafetyDecision,
  weekStartDate: string,
  options?: CompileWeekOptions,
): WeekPlan {
  const generatedAt = options?.generatedAt ?? new Date().toISOString();
  const isCalibrationWeek = options?.isCalibrationWeek ?? (options?.weekNumber === undefined || options.weekNumber === 1);

  if (!canGenerateWorkout(safety)) {
    return {
      id: `wp_${profile.id}_${weekStartDate}`,
      userId: profile.id,
      weekStartDate,
      timezone: profile.timezone,
      templateId: 'none_safety_gated',
      templateVersion: COMPILER_VERSION,
      safetyPolicyVersion: safety.policyVersion,
      isCalibrationWeek,
      targetActiveAerobicMin: 0,
      occurrences: [],
      uncoveredMovementGaps: [],
      generatedAt,
    };
  }

  const templateId = resolveTemplateId(profile);
  const uncoveredMovementGaps = detectUncoveredMovementGaps(profile, safety);
  const durationCapSec = getDurationCapForFormat(profile.sessionFormat);
  const defaultLocalTime = getPreferredStartTime(profile);
  const isMorning = profile.preferredWindows.includes('morning');
  const morningBonusSec = isMorning && durationCapSec >= 1800 ? 180 : 0;
  const occurrences: ScheduledOccurrence[] = [];

  if (profile.sessionFormat === 'snacks_5m') {
    const activeDays = Math.max(1, Math.min(7, profile.daysPerWeek));
    const slotsPerDay = options?.snackSlotsPerDay ?? 4;
    for (let dayOffset = 0; dayOffset < activeDays; dayOffset += 1) {
      const localDate = addLocalDays(weekStartDate, dayOffset);
      const slots = scheduleSnackSlots(localDate, profile.timezone, slotsPerDay, options?.customSnackTimes);
      const slotGroupId = `snacks_${profile.id}_${localDate}`;

      slots.forEach((slot, slotIdx) => {
        const occId = `occ_${profile.id}_${slot.localDate}_s${slotIdx + 1}`;
        const rawBlocks = buildSnackSlotBlocks(occId, slotIdx, profile, safety);
        const fitted = fitBlocksToDurationCap(rawBlocks, durationCapSec);
        const occ: ScheduledOccurrence = {
          id: occId,
          userId: profile.id,
          templateVersion: COMPILER_VERSION,
          localDate: slot.localDate,
          localTime: slot.localTime,
          timezone: profile.timezone,
          slotGroupId,
          durationCapSec,
          curvePreset: 'flat',
          blocks: fitted,
          state: 'planned',
        };
        occ.compiledSegments = compileSessionTimeline(occ);
        occurrences.push(occ);
      });
    }
  } else {
    // Enforce >=2 rest days/wk for T0-T1 and 65+, >=1 rest day/wk for everyone else
    const maxTrainingDays = profile.capacityTier <= 1 || profile.ageYears >= 65 ? 5 : 6;
    const trainingDays = Math.max(1, Math.min(maxTrainingDays, profile.daysPerWeek));

    // Spread training days across Mon..Sun (offsets 0..6) avoiding >2 consecutive hard days
    const dayPatterns: Record<number, number[]> = {
      1: [0],
      2: [0, 3],
      3: [0, 2, 4],
      4: [0, 1, 3, 4],
      5: [0, 1, 2, 4, 5],
      6: [0, 1, 2, 3, 4, 5],
    };
    const offsets = dayPatterns[trainingDays] ?? [0, 2, 4];
    const useUpperLower =
      (profile.sessionFormat === 'extended_60m' ||
        profile.goalPrimary === 'strength' ||
        profile.goalPrimary === 'hypertrophy') &&
      profile.capacityTier >= 2 &&
      trainingDays >= 4;

    offsets.forEach((dayOffset, idx) => {
      const localDate = addLocalDays(weekStartDate, dayOffset);
      const occId = `occ_${profile.id}_${localDate}`;
      let rawBlocks: SessionBlock[];
      let curvePreset: CurveShape;

      if (profile.goalPrimary === 'mobility') {
        rawBlocks = buildMobilityBlocks(occId, durationCapSec, profile, safety);
        curvePreset = 'flat';
      } else if (profile.capacityTier <= 1) {
        // Persona A: 3 structured (idx 0, 2, 4) + 2 easy cardio (idx 1, 3)
        if (idx % 2 === 0) {
          rawBlocks = buildPersonaAStructuredBlocks(occId, profile, safety, morningBonusSec);
          curvePreset = 'ramp_up';
        } else {
          rawBlocks = buildEasyCardioBlocks(occId, Math.min(durationCapSec, 1200), profile, safety);
          curvePreset = 'flat';
        }
      } else if (useUpperLower) {
        if (idx === 0 || idx === 3) {
          rawBlocks = buildUpperOrLowerBlocks(occId, 'upper', profile, safety, morningBonusSec);
          curvePreset = 'taper_down';
        } else if (idx === 1 || idx === 4) {
          rawBlocks = buildUpperOrLowerBlocks(occId, 'lower', profile, safety, morningBonusSec);
          curvePreset = 'taper_down';
        } else {
          rawBlocks = buildEasyCardioBlocks(occId, Math.min(durationCapSec, 2700), profile, safety);
          curvePreset = 'flat';
        }
      } else {
        // Full-body 3x/wk (idx 0, 2, 4) + cardio/recovery on alternate days (idx 1, 3)
        if (idx % 2 === 0 || trainingDays <= 3) {
          rawBlocks = buildFullBodyStrengthBlocks(occId, profile, safety, durationCapSec, morningBonusSec);
          curvePreset = isMorning ? 'ramp_up' : 'taper_down';
        } else {
          rawBlocks = buildEasyCardioBlocks(occId, Math.min(durationCapSec, 1800), profile, safety);
          curvePreset = 'flat';
        }
      }

      const calibrated = isCalibrationWeek ? scaleBlocksForCalibration(rawBlocks, 0.65) : rawBlocks;
      const fitted = fitBlocksToDurationCap(calibrated, durationCapSec);

      const occ: ScheduledOccurrence = {
        id: occId,
        userId: profile.id,
        templateVersion: COMPILER_VERSION,
        localDate,
        localTime: defaultLocalTime,
        timezone: profile.timezone,
        durationCapSec,
        curvePreset,
        blocks: fitted,
        state: 'planned',
      };
      occ.compiledSegments = compileSessionTimeline(occ);
      occurrences.push(occ);
    });
  }

  return {
    id: `wp_${profile.id}_${weekStartDate}`,
    userId: profile.id,
    weekStartDate,
    timezone: profile.timezone,
    templateId,
    templateVersion: COMPILER_VERSION,
    safetyPolicyVersion: safety.policyVersion,
    isCalibrationWeek,
    targetActiveAerobicMin: resolveTargetAerobicMinutes(profile),
    occurrences,
    uncoveredMovementGaps,
    generatedAt,
  };
}
