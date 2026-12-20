import type { CapabilityFlag, ExerciseEdge, ExerciseEdgeGate } from '../domain/types';

function gate(extra?: Partial<ExerciseEdgeGate>, caps?: CapabilityFlag[]): ExerciseEdgeGate {
  return {
    minSets: 2,
    minReps: 10,
    maxRpe: 7,
    consecutiveSessions: 2,
    requiresPainFree: true,
    ...extra,
    ...(caps ? { requiredCapabilities: caps } : {}),
  };
}

function deepFreeze<T extends object>(value: T): T {
  for (const child of Object.values(value)) {
    if (child && typeof child === 'object') deepFreeze(child);
  }
  return Object.freeze(value);
}

const IMPACT: CapabilityFlag[] = ['impact_cleared'];
const OVERHEAD: CapabilityFlag[] = ['overhead_cleared'];
const HOLD = { minReps: undefined, minSeconds: 30 };

/** Directed progression ladders: [from (easier), to (harder), gate]. */
const PROGRESSIONS: ReadonlyArray<readonly [string, string, ExerciseEdgeGate]> = [
  // squat
  ['sq_chair_sit_to_stand', 'sq_box', gate()],
  ['sq_box', 'sq_goblet', gate()],
  ['sq_box', 'sq_leg_press', gate()],
  ['sq_goblet', 'sq_jump', gate({ minReps: 8, maxRpe: 6, consecutiveSessions: 3 }, IMPACT)],
  // hinge
  ['hg_glute_bridge', 'hg_wall_tap', gate()],
  ['hg_wall_tap', 'hg_db_rdl', gate()],
  ['hg_db_rdl', 'hg_trap_bar_dl', gate({ minReps: 8, consecutiveSessions: 3 }, IMPACT)],
  ['hg_db_rdl', 'hg_kb_swing', gate({ minReps: 12, maxRpe: 6, consecutiveSessions: 3 }, IMPACT)],
  // lunge
  ['lg_step_up_low', 'lg_split_squat_static', gate()],
  ['lg_split_squat_static', 'lg_reverse_lunge', gate({ minReps: 8, consecutiveSessions: 3 }, IMPACT)],
  // push horizontal
  ['ph_wall_pushup', 'ph_incline_pushup', gate()],
  ['ph_incline_pushup', 'ph_floor_pushup', gate({ minReps: 8 }, ['floor_ok'])],
  // pull horizontal
  ['pl_standing_w_squeeze', 'pl_seated_band_row', gate()],
  ['pl_seated_band_row', 'pl_chest_supported_row', gate()],
  // push vertical
  ['pv_seated_wall_slide', 'pv_seated_db_press', gate({ minReps: 8 }, OVERHEAD)],
  // pull vertical
  ['pu_seated_band_pulldown', 'pu_lat_pulldown', gate({}, OVERHEAD)],
  // core
  ['ca_supine_heel_slide', 'ca_wall_plank', gate(HOLD)],
  ['ca_wall_plank', 'ca_forearm_plank', gate(HOLD, ['floor_ok'])],
  ['cr_seated_pallof', 'cl_suitcase_carry', gate({ minReps: undefined, minSeconds: 30 })],
  ['cl_suitcase_carry', 'cy_farmer_carry', gate({ minReps: undefined, minSeconds: 30 })],
  // cardio
  ['cd_seated_march', 'cd_flat_walk', gate({ minReps: undefined, minSeconds: 300 })],
  ['cd_recumbent_bike', 'cd_incline_walk', gate({ minReps: undefined, minSeconds: 600 })],
  ['cd_arm_ergometer', 'cd_recumbent_bike', gate({ minReps: undefined, minSeconds: 300 })],
  ['cd_flat_walk', 'cd_incline_walk', gate({ minReps: undefined, minSeconds: 600 })],
  // mobility / balance
  ['mb_seated_cat_cow', 'mb_ankle_rock', gate()],
  ['mb_ankle_rock', 'mb_tandem_stance', gate(HOLD)],
];

/** Symmetric same-rung swaps (emitted in both directions, no gate). */
const SWAPS: ReadonlyArray<readonly [string, string]> = [
  ['cd_seated_march', 'cd_arm_ergometer'],
  ['mb_seated_cat_cow', 'mb_seated_thoracic_turn'],
  ['mb_pursed_lip_breathing', 'mb_box_breathing'],
];

export const EXERCISE_EDGES: readonly ExerciseEdge[] = deepFreeze([
  ...PROGRESSIONS.map(([fromVariantId, toVariantId, g]) => ({
    fromVariantId,
    toVariantId,
    relation: 'progression' as const,
    gate: g,
  })),
  ...PROGRESSIONS.map(([from, to]) => ({
    fromVariantId: to,
    toVariantId: from,
    relation: 'regression' as const,
  })),
  ...SWAPS.flatMap(([a, b]) => [
    { fromVariantId: a, toVariantId: b, relation: 'lateral_swap' as const },
    { fromVariantId: b, toVariantId: a, relation: 'lateral_swap' as const },
  ]),
]);
