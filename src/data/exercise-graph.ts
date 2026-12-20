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
  // squat (expanded)
  ['sq_chair_sit_to_stand', 'sq_wall_sit', gate(HOLD)],
  ['sq_leg_extension', 'sq_leg_press', gate()],
  ['sq_goblet', 'sq_bb_back_squat', gate({ minReps: 8, consecutiveSessions: 3 })],
  ['sq_bb_back_squat', 'sq_bb_front_squat', gate({ minReps: 8, consecutiveSessions: 3 })],
  // hinge (expanded)
  ['hg_standing_hip_ext', 'hg_kb_deadlift', gate()],
  ['hg_wall_tap', 'hg_kb_deadlift', gate()],
  ['hg_kb_deadlift', 'hg_db_rdl', gate()],
  ['hg_glute_bridge', 'hg_db_hip_thrust', gate({}, ['floor_ok'])],
  ['hg_superman', 'hg_back_extension', gate()],
  ['hg_leg_curl', 'hg_bb_rdl', gate()],
  ['hg_db_rdl', 'hg_bb_rdl', gate({ minReps: 8, consecutiveSessions: 3 })],
  ['hg_bb_rdl', 'hg_bb_deadlift', gate({ minReps: 6, consecutiveSessions: 3 }, IMPACT)],
  // lunge (expanded)
  ['lg_step_up_low', 'lg_band_lateral_walk', gate()],
  ['lg_split_squat_static', 'lg_db_split_squat', gate()],
  // push horizontal (expanded)
  ['ph_incline_pushup', 'ph_db_bench_press', gate()],
  ['ph_db_bench_press', 'ph_incline_db_press', gate()],
  ['ph_incline_db_press', 'ph_bb_bench_press', gate({ minReps: 8, consecutiveSessions: 3 })],
  // push vertical (expanded)
  ['pv_seated_wall_slide', 'pv_db_lateral_raise', gate()],
  ['pv_db_lateral_raise', 'pv_db_ohp_standing', gate({}, OVERHEAD)],
  ['pv_seated_db_press', 'pv_db_ohp_standing', gate({}, OVERHEAD)],
  ['pv_db_ohp_standing', 'pv_bb_ohp', gate({ minReps: 8, consecutiveSessions: 3 }, OVERHEAD)],
  ['pv_db_ohp_standing', 'pv_pike_pushup', gate({ minReps: 8 }, ['overhead_cleared', 'floor_ok'])],
  ['pv_cable_pushdown', 'pv_db_triceps_ext', gate({}, OVERHEAD)],
  // pull (expanded)
  ['pl_towel_row', 'pl_db_curl', gate()],
  ['pl_standing_w_squeeze', 'pl_band_pull_apart', gate()],
  ['pl_band_pull_apart', 'pl_band_face_pull', gate()],
  ['pl_seated_band_row', 'pl_seated_cable_row', gate()],
  ['pl_seated_cable_row', 'pl_inverted_row_high', gate({ minReps: 8, consecutiveSessions: 3 })],
  ['pu_lat_pulldown', 'pu_assisted_pullup', gate({}, OVERHEAD)],
  ['pu_assisted_pullup', 'pu_pullup', gate({ minReps: 8, consecutiveSessions: 3 }, OVERHEAD)],
  // core and carry (expanded)
  ['ca_wall_plank', 'ca_cable_crunch', gate(HOLD, ['floor_ok'])],
  ['ca_forearm_plank', 'ca_mountain_climber', gate(HOLD, ['impact_cleared', 'floor_ok'])],
  ['cr_seated_pallof', 'cr_bird_dog', gate({}, ['floor_ok'])],
  ['cl_suitcase_carry', 'cl_side_plank_knee', gate(HOLD, ['floor_ok'])],
  ['cl_side_plank_knee', 'cl_side_plank', gate(HOLD, ['floor_ok'])],
  ['cy_calf_raise', 'cy_farmer_carry', gate()],
  // cardio (expanded)
  ['cd_seated_march', 'cd_seated_boxing', gate({ minReps: undefined, minSeconds: 300 })],
  ['cd_seated_march', 'cd_standing_march', gate({ minReps: undefined, minSeconds: 300 })],
  ['cd_standing_march', 'cd_step_jack', gate({ minReps: undefined, minSeconds: 300 })],
  ['cd_step_jack', 'cd_jumping_jack', gate({ minReps: undefined, minSeconds: 300 }, IMPACT)],
  ['cd_jumping_jack', 'cd_burpee', gate({ minReps: 10, consecutiveSessions: 3 }, ['impact_cleared', 'floor_ok'])],
  ['cd_water_walk', 'cd_flat_walk', gate({ minReps: undefined, minSeconds: 600 })],
  ['cd_flat_walk', 'cd_elliptical', gate({ minReps: undefined, minSeconds: 600 })],
  ['cd_flat_walk', 'cd_jog', gate({ minReps: undefined, minSeconds: 1200, consecutiveSessions: 3 }, IMPACT)],
  ['cd_incline_walk', 'cd_stair_climb', gate({ minReps: undefined, minSeconds: 600 })],
  ['cd_recumbent_bike', 'cd_upright_bike', gate({ minReps: undefined, minSeconds: 600 })],
  ['cd_upright_bike', 'cd_rowing_erg', gate({ minReps: undefined, minSeconds: 600 })],
  // mobility (expanded)
  ['mb_tandem_stance', 'cd_tai_chi', gate(HOLD)],
  ['mb_wall_calf', 'mb_elevated_hamstring', gate(HOLD)],
  ['mb_half_kneel_hip_flexor', 'mb_worlds_greatest', gate(HOLD, ['floor_ok'])],
];

/** Symmetric same-rung swaps (emitted in both directions, no gate). */
const SWAPS: ReadonlyArray<readonly [string, string]> = [
  ['cd_seated_march', 'cd_arm_ergometer'],
  ['mb_seated_cat_cow', 'mb_seated_thoracic_turn'],
  ['mb_pursed_lip_breathing', 'mb_box_breathing'],
  ['hg_bb_deadlift', 'hg_trap_bar_dl'],
  ['hg_standing_hip_ext', 'hg_glute_bridge'],
  ['ph_db_bench_press', 'ph_floor_pushup'],
  ['cd_elliptical', 'cd_upright_bike'],
  ['cd_water_walk', 'cd_arm_ergometer'],
  ['cd_seated_boxing', 'cd_arm_ergometer'],
  ['mb_childs_pose', 'mb_seated_cat_cow'],
  ['mb_doorway_pec', 'mb_seated_thoracic_turn'],
  ['mb_wall_calf', 'mb_ankle_rock'],
  ['pl_towel_row', 'pl_seated_band_row'],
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
