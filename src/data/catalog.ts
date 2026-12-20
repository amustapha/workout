import type {
  CapabilityFlag,
  ExerciseEdge,
  ImpactTier,
  Joint,
  MovementPattern,
  MovementVariant,
  MuscleDisplayGroup,
} from '../domain/types';
import { MUSCLE_DISPLAY_GROUPS } from '../domain/types';
import { EXERCISE_EDGES } from './exercise-graph';
import { MOVEMENT_VARIANTS, OPT_IN_VARIANT_IDS } from './exercises';

const BY_ID: ReadonlyMap<string, MovementVariant> = new Map(MOVEMENT_VARIANTS.map((v) => [v.id, v]));

export function getVariantById(id: string): MovementVariant | undefined {
  return BY_ID.get(id);
}

function neighbors(id: string, relation: ExerciseEdge['relation']): MovementVariant[] {
  const result: MovementVariant[] = [];
  for (const e of EXERCISE_EDGES) {
    if (e.fromVariantId !== id || e.relation !== relation) continue;
    const v = BY_ID.get(e.toVariantId);
    if (v) result.push(v);
  }
  return result;
}

export function getProgressions(id: string): MovementVariant[] {
  return neighbors(id, 'progression');
}

export function getRegressions(id: string): MovementVariant[] {
  return neighbors(id, 'regression');
}

export function getLateralSwaps(id: string): MovementVariant[] {
  return neighbors(id, 'lateral_swap');
}

export interface SubstituteConstraints {
  maxImpactTier: ImpactTier;
  /** Max tolerated stress per joint (0–3); joints not listed are unrestricted. */
  jointStressLimits?: Partial<Record<Joint, 0 | 1 | 2 | 3>>;
  excludedTags?: readonly string[];
  noFloorTransitions?: boolean;
  availableEquipmentTiers?: readonly ('BW' | 'MIN' | 'GYM')[];
}

export function isVariantAllowed(v: MovementVariant, c: SubstituteConstraints): boolean {
  if (v.impactTier > c.maxImpactTier) return false;
  if (c.noFloorTransitions && v.requiresFloorTransition) return false;
  if (c.availableEquipmentTiers && !c.availableEquipmentTiers.includes(v.equipmentTier)) return false;
  if (c.excludedTags?.some((t) => v.contraindicationTags.includes(t))) return false;
  for (const [joint, limit] of Object.entries(c.jointStressLimits ?? {}) as [Joint, number][]) {
    if ((v.jointStress[joint] ?? 0) > limit) return false;
  }
  return true;
}

/**
 * Same-pattern substitutes that respect the constraints and are never higher-impact
 * than the original. Opt-in moves only substitute for other opt-in moves. Sorted by closeness of difficulty, then id.
 */
export function findSafeSubstitutes(variantId: string, constraints: SubstituteConstraints): MovementVariant[] {
  const original = BY_ID.get(variantId);
  if (!original) return [];
  const effective: SubstituteConstraints = {
    ...constraints,
    maxImpactTier: Math.min(constraints.maxImpactTier, original.impactTier) as ImpactTier,
  };
  return MOVEMENT_VARIANTS.filter(
    (v) =>
      v.id !== variantId &&
      v.pattern === original.pattern &&
      (!OPT_IN_VARIANT_IDS.has(v.id) || OPT_IN_VARIANT_IDS.has(original.id)) &&
      v.difficultyScore <= original.difficultyScore &&
      isVariantAllowed(v, effective),
  ).sort(
    (a, b) =>
      Math.abs(a.difficultyScore - original.difficultyScore) -
        Math.abs(b.difficultyScore - original.difficultyScore) || a.id.localeCompare(b.id),
  );
}

const SET_CREDIT = { primary: 1, secondary: 0.5, stabilizer: 0, target_tissue: 0 } as const;

/** Set-credit per muscle display group across the given variants (primary 1.0, secondary 0.5). */
export function getMuscleCoverage(variantIds: readonly string[]): Record<MuscleDisplayGroup, number> {
  const coverage = Object.fromEntries(MUSCLE_DISPLAY_GROUPS.map((g) => [g, 0])) as Record<MuscleDisplayGroup, number>;
  for (const id of variantIds) {
    for (const m of BY_ID.get(id)?.muscleRoles ?? []) {
      coverage[m.displayGroup] += SET_CREDIT[m.role];
    }
  }
  return coverage;
}

export function getVariantsByPattern(pattern: MovementPattern): MovementVariant[] {
  return MOVEMENT_VARIANTS.filter((v) => v.pattern === pattern);
}

export function requiredCapabilities(edge: ExerciseEdge): readonly CapabilityFlag[] {
  return edge.gate?.requiredCapabilities ?? [];
}
