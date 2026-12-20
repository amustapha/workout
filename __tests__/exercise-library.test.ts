import { describe, expect, it } from 'vitest';
import {
  BALANCE_VARIANT_IDS,
  EXERCISE_EDGES,
  MOVEMENT_VARIANTS,
  OPT_IN_VARIANT_IDS,
  findSafeSubstitutes,
  getLateralSwaps,
  getMuscleCoverage,
  getProgressions,
  getRegressions,
  getVariantById,
} from '../src/data';
import { EXPANDED_SPECS } from '../src/data/exercises-expanded';
import {
  EQUIPMENT_TIERS,
  IMPACT_TIERS,
  MOVEMENT_PATTERNS,
  MUSCLE_DISPLAY_GROUPS,
} from '../src/domain/types';

const ids = new Set(MOVEMENT_VARIANTS.map((v) => v.id));

function hasCycle(relation: 'progression' | 'regression'): boolean {
  const adj = new Map<string, string[]>();
  for (const e of EXERCISE_EDGES) {
    if (e.relation === relation) adj.set(e.fromVariantId, [...(adj.get(e.fromVariantId) ?? []), e.toVariantId]);
  }
  const state = new Map<string, 1 | 2>();
  const visit = (n: string): boolean => {
    if (state.get(n) === 1) return true;
    if (state.get(n) === 2) return false;
    state.set(n, 1);
    for (const m of adj.get(n) ?? []) if (visit(m)) return true;
    state.set(n, 2);
    return false;
  };
  return [...adj.keys()].some(visit);
}

describe('exercise library', () => {
  it('has at least 90 unique, versioned variants', () => {
    expect(MOVEMENT_VARIANTS.length).toBeGreaterThanOrEqual(90);
    expect(ids.size).toBe(MOVEMENT_VARIANTS.length);
    expect(MOVEMENT_VARIANTS.every((v) => v.version >= 1)).toBe(true);
    expect(Object.isFrozen(MOVEMENT_VARIANTS[0]?.muscleRoles[0])).toBe(true);
    expect(Object.isFrozen(EXERCISE_EDGES[0]?.gate)).toBe(true);
  });

  it('covers all patterns, tiers, impacts, muscle groups and balance variants', () => {
    expect(new Set(MOVEMENT_VARIANTS.map((v) => v.pattern))).toEqual(new Set(MOVEMENT_PATTERNS));
    expect(new Set(MOVEMENT_VARIANTS.map((v) => v.equipmentTier))).toEqual(new Set(EQUIPMENT_TIERS));
    expect(new Set(MOVEMENT_VARIANTS.map((v) => v.impactTier))).toEqual(new Set(IMPACT_TIERS));
    const groups = new Set(MOVEMENT_VARIANTS.flatMap((v) => v.muscleRoles.map((m) => m.displayGroup)));
    expect(groups).toEqual(new Set(MUSCLE_DISPLAY_GROUPS));
    expect(BALANCE_VARIANT_IDS.length).toBeGreaterThan(0);
    expect(BALANCE_VARIANT_IDS.every((id) => ids.has(id))).toBe(true);
    expect(MOVEMENT_VARIANTS.filter((v) => v.impactTier <= 1).length).toBeGreaterThanOrEqual(25);
  });

  it('has complete content and never suggests hanging from doors/furniture', () => {
    for (const v of MOVEMENT_VARIANTS) {
      expect(v.muscleRoles.some((m) => m.role === 'primary' || m.role === 'target_tissue')).toBe(true);
      expect(v.instructions.steps.length).toBeGreaterThan(0);
      expect(v.instructions.stopIf.length).toBeGreaterThan(0);
      expect(v.instructions.defaultTempo).toBeTruthy();
      expect(v.instructions.breathing.length).toBeGreaterThan(0);
      const text = JSON.stringify(v.instructions).toLowerCase();
      expect(text).not.toMatch(/hang (from|on)|pull-up on a door/);
    }
  });

  it('has no broken edge references and valid gates', () => {
    for (const e of EXERCISE_EDGES) {
      expect(ids.has(e.fromVariantId)).toBe(true);
      expect(ids.has(e.toVariantId)).toBe(true);
      expect(e.fromVariantId).not.toBe(e.toVariantId);
    }
  });

  it('wires every expanded variant into the graph', () => {
    const linked = new Set(EXERCISE_EDGES.flatMap((e) => [e.fromVariantId, e.toVariantId]));
    expect(EXPANDED_SPECS.filter((s) => !linked.has(s.id)).map((s) => s.id)).toEqual([]);
  });

  it('never substitutes opt-in moves for main movements', () => {
    for (const v of MOVEMENT_VARIANTS.filter((m) => !OPT_IN_VARIANT_IDS.has(m.id))) {
      const subs = findSafeSubstitutes(v.id, { maxImpactTier: 3 });
      expect(subs.filter((s) => OPT_IN_VARIANT_IDS.has(s.id))).toEqual([]);
    }
  });

  it('never progresses to an easier move, and clears the floor before floor moves', () => {
    for (const e of EXERCISE_EDGES.filter((x) => x.relation === 'progression')) {
      const from = getVariantById(e.fromVariantId);
      const to = getVariantById(e.toVariantId);
      const edge = `${e.fromVariantId} -> ${e.toVariantId}`;
      expect(to?.difficultyScore, edge).toBeGreaterThanOrEqual(from?.difficultyScore ?? 0);
      if (to?.requiresFloorTransition && !from?.requiresFloorTransition) {
        expect(e.gate?.requiredCapabilities ?? [], edge).toContain('floor_ok');
      }
    }
  });

  it('keeps progression and regression subgraphs acyclic', () => {
    expect(hasCycle('progression')).toBe(false);
    expect(hasCycle('regression')).toBe(false);
  });

  it('never lists a pair as both progression and lateral swap', () => {
    const key = (e: { fromVariantId: string; toVariantId: string }) => [e.fromVariantId, e.toVariantId].sort().join('|');
    const prog = new Set(EXERCISE_EDGES.filter((e) => e.relation === 'progression').map(key));
    expect(EXERCISE_EDGES.filter((e) => e.relation === 'lateral_swap').some((e) => prog.has(key(e)))).toBe(false);
  });

  it('mirrors every progression with a regression and every swap symmetrically', () => {
    for (const e of EXERCISE_EDGES.filter((x) => x.relation === 'progression')) {
      expect(getRegressions(e.toVariantId).map((v) => v.id)).toContain(e.fromVariantId);
    }
    for (const v of MOVEMENT_VARIANTS) {
      for (const s of getLateralSwaps(v.id)) {
        expect(s.pattern).toBe(v.pattern);
        expect(getLateralSwaps(s.id).map((x) => x.id)).toContain(v.id);
      }
    }
  });

  it('never shares an assetSetId between variants (seated vs standing in particular)', () => {
    const assets = MOVEMENT_VARIANTS.map((v) => v.assetSetId);
    expect(new Set(assets).size).toBe(assets.length);
    const seated = new Set(MOVEMENT_VARIANTS.filter((v) => v.posture === 'seated').map((v) => v.assetSetId));
    expect(MOVEMENT_VARIANTS.filter((v) => v.posture === 'standing').some((v) => seated.has(v.assetSetId))).toBe(false);
  });

  it('gates impact>=2 and overhead progressions behind capability flags', () => {
    for (const e of EXERCISE_EDGES.filter((x) => x.relation === 'progression')) {
      const to = getVariantById(e.toVariantId);
      const caps = e.gate?.requiredCapabilities ?? [];
      if (to && to.impactTier >= 2) expect(caps).toContain('impact_cleared');
      if (to?.contraindicationTags.includes('overhead')) {
        expect(caps).toContain('overhead_cleared');
      }
    }
    expect(getProgressions('sq_goblet').map((v) => v.id)).toContain('sq_jump');
  });

  it('findSafeSubstitutes respects impact, joint stress, floor and tags', () => {
    for (const v of MOVEMENT_VARIANTS) {
      const subs = findSafeSubstitutes(v.id, {
        maxImpactTier: 1,
        jointStressLimits: { knee: 1, lumbar: 1 },
        noFloorTransitions: true,
        excludedTags: ['severe_knee_pain'],
      });
      for (const s of subs) {
        expect(s.impactTier).toBeLessThanOrEqual(Math.min(1, v.impactTier));
        expect(s.jointStress.knee ?? 0).toBeLessThanOrEqual(1);
        expect(s.jointStress.lumbar ?? 0).toBeLessThanOrEqual(1);
        expect(s.requiresFloorTransition).toBe(false);
        expect(s.contraindicationTags).not.toContain('severe_knee_pain');
        expect(s.pattern).toBe(v.pattern);
        expect(s.id).not.toBe(v.id);
        expect(s.difficultyScore).toBeLessThanOrEqual(v.difficultyScore);
      }
    }
    const jump = findSafeSubstitutes('sq_jump', { maxImpactTier: 1 }).map((v) => v.id);
    expect(jump).toContain('sq_goblet');
    expect(jump).not.toContain('sq_jump');
    expect(findSafeSubstitutes('missing', { maxImpactTier: 3 })).toEqual([]);
  });

  it('getMuscleCoverage credits primary 1.0 and secondary 0.5', () => {
    const c = getMuscleCoverage(['sq_goblet', 'hg_glute_bridge']);
    expect(c.quadriceps).toBe(1);
    expect(c.glutes).toBe(2);
    expect(c.hamstrings).toBe(0.5);
    expect(c.abs_obliques).toBe(0);
  });
});
