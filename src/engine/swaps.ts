import {
  findSafeSubstitutes,
  getLateralSwaps,
  getRegressions,
  getVariantById,
  isVariantAllowed,
} from '../data/catalog';
import type {
  MovementPattern,
  MovementVariant,
  SafetyDecision,
  ScheduledOccurrence,
  SessionBlock,
  UserProfile,
  Zone,
} from '../domain/types';
import {
  buildSafetyConstraints,
  checkBedtimeNudge,
  clampZone,
  compileSessionTimeline,
  fitBlocksToDurationCap,
  selectSafeVariant,
  zoneToIntensityTarget,
} from './compiler';

export type SwapChip =
  | { kind: 'duration'; targetMinutes: 5 | 10 | 30 | 60 }
  | { kind: 'feel'; level: 'easy' | 'steady' | 'push' }
  | { kind: 'equipment'; equipment: string[] }
  | { kind: 'focus'; focus: 'full' | 'upper' | 'lower' | 'cardio' | 'mobility' };

export type VariantSwapReason =
  | 'joint_pain'
  | 'too_hard'
  | 'no_equipment'
  | 'prefer_seated'
  | 'dislike';

const SWAP_REASON_NOTES: Record<VariantSwapReason, string> = {
  joint_pain: 'Easier on your joints',
  too_hard: 'A gentler option',
  no_equipment: 'No equipment needed',
  prefer_seated: 'Done seated',
  dislike: 'Swapped for variety',
};

export interface SwapProvenance {
  id: string;
  appliedAt: string;
  reason: string;
  summary: string;
  reversible: true;
}

export interface SwapResult {
  occurrence: ScheduledOccurrence;
  previousOccurrence: ScheduledOccurrence;
  provenance: SwapProvenance;
  advisories: string[];
}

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

function pickSafePatternId(
  pattern: MovementPattern,
  profile: UserProfile,
  safety: SafetyDecision,
  overrideEquipment?: readonly string[],
): string {
  const chosen = selectSafeVariant(pattern, profile, safety, { overrideEquipment });
  if (chosen) return chosen.id;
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

function applyDurationChip(
  occ: ScheduledOccurrence,
  targetMinutes: 5 | 10 | 30 | 60,
): { occurrence: ScheduledOccurrence; summary: string } {
  const targetSec = targetMinutes * 60;
  let blocks = occ.blocks.map((b) => ({ ...b, structure: { ...b.structure } }));

  if (targetSec < occ.durationCapSec) {
    // Shortening invariant: drop optional blocks first, then reduce rounds/sets; NEVER compress warmup/cooldown/rest
    blocks = fitBlocksToDurationCap(blocks, targetSec);
  } else if (targetSec > occ.durationCapSec) {
    // Lengthening: safely expand main block sets/rounds/duration without raising intensity
    const factor = targetSec / Math.max(300, occ.durationCapSec);
    blocks = blocks.map((block) => {
      if (block.phase !== 'main') return block;
      const s = block.structure;
      if (s.type === 'continuous') {
        return {
          ...block,
          structure: { ...s, durationSec: Math.min(2400, Math.round((s.durationSec * factor) / 60) * 60) },
        };
      }
      if (s.type === 'intervals') {
        return {
          ...block,
          structure: { ...s, rounds: Math.min(16, Math.max(s.rounds, Math.round(s.rounds * factor))) },
        };
      }
      if (s.type === 'straight_sets' || s.type === 'superset') {
        return {
          ...block,
          structure: { ...s, sets: Math.min(5, Math.max(s.sets, Math.round(s.sets * factor))) },
        };
      }
      if (s.type === 'emom') {
        return {
          ...block,
          structure: { ...s, rounds: Math.min(20, Math.max(s.rounds, Math.round(s.rounds * factor))) },
        };
      }
      return block;
    });
    blocks = fitBlocksToDurationCap(blocks, targetSec);
  }

  const updated: ScheduledOccurrence = {
    ...occ,
    durationCapSec: targetSec,
    blocks,
  };
  updated.compiledSegments = compileSessionTimeline(updated);
  return {
    occurrence: updated,
    summary: `Adjusted session duration to ${targetMinutes} min while preserving warmup, cooldown, and rest intervals.`,
  };
}

function applyFeelChip(
  occ: ScheduledOccurrence,
  level: 'easy' | 'steady' | 'push',
  profile: UserProfile,
  safety: SafetyDecision,
): { occurrence: ScheduledOccurrence; summary: string } {
  // Never unlock Z5 sprints for beginners via a feel chip
  const maxAllowedZone: Zone =
    safety.state === 'eligible' && profile.capacityTier >= 3 && safety.maxZone >= 5
      ? 5
      : (Math.min(safety.maxZone, 4) as Zone);

  const blocks = occ.blocks.map((block) => {
    if (block.phase === 'warmup' || block.phase === 'cooldown' || block.phase === 'mobility') {
      return block;
    }
    let nextZone: Zone;
    if (level === 'easy') {
      nextZone = clampZone(block.intensityTarget.zone - 1, maxAllowedZone);
    } else if (level === 'steady') {
      nextZone = clampZone(2, maxAllowedZone);
    } else {
      nextZone = clampZone(block.intensityTarget.zone + 1, maxAllowedZone);
    }
    return {
      ...block,
      intensityTarget: zoneToIntensityTarget(nextZone, block.intensityTarget.rirTarget),
    };
  });

  const updated: ScheduledOccurrence = {
    ...occ,
    blocks,
  };
  updated.compiledSegments = compileSessionTimeline(updated);
  return {
    occurrence: updated,
    summary: `Updated session effort feel to "${level}" within safety ceiling (max Z${maxAllowedZone}).`,
  };
}

function applyEquipmentChip(
  occ: ScheduledOccurrence,
  equipment: string[],
  profile: UserProfile,
  safety: SafetyDecision,
): { occurrence: ScheduledOccurrence; summary: string } {
  const constraints = buildSafetyConstraints(profile, safety, equipment);

  const blocks = occ.blocks.map((block) => {
    const stations = block.stations.map((station) => {
      const current = getVariantById(station.variantId);
      if (!current) return station;

      const subs = findSafeSubstitutes(current.id, constraints);
      const preferred = selectSafeVariant(current.pattern, profile, safety, {
        overrideEquipment: equipment,
      });

      // Never raise impact or difficulty above the original when swapping equipment
      if (
        preferred &&
        preferred.impactTier <= current.impactTier &&
        preferred.difficultyScore <= current.difficultyScore
      ) {
        return { ...station, variantId: preferred.id };
      }
      if (subs[0]) {
        return { ...station, variantId: subs[0].id };
      }
      if (isVariantAllowed(current, constraints)) {
        return station;
      }
      const fallbackId = pickSafePatternId(current.pattern, profile, safety, equipment);
      return { ...station, variantId: fallbackId };
    });

    return { ...block, stations };
  });

  const updated: ScheduledOccurrence = {
    ...occ,
    blocks,
  };
  updated.compiledSegments = compileSessionTimeline(updated);
  return {
    occurrence: updated,
    summary: `Adapted exercises for equipment [${equipment.length > 0 ? equipment.join(', ') : 'bodyweight only'}] without raising impact or skill.`,
  };
}

function applyFocusChip(
  occ: ScheduledOccurrence,
  focus: 'full' | 'upper' | 'lower' | 'cardio' | 'mobility',
  profile: UserProfile,
  safety: SafetyDecision,
): { occurrence: ScheduledOccurrence; summary: string } {
  const warmup = occ.blocks.find((b) => b.phase === 'warmup');
  const cooldown = occ.blocks.find((b) => b.phase === 'cooldown');
  const mainZone = clampZone(focus === 'mobility' ? 1 : 2, safety.maxZone);
  const mainBlocks: SessionBlock[] = [];

  if (focus === 'mobility') {
    const mobId = pickSafePatternId('mobility', profile, safety);
    mainBlocks.push({
      id: `${occ.id}_focus_mob`,
      phase: 'mobility',
      structure: { type: 'continuous', durationSec: Math.max(180, occ.durationCapSec - 300) },
      curve: { shape: 'flat', startZone: 1, peakZone: 1, endZone: 1 },
      intensityTarget: zoneToIntensityTarget(1),
      optional: false,
      stations: [{ variantId: mobId, dose: { seconds: Math.max(180, occ.durationCapSec - 300) } }],
    });
  } else if (focus === 'cardio') {
    const cardioId = pickSafePatternId('cardio_cyclic', profile, safety);
    const dur = Math.max(180, occ.durationCapSec - (warmup ? 180 : 0) - (cooldown ? 180 : 0));
    mainBlocks.push({
      id: `${occ.id}_focus_cardio`,
      phase: 'main',
      structure: { type: 'continuous', durationSec: dur },
      curve: { shape: 'flat', startZone: mainZone, peakZone: mainZone, endZone: 1 },
      intensityTarget: zoneToIntensityTarget(mainZone),
      optional: false,
      stations: [{ variantId: cardioId, dose: { seconds: dur } }],
    });
  } else if (focus === 'upper') {
    const pushId = pickSafePatternId('push_h', profile, safety);
    const pullId = pickSafePatternId('pull_h', profile, safety);
    mainBlocks.push({
      id: `${occ.id}_focus_upper`,
      phase: 'main',
      structure: { type: 'superset', sets: 3, restSec: 60 },
      curve: { shape: 'flat', startZone: mainZone, peakZone: mainZone, endZone: 2 },
      intensityTarget: zoneToIntensityTarget(mainZone, 2),
      optional: false,
      stations: [
        { variantId: pushId, dose: { repRange: [8, 12] } },
        { variantId: pullId, dose: { repRange: [8, 12] } },
      ],
    });
  } else if (focus === 'lower') {
    const squatId = pickSafePatternId('squat', profile, safety);
    const hingeId = pickSafePatternId('hinge', profile, safety);
    mainBlocks.push({
      id: `${occ.id}_focus_lower`,
      phase: 'main',
      structure: { type: 'superset', sets: 3, restSec: 60 },
      curve: { shape: 'flat', startZone: mainZone, peakZone: mainZone, endZone: 2 },
      intensityTarget: zoneToIntensityTarget(mainZone, 2),
      optional: false,
      stations: [
        { variantId: squatId, dose: { repRange: [8, 12] } },
        { variantId: hingeId, dose: { repRange: [8, 12] } },
      ],
    });
  } else {
    const squatId = pickSafePatternId('squat', profile, safety);
    const pushId = pickSafePatternId('push_h', profile, safety);
    const pullId = pickSafePatternId('pull_h', profile, safety);
    mainBlocks.push({
      id: `${occ.id}_focus_full`,
      phase: 'main',
      structure: { type: 'straight_sets', sets: 2, restSec: 60 },
      curve: { shape: 'flat', startZone: mainZone, peakZone: mainZone, endZone: 2 },
      intensityTarget: zoneToIntensityTarget(mainZone, 2),
      optional: false,
      stations: [
        { variantId: squatId, dose: { repRange: [8, 12] } },
        { variantId: pushId, dose: { repRange: [8, 12] } },
        { variantId: pullId, dose: { repRange: [8, 12] } },
      ],
    });
  }

  const assembled: SessionBlock[] = [
    ...(warmup ? [warmup] : []),
    ...mainBlocks,
    ...(cooldown ? [cooldown] : []),
  ];
  const fitted = fitBlocksToDurationCap(assembled, occ.durationCapSec);

  const updated: ScheduledOccurrence = {
    ...occ,
    blocks: fitted,
  };
  updated.compiledSegments = compileSessionTimeline(updated);
  return {
    occurrence: updated,
    summary: `Swapped session focus to "${focus}" while preserving warmup, cooldown, and safety ceilings.`,
  };
}

export function applySwapChip(
  occurrence: ScheduledOccurrence,
  chip: SwapChip,
  profile: UserProfile,
  safety: SafetyDecision,
): SwapResult {
  const previousOccurrence = cloneOccurrence(occurrence);
  const working = cloneOccurrence(occurrence);

  let result: { occurrence: ScheduledOccurrence; summary: string };
  switch (chip.kind) {
    case 'duration':
      result = applyDurationChip(working, chip.targetMinutes);
      break;
    case 'feel':
      result = applyFeelChip(working, chip.level, profile, safety);
      break;
    case 'equipment':
      result = applyEquipmentChip(working, chip.equipment, profile, safety);
      break;
    case 'focus':
      result = applyFocusChip(working, chip.focus, profile, safety);
      break;
  }

  const advisories: string[] = [];
  const bedtimeNudge = checkBedtimeNudge(result.occurrence, profile, safety);
  if (bedtimeNudge) {
    advisories.push(bedtimeNudge.message);
  }

  return {
    occurrence: result.occurrence,
    previousOccurrence,
    provenance: {
      id: `swap_${occurrence.id}_${chip.kind}`,
      appliedAt: new Date().toISOString(),
      reason: `chip:${chip.kind}`,
      summary: result.summary,
      reversible: true,
    },
    advisories,
  };
}

export function swapExerciseVariant(
  occurrence: ScheduledOccurrence,
  stationIndex: number,
  reason: VariantSwapReason,
  profile: UserProfile,
  safety: SafetyDecision,
): SwapResult {
  const previousOccurrence = cloneOccurrence(occurrence);
  const working = cloneOccurrence(occurrence);

  let cursor = 0;
  let targetBlockIdx = -1;
  let targetStationIdx = -1;
  for (let b = 0; b < working.blocks.length; b += 1) {
    const block = working.blocks[b]!;
    for (let s = 0; s < block.stations.length; s += 1) {
      if (cursor === stationIndex) {
        targetBlockIdx = b;
        targetStationIdx = s;
        break;
      }
      cursor += 1;
    }
    if (targetBlockIdx !== -1) break;
  }

  if (targetBlockIdx === -1 || targetStationIdx === -1) {
    return {
      occurrence: working,
      previousOccurrence,
      provenance: {
        id: `swap_variant_${occurrence.id}_noop`,
        appliedAt: new Date().toISOString(),
        reason: `variant:${reason}`,
        summary: `No station found at index ${stationIndex}; session unchanged.`,
        reversible: true,
      },
      advisories: [],
    };
  }

  const station = working.blocks[targetBlockIdx]!.stations[targetStationIdx]!;
  const original = getVariantById(station.variantId);
  if (!original) {
    return {
      occurrence: working,
      previousOccurrence,
      provenance: {
        id: `swap_variant_${occurrence.id}_missing`,
        appliedAt: new Date().toISOString(),
        reason: `variant:${reason}`,
        summary: `Unknown variant ${station.variantId}; session unchanged.`,
        reversible: true,
      },
      advisories: [],
    };
  }

  const baseConstraints = buildSafetyConstraints(profile, safety);
  const effectiveConstraints = {
    ...baseConstraints,
    maxImpactTier: Math.min(baseConstraints.maxImpactTier, original.impactTier) as 0 | 1 | 2 | 3,
    availableEquipmentTiers: reason === 'no_equipment' ? (['BW'] as const) : baseConstraints.availableEquipmentTiers,
  };

  const candidates: MovementVariant[] = [];
  if (reason === 'too_hard' || reason === 'joint_pain') {
    candidates.push(...getRegressions(original.id));
  }
  candidates.push(...getLateralSwaps(original.id));
  candidates.push(...findSafeSubstitutes(original.id, effectiveConstraints));

  const seen = new Set<string>([original.id]);
  const validCandidates: MovementVariant[] = [];
  for (const cand of candidates) {
    if (seen.has(cand.id)) continue;
    seen.add(cand.id);
    if (cand.impactTier > original.impactTier) continue;
    if (cand.difficultyScore > original.difficultyScore) continue;
    if (!isVariantAllowed(cand, effectiveConstraints)) continue;
    if (reason === 'prefer_seated' && cand.posture !== 'seated') continue;
    validCandidates.push(cand);
  }

  const replacement = validCandidates[0];
  let summary: string;
  if (replacement) {
    station.variantId = replacement.id;
    summary = `Swapped ${original.name} to ${replacement.name} without raising impact or skill. ${SWAP_REASON_NOTES[reason]}.`;
  } else {
    summary = `Kept ${original.name}; no safer lower-or-equal substitute matched.`;
  }

  working.compiledSegments = compileSessionTimeline(working);

  return {
    occurrence: working,
    previousOccurrence,
    provenance: {
      id: `swap_variant_${occurrence.id}_${stationIndex}`,
      appliedAt: new Date().toISOString(),
      reason: `variant:${reason}`,
      summary,
      reversible: true,
    },
    advisories: [],
  };
}

export function revertSwap(swapResult: SwapResult): ScheduledOccurrence {
  return cloneOccurrence(swapResult.previousOccurrence);
}
