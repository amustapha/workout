import type { Posture } from '../domain/types';
import type { PoseInput, Pt, Shape } from './illustration-poses';
import { box, disc, dumbbell, foot, line, link, pose, shoulderOf, type JointTargets } from './pose-kit';

// Keyframes for the expanded catalog. Ground is y = 84; the figure faces right.

type Frames = { setup: JointTargets; peak: JointTargets; finish?: JointTargets; mistake: JointTargets };
type Options = Omit<PoseInput, 'id' | 'posture' | 'setup' | 'peak' | 'finish' | 'mistake'>;

function make(id: string, posture: Posture, o: Options, f: Frames): PoseInput {
  return {
    ...o,
    id,
    posture,
    setup: pose(f.setup),
    peak: pose(f.peak),
    finish: f.finish ? pose(f.finish) : undefined,
    mistake: pose(f.mistake),
  };
}

const mat: Shape[] = [box(2, 82, 96, 2.5)];
const wallAt = (x: number): Shape => box(x, -6, 6, 90);
const chairProps: Shape[] = [box(32, 64, 30, 2), line(34, 66, 34, 84), line(60, 66, 60, 84), line(32, 64, 32, 34, 2)];

/** Upright standing with arms hanging; spread over it to move individual joints. */
const UP: JointTargets = { h: [50, 44.2], t: -90, a: [50, 84], w: [51, 48.6] };
/** Front-view standing with both limbs visible. */
const FRONT: JointTargets = { h: [50, 44.4], t: -90, a: [54, 84], a2: [46, 84], k2: -1, w: [57, 47], e: 1, w2: [43, 47] };
/** Seated on a chair facing right. */
const SIT: JointTargets = { h: [46, 62], t: -90, a: [66, 82], w: [60, 57] };

const BAR = (j: { wrist: Pt }, r: number): Shape[] => [disc(j.wrist, r)];

/** Front squat hands: elbows high and forward, bar resting on the front of the shoulders. */
function frontRack(h: Pt, t: number, a: Pt, drop = 0): JointTargets {
  const [x, y] = shoulderOf(h, t);
  return { h, t, a, elbow: [x + 14, y + drop], w: [x + 5, y - 3 + drop] };
}

/** Back squat hands holding the bar across the upper back. */
function backRack(h: Pt, t: number, a: Pt): JointTargets {
  const [x, y] = shoulderOf(h, t);
  return { h, t, a, elbow: [x - 8, y + 11], w: [x - 2, y] };
}

/** Arms folded across the chest. */
function folded(h: Pt, t: number, a: Pt): JointTargets {
  const [x, y] = shoulderOf(h, t);
  return { h, t, a, elbow: [x + 3, y + 14], w: [x - 1, y + 3] };
}

const pullupBar: Shape[] = [line(26, 2, 72, 2, 2), line(26, 2, 26, 84, 2)];
const bikeProps: Shape[] = [
  line(35, 63.5, 47, 63.5, 3),
  line(42, 64, 56, 73, 2),
  disc([70, 72], 11),
  disc([56, 73], 7),
  line(70, 72, 70, 42, 2),
];
const rower: Shape[] = [line(8, 73, 92, 73, 2), disc([88, 62], 9), line(74, 62, 70, 76, 3), line(10, 73, 10, 84)];
const water: Shape[] = [0, 1, 2, 3, 4, 5].map((i) => line(2 + i * 17, 42, 12 + i * 17, 40, 1));
const stairs: Shape[] = [box(40, 78, 58, 6), box(56, 72, 42, 6), box(72, 66, 26, 6), line(44, 46, 96, 20, 2)];
const bench: Shape[] = [box(16, 66, 48, 4), line(20, 70, 20, 84, 2), line(60, 70, 60, 84, 2)];
const machineSeat: Shape[] = [box(30, 64, 28, 3), line(32, 64, 28, 34, 3), line(44, 67, 44, 84, 3)];

export const EXPANDED_POSES: readonly PoseInput[] = [
  // ---------- BODYWEIGHT ----------
  make('pv_pike_pushup', 'quadruped', { props: mat, track: 'head', anchor: ['ankle', 'Toes planted'] }, {
    setup: { h: [40, 49], t: 45, a: [22, 82], w: [75, 82] },
    peak: { h: [40, 50], t: 55, a: [22, 82], w: [73, 81], e: 1 },
    mistake: { h: [56, 70], t: 8, a: [20, 81], w: [77, 82], e: 1 },
  }),
  make('pl_inverted_row_high', 'supine', { props: [line(24, 22, 24, 84, 2), line(24, 22, 33, 22, 2), disc([31, 23], 2)], track: 'hip', anchor: ['ankle', 'Heels planted'] }, {
    setup: { h: [51.4, 62], t: -150, a: [86, 82], w: [31, 23] },
    peak: { h: [59.2, 52.3], t: -132, hd: -108, a: [86, 82], w: [31, 23], e: 1 },
    mistake: { h: [55, 69], t: -130, a: [86, 82], w: [31, 24] },
  }),
  make('pl_towel_row', 'seated', { props: chairProps, band: [70, 83], track: 'wrist', anchor: ['ankle', 'Feet hold towel'] }, {
    setup: { ...SIT, a: [70, 82], w: [66, 54] },
    peak: { ...SIT, a: [70, 82], w: [51, 54] },
    mistake: { ...SIT, a: [70, 82], t: -114, w: [42, 52] },
  }),
  make('pu_pullup', 'standing', { props: pullupBar, track: 'head', anchor: ['wrist', 'Hands on bar'] }, {
    setup: { h: [54, 53], t: -90, a: [37, 79], w: [55, 2] },
    peak: { h: [50, 35], t: -90, a: [33, 61], w: [55, 2], e: -1 },
    mistake: { h: [46, 51], t: -70, a: [76, 76], w: [55, 2] },
  }),
  make('cl_side_plank_knee', 'side_lying', { camera: 'front', props: mat, track: 'hip', anchor: ['knee', 'Knees stay down'] }, {
    setup: { h: [47, 80], t: -34, knee: [28, 81], a: [13, 70], elbow: [68, 81], w: [81, 81], w2: [66, 41] },
    peak: { h: [47, 75.4], t: -19, knee: [28, 81], a: [13, 70], elbow: [69, 81], w: [82, 81], w2: [69, 40] },
    mistake: { h: [47, 81], t: -28, hd: 8, knee: [28, 81], a: [13, 72], elbow: [70, 81], w: [83, 81], w2: [56, 47] },
  }),
  make('cl_side_plank', 'side_lying', { camera: 'front', props: mat, track: 'hip', anchor: ['ankle', 'Feet stacked'] }, {
    setup: { h: [47, 80], t: -35, knee: [28, 81], a: [8, 81], elbow: [68, 81], w: [81, 81], w2: [65, 41] },
    peak: { h: [47.8, 72], t: -14, a: [9, 81], elbow: [70.5, 81], w: [83, 81], w2: [72, 39] },
    mistake: { h: [47, 80], t: -26, hd: 12, knee: [28, 81], a: [8, 81], elbow: [68, 81], w: [81, 81], w2: [56, 47] },
  }),
  make('cr_bird_dog', 'quadruped', {
    props: mat,
    anchor: ['knee', 'Knee under hip'],
    arrows: { setup: [[82, 70, 94, 58], [18, 74, 8, 66]] },
  }, {
    setup: { h: [46, 62], t: -18, knee: [46, 81], a: [26, 81], w: [69, 81], knee2: [45, 81], a2: [25, 81], w2: [67, 81] },
    peak: { h: [46, 62], t: -18, hd: 14, knee: [46, 81], a: [26, 81], w: [95, 49], a2: [7, 60], w2: [68, 81] },
    mistake: { h: [46, 62], t: -6, knee: [46, 81], a: [26, 81], w: [94, 44], a2: [16, 30], w2: [70, 81] },
  }),
  make('sq_wall_sit', 'standing', { props: [wallAt(26)], track: 'hip', anchor: ['ankle', 'Feet planted'] }, {
    setup: { h: [39, 48], t: -90, a: [58, 84], w: [42, 52] },
    peak: { h: [38.5, 64], t: -90, a: [58.5, 84], w: [52, 61] },
    mistake: { h: [38.5, 66], t: -90, a: [45, 84], w: [52, 63] },
  }),
  make('hg_superman', 'prone', {
    props: mat,
    anchor: ['hip', 'Hips stay down'],
    arrows: { setup: [[90, 74, 90, 62], [10, 74, 10, 62]] },
  }, {
    setup: { h: [46, 78], t: 0, a: [6, 79], w: [97, 79] },
    peak: { h: [46, 78], t: -12, hd: -4, a: [7, 70], w: [95, 66] },
    mistake: { h: [46, 78], t: -26, hd: -78, a: [10, 60], w: [90, 56] },
  }),
  make('cd_standing_march', 'standing', { track: 'knee', anchor: ['ankle', 'Start spot'] }, {
    setup: { ...UP, a2: [50, 84], w2: [49, 48.6] },
    peak: { ...UP, knee: [68, 47], a: [66, 66], a2: [50, 84], w: [40, 44], w2: [63, 32] },
    finish: { ...UP, a2: [66, 66], knee2: [68, 47], w: [63, 32], w2: [40, 44] },
    mistake: { ...UP, t: -108, knee: [69, 48], a: [66, 67], a2: [50, 84], w: [32, 42], w2: [54, 30] },
  }),
  make('cd_step_jack', 'standing', { camera: 'front', track: 'wrist', anchor: ['hip', 'Torso centred'] }, {
    setup: FRONT,
    peak: { ...FRONT, a: [70, 82], w: [71, 4], w2: [29, 4], e: 1, e2: -1 },
    finish: { ...FRONT, a2: [30, 82], w: [71, 4], w2: [29, 4] },
    mistake: { ...FRONT, h: [50, 49], t: -78, knee: [56, 67], a: [72, 83], w: [78, -2], w2: [30, 24] },
  }),
  make('cd_jumping_jack', 'standing', { camera: 'front', track: 'wrist', anchor: ['hip', 'Torso centred'] }, {
    setup: FRONT,
    peak: { ...FRONT, h: [50, 42], a: [66, 78], a2: [34, 78], w: [64, -2], w2: [36, -2] },
    mistake: { ...FRONT, h: [50, 48], knee: [55, 67], a: [69, 84], knee2: [45, 67], a2: [31, 84], w: [74, 26], w2: [26, 26] },
  }),
  make('cd_burpee', 'standing', { props: mat, track: 'hip', anchor: ['ankle', 'Start spot'] }, {
    setup: { h: [50, 42.4], t: -90, a: [50, 81], w: [51, 47] },
    peak: { h: [48.8, 64.4], t: -23, a: [12, 80], w: [72, 81] },
    finish: { h: [50, 36], t: -90, a: [50, 74], w: [60, -3] },
    mistake: { h: [46, 76], t: -37, hd: -20, a: [12, 80], k: -1, w: [71, 81] },
  }),
  make('ca_mountain_climber', 'prone', { props: mat, track: 'knee', anchor: ['wrist', 'Hands under shoulders'] }, {
    setup: { h: [50.8, 64.4], t: -23, a: [14, 80], w: [73, 81], a2: [14, 80], w2: [71, 81] },
    peak: { h: [50.8, 64.4], t: -23, knee: [67, 75], a: [50, 80], w: [73, 81], a2: [14, 80], w2: [71, 81] },
    finish: { h: [50.8, 64.4], t: -23, a: [14, 80], w: [73, 81], knee2: [67, 75], a2: [50, 80], w2: [71, 81] },
    mistake: { h: [48, 45], t: 28, a: [28, 80], w: [73, 81] },
  }),
  make('cy_calf_raise', 'standing', { props: [wallAt(70)], track: 'hip', anchor: ['wrist', 'Fingertips on wall'], gear: (j) => [foot(j.ankle)] }, {
    setup: { h: [50, 39.6], t: -90, a: [50, 79], w: [69.5, 28] },
    peak: { h: [50, 34.6], t: -90, a: [50, 74], w: [69.5, 26] },
    mistake: { h: [44, 43], t: -68, a: [50, 79], w: [69.5, 34] },
  }),
  // ---------- MINIMAL EQUIPMENT ----------
  make('hg_kb_deadlift', 'standing', { props: [box(52, 75, 16, 9)], track: 'wrist', anchor: ['ankle', 'Feet planted'], gear: (j) => [disc([j.wrist[0], j.wrist[1] + 4], 3.5)] }, {
    setup: { h: [36, 54], t: -30, a: [48, 84], w: [58, 66] },
    peak: { ...UP, a: [48, 84], h: [48, 44.2], w: [51, 49] },
    mistake: { h: [42, 47], t: -4, hd: 30, a: [48, 84], w: [67, 68] },
  }),
  make('lg_db_split_squat', 'standing', { held: 'weight', track: 'hip', anchor: ['ankle', 'Front foot planted'], gear: (j) => (j.wrist2 ? [dumbbell(j.wrist2)] : []) }, {
    setup: { h: [48, 49], t: -90, a: [62, 84], w: [50, 53], a2: [28, 81], w2: [45, 53] },
    peak: { h: [46, 63], t: -90, a: [62, 84], w: [48, 67], knee2: [42, 82], a2: [23, 79], w2: [43, 67] },
    mistake: { h: [52, 63], t: -60, a: [62, 84], w: [66, 67], knee2: [46, 82], a2: [27, 80], w2: [60, 67] },
  }),
  make('ph_db_bench_press', 'supine', { props: bench, held: 'weight', track: 'wrist', anchor: ['ankle', 'Feet planted'] }, {
    setup: { h: [55, 63], t: 180, a: [76, 83], w: [33, 36] },
    peak: { h: [55, 63], t: 180, a: [76, 83], elbow: [40, 73], w: [39, 59] },
    mistake: { h: [55, 60], t: 172, a: [72, 70], w: [20, 42] },
  }),
  make('pv_db_ohp_standing', 'standing', { held: 'weight', track: 'wrist', anchor: ['ankle', 'Feet planted'] }, {
    setup: { ...UP, elbow: [56, 33], w: [58, 20] },
    peak: { ...UP, w: [53, -4] },
    mistake: { ...UP, h: [53, 45], t: -108, w: [38, -2] },
  }),
  make('pl_band_pull_apart', 'standing', {
    camera: 'front',
    track: 'wrist',
    anchor: ['ankle', 'Feet planted'],
    gear: (j) => (j.wrist2 ? [link(j.wrist, j.wrist2)] : []),
  }, {
    setup: { ...FRONT, w: [59, 24], w2: [41, 24], e: -1, e2: 1 },
    peak: { ...FRONT, w: [78, 21], w2: [22, 21] },
    mistake: { ...FRONT, elbow: [64, 16], w: [70, 4], elbow2: [36, 16], w2: [30, 4] },
  }),
  make('pl_band_face_pull', 'standing', { props: [line(92, -4, 92, 84, 3)], band: [91, 12], track: 'wrist', anchor: ['ankle', 'Feet planted'] }, {
    setup: { ...UP, h: [42, 44.2], a: [42, 84], w: [69, 16] },
    peak: { ...UP, h: [42, 44.2], a: [42, 84], elbow: [29, 17], w: [42, 10] },
    mistake: { ...UP, h: [44, 44.6], t: -104, a: [42, 84], elbow: [39, 35], w: [52, 26] },
  }),
  make('pv_db_lateral_raise', 'standing', {
    camera: 'front',
    held: 'weight',
    track: 'wrist',
    anchor: ['ankle', 'Feet planted'],
    gear: (j) => (j.wrist2 ? [dumbbell(j.wrist2)] : []),
  }, {
    setup: FRONT,
    peak: { ...FRONT, w: [78, 23], w2: [22, 23] },
    mistake: { ...FRONT, t: -82, w: [73, 4], w2: [33, 4] },
  }),
  make('pl_db_curl', 'standing', { held: 'weight', track: 'wrist', anchor: ['ankle', 'Feet planted'] }, {
    setup: { ...UP, w: [53, 48.4] },
    peak: { ...UP, elbow: [52, 35], w: [62, 25] },
    mistake: { ...UP, t: -106, elbow: [58, 30], w: [62, 16] },
  }),
  make('pv_db_triceps_ext', 'standing', { held: 'weight', track: 'wrist', anchor: ['ankle', 'Feet planted'] }, {
    setup: { ...UP, elbow: [57, 9], w: [58, -5] },
    peak: { ...UP, elbow: [57, 9], w: [43, 13] },
    mistake: { ...UP, h: [53, 45], t: -106, elbow: [58, 14], w: [44, 8] },
  }),
  make('lg_band_lateral_walk', 'standing', {
    camera: 'front',
    track: 'ankle',
    anchor: ['ankle', 'Start spot'],
    gear: (j) => (j.knee2 ? [link(j.knee, j.knee2)] : []),
  }, {
    setup: { ...FRONT, h: [48, 50], a: [60, 84], a2: [36, 84], w: [56, 36], w2: [40, 36] },
    peak: { ...FRONT, h: [53, 51], a: [72, 83], a2: [36, 84], w: [61, 37], w2: [45, 37] },
    finish: { ...FRONT, h: [58, 50], a: [70, 84], a2: [46, 84], w: [66, 36], w2: [50, 36] },
    mistake: { ...FRONT, h: [50, 50], knee: [53, 68], a: [64, 82], knee2: [47, 68], a2: [36, 82], w: [58, 36], w2: [42, 36] },
  }),
  make('hg_db_hip_thrust', 'supine', { props: [box(14, 65, 18, 5), line(18, 70, 18, 84, 3)], held: 'weight', track: 'hip', anchor: ['ankle', 'Feet planted'] }, {
    setup: { h: [50, 78], t: -138, hd: -120, a: [74, 83], w: [53, 74] },
    peak: { h: [54, 63], t: 180, hd: -160, a: [74, 83], w: [55, 59] },
    mistake: { h: [54, 55], t: 163, a: [82, 83], w: [55, 51] },
  }),
  // ---------- GYM ----------
  make('sq_bb_back_squat', 'standing', {
    props: [line(16, 14, 16, 84, 2)],
    track: 'hip',
    anchor: ['ankle', 'Feet planted'],
    gear: (j) => [disc([j.shoulder[0] - 2, j.shoulder[1]], 6)],
  }, {
    setup: backRack([50, 44.2], -90, [50, 84]),
    peak: backRack([36, 64], -55, [54, 84]),
    mistake: backRack([36, 60], -22, [54, 84]),
  }),
  make('sq_bb_front_squat', 'standing', {
    props: [line(16, 14, 16, 84, 2)],
    track: 'hip',
    anchor: ['ankle', 'Feet planted'],
    gear: (j) => [disc([j.shoulder[0] + 4, j.shoulder[1] - 1], 5.5)],
  }, {
    setup: frontRack([50, 44.2], -90, [50, 84]),
    peak: frontRack([39, 65], -72, [54, 84]),
    mistake: frontRack([38, 62], -48, [54, 84], 14),
  }),
  make('hg_bb_deadlift', 'standing', { track: 'wrist', anchor: ['ankle', 'Mid-foot under bar'], gear: (j) => BAR(j, 7) }, {
    setup: { h: [36, 60], t: -25, a: [52, 84], w: [57, 76.5] },
    peak: { h: [52, 44.2], t: -90, a: [52, 84], w: [54, 48.6] },
    mistake: { h: [38, 49], t: -2, hd: 30, a: [52, 84], w: [68, 72] },
  }),
  make('hg_bb_rdl', 'standing', { track: 'wrist', anchor: ['ankle', 'Feet planted'], gear: (j) => BAR(j, 6) }, {
    setup: { h: [52, 44.2], t: -90, a: [52, 84], w: [54, 48.6] },
    peak: { h: [40, 47], t: -10, a: [52, 84], w: [61, 69] },
    mistake: { h: [40, 46], t: 0, hd: 30, a: [52, 84], w: [74, 66] },
  }),
  make('sq_leg_extension', 'seated', {
    props: machineSeat,
    track: 'ankle',
    anchor: ['hip', 'Hips stay seated'],
    gear: (j) => [disc([j.ankle[0] + 1, j.ankle[1] - 3], 3)],
  }, {
    setup: { h: [40, 62], t: -96, knee: [60, 62], a: [60, 82], w: [46, 62] },
    peak: { h: [40, 62], t: -96, knee: [60, 62], a: [80, 61], w: [46, 62] },
    mistake: { h: [42, 56], t: -112, knee: [61, 58], a: [78, 48], w: [46, 62] },
  }),
  make('hg_leg_curl', 'seated', {
    props: [...machineSeat, box(48, 54, 14, 4)],
    track: 'ankle',
    anchor: ['hip', 'Hips stay seated'],
    gear: (j) => [disc([j.ankle[0], j.ankle[1] + 3], 3)],
  }, {
    setup: { h: [40, 62], t: -96, knee: [60, 62], a: [79, 66], w: [52, 55] },
    peak: { h: [40, 62], t: -96, knee: [60, 62], a: [52, 80], w: [52, 55] },
    mistake: { h: [42, 55], t: -76, knee: [61, 59], a: [55, 77], w: [54, 54] },
  }),
  make('ph_bb_bench_press', 'supine', { props: [...bench, line(14, 30, 14, 84, 2)], track: 'wrist', anchor: ['ankle', 'Feet planted'], gear: (j) => BAR(j, 7) }, {
    setup: { h: [55, 63], t: 180, a: [76, 83], w: [34, 36] },
    peak: { h: [55, 63], t: 180, a: [76, 83], elbow: [42, 72], w: [40, 57] },
    mistake: { h: [55, 55], t: 163, a: [76, 83], elbow: [45, 70], w: [47, 56] },
  }),
  make('ph_incline_db_press', 'supine', {
    props: [line(27, 57, 55, 72, 5), line(55, 70, 64, 70, 4), line(46, 72, 46, 84, 3)],
    held: 'weight',
    track: 'wrist',
    anchor: ['ankle', 'Feet planted'],
  }, {
    setup: { h: [56, 66], t: -150, a: [76, 83], w: [36, 28] },
    peak: { h: [56, 66], t: -150, a: [76, 83], elbow: [43, 66], w: [42, 52] },
    mistake: { h: [56, 62], t: -122, a: [76, 83], w: [58, 24] },
  }),
  make('pv_bb_ohp', 'standing', { track: 'wrist', anchor: ['ankle', 'Feet planted'], gear: (j) => BAR(j, 4) }, {
    setup: { ...UP, elbow: [56, 33], w: [58, 21] },
    peak: { ...UP, w: [52, -3.5] },
    mistake: { ...UP, h: [54, 45], t: -110, w: [40, -2] },
  }),
  make('pu_assisted_pullup', 'kneeling', {
    props: [line(78, -4, 78, 84, 3), line(52, 4, 78, 4, 2)],
    track: 'head',
    anchor: ['wrist', 'Hands on handles'],
    gear: (j) => [box(j.knee[0] - 8, j.knee[1] + 2, 16, 4), line(j.knee[0], j.knee[1] + 6, 78, j.knee[1] + 6, 2)],
  }, {
    setup: { h: [55, 54.4], t: -90, knee: [55, 74], a: [36, 70], w: [58, 4] },
    peak: { h: [52, 40], t: -90, knee: [52, 60], a: [33, 56], w: [58, 4] },
    mistake: { h: [52, 52], t: -84, hd: -40, knee: [53, 72], a: [34, 68], w: [58, 4] },
  }),
  make('pl_seated_cable_row', 'seated', {
    props: [box(24, 64, 26, 3), line(28, 67, 28, 84, 2), line(74, 66, 72, 82, 3), line(94, 36, 94, 84, 3)],
    band: [93, 50],
    track: 'wrist',
    anchor: ['ankle', 'Feet on plate'],
  }, {
    setup: { h: [36, 62], t: -88, a: [70, 74], w: [63, 47] },
    peak: { h: [36, 62], t: -92, a: [70, 74], w: [42, 51] },
    mistake: { h: [36, 62], t: -122, a: [70, 74], w: [34, 48] },
  }),
  make('ca_cable_crunch', 'kneeling', {
    props: [...mat, line(88, -4, 88, 84, 3)],
    band: [87, -2],
    track: 'head',
    anchor: ['knee', 'Knees planted'],
  }, {
    setup: { h: [50, 62], t: -84, knee: [50, 81], a: [30, 81], w: [61, 30] },
    peak: { h: [48, 62], t: -22, hd: 10, knee: [50, 81], a: [30, 81], w: [77, 50] },
    mistake: { h: [36, 70], t: -46, knee: [50, 81], a: [30, 81], w: [60, 47] },
  }),
  make('hg_back_extension', 'prone', {
    props: [line(43, 70, 58, 60, 6), line(50, 66, 46, 84, 3), line(17, 76, 25, 84, 3)],
    track: 'head',
    anchor: ['ankle', 'Heels secured'],
  }, {
    setup: folded([50.3, 55.7], -45, [22, 84]),
    peak: folded([50.3, 55.7], 30, [22, 84]),
    mistake: { ...folded([50.3, 55.7], -76, [22, 84]), hd: -105 },
  }),
  make('pv_cable_pushdown', 'standing', { props: [line(76, -4, 76, 84, 3)], band: [74, -2], track: 'wrist', anchor: ['ankle', 'Feet planted'] }, {
    setup: { ...UP, elbow: [52, 34.5], w: [63, 27] },
    peak: { ...UP, elbow: [52, 34.5], w: [56, 48] },
    mistake: { ...UP, h: [47, 45], t: -70, elbow: [66, 30], w: [67, 44] },
  }),
  // ---------- LOW IMPACT / CARDIO ----------
  make('cd_upright_bike', 'seated', { props: bikeProps, track: 'ankle', anchor: ['hip', 'Hips on saddle'] }, {
    setup: { h: [42, 60], t: -68, a: [56, 80], a2: [56, 66], w: [70, 43], w2: [69, 43] },
    peak: { h: [42, 60], t: -68, a: [56, 66], a2: [56, 80], w: [70, 43], w2: [69, 43] },
    finish: { h: [42, 60], t: -68, a: [63, 73], a2: [49, 73], w: [70, 43], w2: [69, 43] },
    mistake: { h: [42, 68], t: -60, a: [56, 80], a2: [56, 66], w: [70, 46] },
  }),
  make('cd_elliptical', 'standing', {
    props: [disc([82, 72], 10), line(70, 72, 66, 22, 2), line(20, 83, 84, 83, 2)],
    track: 'ankle',
    anchor: ['hip', 'Hips level'],
    gear: (j) => [j.ankle, j.ankle2 ?? j.ankle].map(([x, y]) => line(x - 5, y + 2, x + 7, y + 2, 2.4)),
  }, {
    setup: { h: [48, 41], t: -87, a: [60, 76], a2: [39, 79], w: [67, 30], w2: [62, 34] },
    peak: { h: [48, 41], t: -87, a: [39, 79], a2: [60, 76], w: [62, 34], w2: [67, 30] },
    finish: { h: [48, 41], t: -87, a: [50, 72], a2: [50, 80], w: [65, 32], w2: [65, 32] },
    mistake: { h: [44, 44], t: -52, hd: -30, a: [60, 78], a2: [38, 76], w: [67, 40] },
  }),
  make('cd_rowing_erg', 'seated', {
    props: rower,
    band: [85, 56],
    track: 'hip',
    anchor: ['ankle', 'Feet strapped'],
    gear: (j) => [box(j.hip[0] - 5, j.hip[1] + 3, 10, 3)],
  }, {
    setup: { h: [52, 66], t: -68, a: [70, 69], w: [80, 52] },
    peak: { h: [34, 66], t: -106, a: [70, 69], w: [40, 53] },
    mistake: { h: [52, 66], t: -68, a: [70, 69], w: [61, 50] },
  }),
  make('cd_water_walk', 'standing', { props: water, track: 'ankle', anchor: ['ankle', 'Start spot'] }, {
    setup: { ...UP, h: [50, 45], a: [50, 84], w: [58, 46], a2: [50, 84], w2: [44, 46] },
    peak: { h: [50, 47], t: -87, a: [66, 83], a2: [34, 82], w: [36, 42], w2: [72, 36] },
    finish: { h: [50, 47], t: -87, a: [34, 82], a2: [66, 83], w: [72, 36], w2: [36, 42] },
    mistake: { h: [44, 49], t: -52, a: [62, 83], a2: [32, 80], w: [74, 48], w2: [52, 58] },
  }),
  make('cd_seated_boxing', 'seated', { props: chairProps, track: 'wrist', anchor: ['ankle', 'Feet planted'] }, {
    setup: { ...SIT, w: [59, 35], w2: [56, 37] },
    peak: { ...SIT, t: -86, w: [75, 38], w2: [56, 37] },
    finish: { ...SIT, t: -86, w: [59, 35], w2: [75, 38] },
    mistake: { ...SIT, t: -66, hd: -45, w: [83, 44], w2: [62, 48] },
  }),
  make('hg_standing_hip_ext', 'standing', { props: [box(72, 46, 24, 4), line(86, 50, 86, 84, 3)], track: 'ankle', anchor: ['wrist', 'Hand on counter'] }, {
    setup: { h: [56, 44.4], t: -82, a: [56, 84], a2: [57, 84], w: [74, 45] },
    peak: { h: [56, 44.4], t: -78, a: [32, 76], a2: [57, 84], w: [74, 45] },
    mistake: { h: [61, 46], t: -98, a: [30, 62], a2: [58, 84], w: [73, 45] },
  }),
  make('cd_tai_chi', 'standing', { track: 'wrist', anchor: ['ankle', 'Feet rooted'] }, {
    setup: { h: [45, 50], t: -90, a: [62, 84], a2: [34, 84], w: [58, 40], w2: [56, 43] },
    peak: { h: [54, 50], t: -90, a: [62, 84], a2: [34, 84], w: [76, 26], w2: [70, 32] },
    finish: { h: [44, 50], t: -90, a: [62, 84], a2: [34, 84], w: [64, 52], w2: [58, 54] },
    mistake: { h: [49, 44.6], t: -76, a: [62, 84], a2: [34, 84], w: [72, 2], w2: [30, 30] },
  }),
  make('cd_jog', 'standing', { track: 'ankle', anchor: ['ankle', 'Land under hips'] }, {
    setup: { h: [48, 45], t: -80, a: [54, 82], a2: [26, 70], w: [66, 32], w2: [40, 42] },
    peak: { h: [50, 42], t: -80, a: [28, 70], a2: [66, 74], w: [42, 40], w2: [68, 30] },
    finish: { h: [48, 45], t: -80, a: [26, 70], a2: [54, 82], w: [40, 42], w2: [66, 32] },
    mistake: { h: [42, 49], t: -94, a: [74, 82], a2: [26, 76], w: [62, 36], w2: [28, 40] },
  }),
  make('cd_stair_climb', 'standing', { props: stairs, track: 'hip', anchor: ['ankle', 'Whole foot on step'] }, {
    setup: { h: [44, 46], t: -82, a: [62, 72], a2: [40, 82], w: [58, 39], w2: [40, 44] },
    peak: { h: [54, 36], t: -84, a: [62, 72], a2: [48, 66], w: [52, 34], w2: [72, 28] },
    finish: { h: [59, 33], t: -86, a: [62, 72], a2: [60, 72], w: [62, 37], w2: [60, 37] },
    mistake: { h: [44, 46], t: -50, hd: -30, a: [62, 72], a2: [40, 82], w: [74, 31] },
  }),
  // ---------- MOBILITY ----------
  make('mb_worlds_greatest', 'kneeling', { props: mat, track: 'wrist', anchor: ['ankle', 'Front foot planted'] }, {
    setup: { h: [44, 66], t: -14, a: [72, 81], w: [68, 81], knee2: [27, 79], a2: [9, 80], w2: [66, 81] },
    peak: { h: [44, 66], t: -22, a: [72, 81], w: [68, 33], knee2: [27, 79], a2: [9, 80], w2: [66, 81] },
    mistake: { h: [46, 68], t: -4, hd: 25, a: [66, 72], w: [58, 44], knee2: [29, 80], a2: [11, 80], w2: [70, 81] },
  }),
  make('mb_half_kneel_hip_flexor', 'kneeling', {
    props: mat,
    anchor: ['ankle', 'Front foot planted'],
    arrows: { setup: [[50, 70, 60, 70]] },
  }, {
    setup: { h: [46, 62], t: -90, a: [70, 81], w: [58, 57], knee2: [43, 81], a2: [23, 81] },
    peak: { h: [53, 64], t: -90, a: [70, 81], w: [65, 59], knee2: [43, 81], a2: [23, 81] },
    mistake: { h: [56, 66], t: -112, a: [70, 81], w: [60, 58], knee2: [43, 81], a2: [23, 81] },
  }),
  make('mb_elevated_hamstring', 'standing', { props: [box(70, 72, 18, 12)], track: 'head', anchor: ['ankle', 'Heel on step'] }, {
    setup: { h: [46, 46], t: -86, a: [76, 70], a2: [46, 84], w: [58, 48] },
    peak: { h: [44, 47], t: -48, a: [76, 70], a2: [46, 84], w: [66, 56] },
    mistake: { h: [46, 46], t: -34, hd: 35, a: [76, 70], a2: [46, 84], w: [76, 62] },
  }),
  make('mb_wall_calf', 'standing', { props: [wallAt(80)], track: 'hip', anchor: ['ankle', 'Back heel down'], gear: (j) => [foot(j.ankle)] }, {
    setup: { h: [47, 50], t: -76, a: [30, 82], a2: [62, 84], w: [79.5, 30] },
    peak: { h: [53, 52], t: -74, a: [30, 82], a2: [62, 84], w: [79.5, 31] },
    mistake: { h: [54, 48], t: -74, a: [34, 76], a2: [62, 84], w: [79.5, 28] },
  }),
  make('mb_doorway_pec', 'standing', { props: [line(36, -4, 36, 84, 3)], track: 'hip', anchor: ['wrist', 'Forearm on frame'] }, {
    setup: { h: [46, 44.4], t: -90, a: [56, 84], a2: [43, 84], elbow: [36, 27], w: [37, 13] },
    peak: { h: [52, 45], t: -90, a: [58, 84], a2: [43, 84], elbow: [38, 25], w: [37, 12] },
    mistake: { h: [52, 47], t: -64, a: [58, 84], a2: [43, 84], elbow: [46, 27], w: [37, 18] },
  }),
  make('mb_childs_pose', 'kneeling', { props: mat, track: 'hip', anchor: ['knee', 'Knees stay down'] }, {
    setup: { h: [55, 62], t: -90, knee: [56, 81], a: [36, 81], w: [64, 62] },
    peak: { h: [40, 72], t: 8, hd: 14, knee: [57, 81], a: [36, 81], w: [91, 81] },
    mistake: { h: [48, 66], t: -14, hd: -50, knee: [56, 81], a: [36, 81], w: [86, 80] },
  }),
];
