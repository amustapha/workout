import type { MovementVariant, Posture } from '../domain/types';
import { getVariantById } from './catalog';
import { EXPANDED_POSES } from './illustration-poses-expanded';

// Pure-TS articulated keyframe poses (side view, figure faces right). Angles are screen degrees:
// 0 = right, 90 = down, -90 = up. Joint positions are resolved once by forward kinematics.

export const FRAME_KEYS = ['setup', 'peak', 'finish', 'mistake'] as const;
export type FrameKey = (typeof FRAME_KEYS)[number];

export const FRAME_LABELS: Record<FrameKey, string> = {
  setup: 'Setup',
  peak: 'Peak',
  finish: 'Finish',
  mistake: 'Mistake',
};

export type Pt = readonly [number, number];
export type CameraAngle = 'side' | 'front';

export const ILLUSTRATION_VIEWBOX = { x: 0, y: -8, width: 100, height: 98 } as const;
export const ILLUSTRATION_GROUND_Y = 84;

export type Shape =
  | { t: 'rect'; x: number; y: number; w: number; h: number }
  | { t: 'line'; x1: number; y1: number; x2: number; y2: number; w?: number }
  | { t: 'circle'; cx: number; cy: number; r: number };

export interface FrameSpec {
  hip?: Pt;
  ankle?: Pt;
  dy?: number;
  torso: number;
  head?: number;
  thigh: number;
  shin: number;
  thigh2?: number;
  shin2?: number;
  upper: number;
  fore: number;
  upper2?: number;
  fore2?: number;
}

export interface Joints {
  hip: Pt;
  neck: Pt;
  head: Pt;
  shoulder: Pt;
  elbow: Pt;
  wrist: Pt;
  knee: Pt;
  ankle: Pt;
  elbow2?: Pt;
  wrist2?: Pt;
  knee2?: Pt;
  ankle2?: Pt;
}

export interface Arrow {
  from: Pt;
  to: Pt;
}

export interface PoseFrame {
  key: FrameKey;
  joints: Joints;
  arrows: Arrow[];
  shapes: Shape[];
}

export interface Landmark {
  x: number;
  y: number;
  label: string;
}

export interface IllustrationPose {
  assetSetId: string;
  variantId: string;
  posture: Posture;
  camera: CameraAngle;
  props: Shape[];
  held?: 'weight';
  /** Fixed anchor (e.g. a cable/band attachment) drawn as a line to the wrist. */
  band?: Pt;
  landmark: Landmark;
  /** Optional dynamic gear generator derived from the current frame's joints. */
  gear?: (j: Joints) => Shape[];
  /** Optional keyframe-specific extra shapes (e.g. moving leg-press sled). */
  extra?: Partial<Record<FrameKey, Shape[]>>;
  frames: Record<FrameKey, PoseFrame>;
}

const LEN = { torso: 26, shoulder: 23.4, thigh: 20, shin: 20, upper: 14, fore: 14, head: 8 } as const;

function vec(deg: number, len: number): Pt {
  const r = (deg * Math.PI) / 180;
  return [len * Math.cos(r), len * Math.sin(r)];
}

function add(a: Pt, b: Pt): Pt {
  return [round(a[0] + b[0]), round(a[1] + b[1])];
}

function round(n: number): number {
  return Math.round(n * 10) / 10;
}

export function resolveJoints(f: FrameSpec): Joints {
  const dy = f.dy ?? 0;
  let hip: Pt;
  if (f.hip) hip = f.hip;
  else {
    const a = f.ankle ?? [50, 84];
    const t = vec(f.thigh, LEN.thigh);
    const s = vec(f.shin, LEN.shin);
    hip = [a[0] - t[0] - s[0], a[1] - t[1] - s[1]];
  }
  hip = [round(hip[0]), round(hip[1] + dy)];
  const neck = add(hip, vec(f.torso, LEN.torso));
  const shoulder = add(hip, vec(f.torso, LEN.shoulder));
  const elbow = add(shoulder, vec(f.upper, LEN.upper));
  const knee = add(hip, vec(f.thigh, LEN.thigh));
  const joints: Joints = {
    hip,
    neck,
    head: add(neck, vec(f.head ?? f.torso, LEN.head)),
    shoulder,
    elbow,
    wrist: add(elbow, vec(f.fore, LEN.fore)),
    knee,
    ankle: add(knee, vec(f.shin, LEN.shin)),
  };
  if (f.upper2 !== undefined) {
    joints.elbow2 = add(shoulder, vec(f.upper2, LEN.upper));
    joints.wrist2 = add(joints.elbow2, vec(f.fore2 ?? f.upper2, LEN.fore));
  }
  if (f.thigh2 !== undefined) {
    joints.knee2 = add(hip, vec(f.thigh2, LEN.thigh));
    joints.ankle2 = add(joints.knee2, vec(f.shin2 ?? f.thigh2, LEN.shin));
  }
  return joints;
}

// ---------- posture bases ----------

type Over = Partial<FrameSpec>;

const stand = (o: Over = {}): FrameSpec => ({
  ...(o.hip ? {} : { ankle: [50, 84] as Pt }),
  torso: -90, thigh: 90, shin: 90, upper: 92, fore: 90, ...o,
});
const seat = (o: Over = {}): FrameSpec => ({
  hip: [46, 62], torso: -90, thigh: 0, shin: 90, upper: 85, fore: 20, ...o,
});
const lie = (o: Over = {}): FrameSpec => ({
  ...(o.ankle ? {} : { hip: [52, 78] as Pt }),
  torso: 180, thigh: 0, shin: 0, upper: 5, fore: 5, ...o,
});
/** Prone / inclined plank with feet planted: body line at `ang` degrees above horizontal. */
const plank = (ang: number, feet: Pt, o: Over = {}): FrameSpec => ({
  ankle: feet, torso: -ang, thigh: 180 - ang, shin: 180 - ang, upper: 90, fore: 90, ...o,
});

const STRIDE_A: Over = { ankle: [60, 84], thigh: 60, shin: 85, thigh2: 105, shin2: 125 };
const STRIDE_B: Over = { hip: [48.3, 46.8], thigh: 105, shin: 125, thigh2: 60, shin2: 85 };

// ---------- props ----------

const chair = (back = true): Shape[] => [
  { t: 'rect', x: 32, y: 64, w: 30, h: 2 },
  { t: 'line', x1: 34, y1: 66, x2: 34, y2: 84 },
  { t: 'line', x1: 60, y1: 66, x2: 60, y2: 84 },
  ...(back ? [{ t: 'line', x1: 32, y1: 64, x2: 32, y2: 34, w: 2 } as Shape] : []),
];
const wall = (x: number): Shape[] => [{ t: 'rect', x, y: -6, w: 6, h: 90 }];
const mat: Shape[] = [{ t: 'rect', x: 2, y: 82, w: 96, h: 2.5 }];

// ---------- authoring ----------

export interface PoseInput {
  id: string;
  posture: Posture;
  camera?: CameraAngle;
  props?: Shape[];
  held?: 'weight';
  band?: Pt;
  track?: 'hip' | 'wrist' | 'knee' | 'ankle' | 'ankle2' | 'head';
  anchor: ['ankle' | 'hip' | 'wrist' | 'knee', string];
  setup: FrameSpec;
  peak: FrameSpec;
  finish?: FrameSpec;
  mistake: FrameSpec;
  /** Equipment that moves with the figure, derived from each frame's joints. */
  gear?: (j: Joints) => Shape[];
  extra?: Partial<Record<FrameKey, Shape[]>>;
  arrows?: Partial<Record<FrameKey, Array<[number, number, number, number]>>>;
}

function dist(a: Pt, b: Pt): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1]);
}

function build(p: PoseInput): IllustrationPose {
  const variant = getVariantById(p.id);
  if (!variant) throw new Error(`Unknown variant for illustration: ${p.id}`);
  const specs: Record<FrameKey, FrameSpec> = {
    setup: p.setup,
    peak: p.peak,
    finish: p.finish ?? p.setup,
    mistake: p.mistake,
  };
  const joints = {} as Record<FrameKey, Joints>;
  for (const k of FRAME_KEYS) joints[k] = resolveJoints(specs[k]);

  const arrowFor = (a: FrameKey, b: FrameKey): Arrow[] => {
    if (!p.track) return [];
    const from = joints[a][p.track] ?? joints[a].ankle;
    const to = joints[b][p.track] ?? joints[b].ankle;
    return dist(from, to) >= 4 ? [{ from, to }] : [];
  };
  const custom = (k: FrameKey): Arrow[] =>
    (p.arrows?.[k] ?? []).map(([x1, y1, x2, y2]) => ({ from: [x1, y1], to: [x2, y2] }));

  const frame = (key: FrameKey, arrows: Arrow[]): PoseFrame => ({
    key,
    joints: joints[key],
    arrows: [...arrows, ...custom(key)],
    shapes: [...(p.gear?.(joints[key]) ?? []), ...(p.extra?.[key] ?? [])],
  });
  const anchorPt = joints.setup[p.anchor[0]];
  return {
    assetSetId: variant.assetSetId,
    variantId: variant.id,
    posture: p.posture,
    camera: p.camera ?? 'side',
    props: p.props ?? [],
    held: p.held,
    band: p.band,
    landmark: { x: anchorPt[0], y: anchorPt[1], label: p.anchor[1] },
    gear: p.gear,
    extra: p.extra,
    frames: {
      setup: frame('setup', arrowFor('setup', 'peak')),
      peak: frame('peak', arrowFor('peak', 'finish')),
      finish: frame('finish', []),
      mistake: frame('mistake', []),
    },
  };
}

const deep = (ankleX: number): Over => ({ ankle: [ankleX, 84], shin: 112, thigh: 10, torso: -68 });
const lunge = (o: Over = {}): Over => ({
  ankle: [62, 84], shin: 105, thigh: 5, thigh2: 100, shin2: 178, torso: -90, ...o,
});

const POSES: readonly PoseInput[] = [
  {
    id: 'sq_chair_sit_to_stand', posture: 'seated', props: chair(), track: 'hip',
    anchor: ['ankle', 'Feet planted'],
    setup: seat({ torso: -72, upper: 70, fore: 30 }),
    peak: stand({ ankle: [66, 84], torso: -86, upper: 75, fore: 25 }),
    finish: seat({ torso: -88 }),
    mistake: seat({ torso: -112, upper: 70, fore: 30 }),
  },
  {
    id: 'sq_box', posture: 'standing', props: [{ t: 'rect', x: 26, y: 64, w: 20, h: 20 }], track: 'hip',
    anchor: ['ankle', 'Feet planted'],
    setup: stand({ ankle: [58, 84], upper: 20, fore: 10 }),
    peak: stand({ ankle: [58, 84], shin: 100, thigh: 5, torso: -72, upper: 10, fore: 5 }),
    mistake: stand({ ankle: [58, 84], shin: 100, thigh: 5, torso: -42 }),
  },
  {
    id: 'sq_goblet', posture: 'standing', held: 'weight', track: 'hip', anchor: ['ankle', 'Feet planted'],
    setup: stand({ upper: 100, fore: -40 }),
    peak: stand({ ...deep(50), upper: 100, fore: -40 }),
    mistake: stand({ ankle: [50, 84], shin: 95, thigh: 20, torso: -45, upper: 100, fore: -40 }),
  },
  {
    id: 'sq_leg_press', posture: 'seated', camera: 'side', track: 'ankle', anchor: ['hip', 'Hips on pad'],
    props: [
      { t: 'line', x1: 14, y1: 70, x2: 42, y2: 70, w: 3 },
      { t: 'line', x1: 30, y1: 68, x2: 4, y2: 36, w: 3 },
      { t: 'line', x1: 14, y1: 72, x2: 80, y2: 52 },
    ],
    setup: seat({ hip: [30, 66], torso: -132, thigh: -48, shin: 40, upper: 70, fore: 10 }),
    peak: seat({ hip: [30, 66], torso: -132, thigh: -22, shin: -15, upper: 70, fore: 10 }),
    mistake: seat({ hip: [30, 66], torso: -132, thigh: -75, shin: 30, upper: 70, fore: 10 }),
    extra: {
      setup: [{ t: 'line', x1: 62, y1: 48, x2: 64, y2: 80, w: 4 }],
      peak: [{ t: 'line', x1: 72, y1: 42, x2: 74, y2: 68, w: 4 }],
      finish: [{ t: 'line', x1: 62, y1: 48, x2: 64, y2: 80, w: 4 }],
      mistake: [{ t: 'line', x1: 56, y1: 40, x2: 58, y2: 66, w: 4 }],
    },
  },
  {
    id: 'sq_jump', posture: 'standing', track: 'hip', anchor: ['ankle', 'Take-off spot'],
    setup: stand({ shin: 115, thigh: 15, torso: -58, upper: 140, fore: 130 }),
    peak: stand({ ankle: [50, 72], torso: -92, upper: 20, fore: -25 }),
    finish: stand({ shin: 105, thigh: 10, torso: -62, upper: 60, fore: 30 }),
    mistake: stand({ torso: -80 }),
  },
  {
    id: 'hg_glute_bridge', posture: 'supine', props: mat, track: 'hip', anchor: ['ankle', 'Feet planted'],
    setup: lie({ ankle: [84, 80], thigh: -50, shin: 55, upper: 15, fore: 10 }),
    peak: lie({ ankle: [84, 80], thigh: 0, shin: 95, torso: 155, upper: 20, fore: 15 }),
    mistake: lie({ ankle: [84, 80], thigh: -15, shin: 100, torso: 168, upper: 20, fore: 15 }),
  },
  {
    id: 'hg_wall_tap', posture: 'standing', props: wall(39), track: 'hip', anchor: ['ankle', 'Feet planted'],
    setup: stand({ ankle: [56, 84] }),
    peak: stand({ ankle: [56, 84], shin: 100, thigh: 55, torso: -30 }),
    mistake: stand({ ankle: [56, 84], shin: 115, thigh: 20, torso: -70 }),
  },
  {
    id: 'hg_db_rdl', posture: 'standing', held: 'weight', track: 'wrist', anchor: ['ankle', 'Feet planted'],
    setup: stand({ ankle: [54, 84] }),
    peak: stand({ ankle: [56, 84], shin: 100, thigh: 60, torso: -12, upper: 95, fore: 95 }),
    mistake: stand({ ankle: [56, 84], shin: 92, thigh: 85, torso: -4, upper: 110, fore: 100 }),
  },
  {
    id: 'hg_trap_bar_dl', posture: 'standing', held: 'weight', track: 'hip', anchor: ['ankle', 'Feet planted'],
    props: [{ t: 'line', x1: 20, y1: 80, x2: 80, y2: 80, w: 2 }],
    setup: stand({ shin: 105, thigh: 30, torso: -50 }),
    peak: stand(),
    mistake: stand({ shin: 92, thigh: 75, torso: -30, upper: 100, fore: 100 }),
  },
  {
    id: 'hg_kb_swing', posture: 'standing', held: 'weight', track: 'wrist', anchor: ['ankle', 'Feet planted'],
    setup: stand({ shin: 100, thigh: 60, torso: -25, upper: 120, fore: 115 }),
    peak: stand({ torso: -92, upper: 0, fore: -5 }),
    finish: stand({ shin: 98, thigh: 62, torso: -22, upper: 125, fore: 120 }),
    mistake: stand({ shin: 112, thigh: 15, torso: -60, upper: -20, fore: -30 }),
  },
  {
    id: 'lg_step_up_low', posture: 'standing', props: [{ t: 'rect', x: 56, y: 78, w: 28, h: 6 }], track: 'hip',
    anchor: ['ankle', 'Lead foot on step'],
    setup: { ankle: [64, 78], torso: -82, thigh: 60, shin: 59, thigh2: 98, shin2: 98, upper: 90, fore: 70 },
    peak: { ankle: [64, 78], torso: -90, thigh: 90, shin: 90, thigh2: 20, shin2: 100, upper: 70, fore: 60 },
    finish: { ankle: [64, 78], torso: -90, thigh: 90, shin: 90, thigh2: 92, shin2: 92, upper: 90, fore: 90 },
    mistake: { ankle: [64, 78], torso: -52, thigh: 60, shin: 59, thigh2: 98, shin2: 98, upper: 90, fore: 70 },
  },
  {
    id: 'lg_split_squat_static', posture: 'standing', props: [{ t: 'rect', x: 84, y: 22, w: 3, h: 62 }],
    track: 'hip', anchor: ['ankle', 'Front foot planted'],
    setup: { ankle: [62, 84], shin: 100, thigh: 60, thigh2: 112, shin2: 120, torso: -90, upper: 40, fore: 10 },
    peak: lunge({ upper: 40, fore: 10 }) as FrameSpec,
    mistake: lunge({ shin: 125, thigh: 10, torso: -75, upper: 40, fore: 10 }) as FrameSpec,
  },
  {
    id: 'lg_reverse_lunge', posture: 'standing', held: 'weight', track: 'ankle2', anchor: ['ankle', 'Front foot planted'],
    setup: stand({ ankle: [62, 84], thigh2: 90, shin2: 90 }),
    peak: lunge({ upper: 92, fore: 90 }) as FrameSpec,
    mistake: lunge({ shin: 125, thigh: 10, torso: -60, upper: 92, fore: 90 }) as FrameSpec,
  },
  {
    id: 'ph_wall_pushup', posture: 'standing', props: wall(94), track: 'head', anchor: ['wrist', 'Hands on wall'],
    setup: plank(70, [44, 84], { upper: 0, fore: 0 }),
    peak: plank(52, [44, 84], { upper: 70, fore: -68 }),
    mistake: { ankle: [44, 84], torso: -58, thigh: 112, shin: 118, upper: 70, fore: -68 },
  },
  {
    id: 'ph_incline_pushup', posture: 'standing', props: [{ t: 'rect', x: 56, y: 74, w: 42, h: 10 }], track: 'head',
    anchor: ['wrist', 'Hands on counter'],
    setup: plank(38, [14, 84]),
    peak: plank(26, [14, 84], { upper: 125, fore: 25 }),
    mistake: plank(38, [14, 84], { torso: -30, thigh: 150, shin: 145 }),
  },
  {
    id: 'ph_floor_pushup', posture: 'prone', props: mat, track: 'head', anchor: ['ankle', 'Toes planted'],
    setup: plank(24, [10, 81]),
    peak: plank(8, [10, 81], { upper: 160, fore: 17 }),
    mistake: plank(24, [10, 81], { torso: -35, thigh: 150, shin: 158 }),
  },
  {
    id: 'pl_seated_band_row', posture: 'seated', props: chair(), band: [94, 46], track: 'wrist',
    anchor: ['ankle', 'Feet planted'],
    setup: seat({ upper: 5, fore: 0 }),
    peak: seat({ upper: 130, fore: 10 }),
    mistake: seat({ torso: -110, upper: 130, fore: 10 }),
  },
  {
    id: 'pl_standing_w_squeeze', posture: 'standing', track: 'wrist', anchor: ['ankle', 'Feet planted'],
    setup: stand({ upper: 50, fore: -20 }),
    peak: stand({ upper: 130, fore: -60 }),
    mistake: stand({ torso: -100, upper: 130, fore: -60 }),
  },
  {
    id: 'pl_chest_supported_row', posture: 'prone', held: 'weight', track: 'wrist', anchor: ['hip', 'Chest on bench'],
    props: [{ t: 'line', x1: 40, y1: 78, x2: 78, y2: 46, w: 8 }],
    setup: { hip: [48, 70], torso: -48, thigh: 172, shin: 150, upper: 95, fore: 92 },
    peak: { hip: [48, 70], torso: -48, thigh: 172, shin: 150, upper: 150, fore: 100 },
    mistake: { hip: [48, 70], torso: -64, thigh: 172, shin: 150, upper: 170, fore: 100 },
  },
  {
    id: 'pv_seated_wall_slide', posture: 'seated', props: [...wall(30), { t: 'rect', x: 28, y: 64, w: 30, h: 2 }, { t: 'line', x1: 30, y1: 66, x2: 30, y2: 84 }, { t: 'line', x1: 56, y1: 66, x2: 56, y2: 84 }],
    track: 'wrist', anchor: ['hip', 'Back on wall'],
    setup: seat({ hip: [42, 62], upper: 100, fore: -80 }),
    peak: seat({ hip: [42, 62], upper: -95, fore: -92 }),
    mistake: seat({ hip: [42, 62], torso: -100, upper: -70, fore: -50 }),
  },
  {
    id: 'pv_seated_db_press', posture: 'seated', held: 'weight', props: chair(), track: 'wrist',
    anchor: ['ankle', 'Feet planted'],
    setup: seat({ upper: 100, fore: -80 }),
    peak: seat({ upper: -92, fore: -92 }),
    mistake: seat({ torso: -105, upper: -75, fore: -75 }),
  },
  {
    id: 'pu_seated_band_pulldown', posture: 'seated', props: chair(), band: [62, -2], track: 'wrist',
    anchor: ['ankle', 'Feet planted'],
    setup: seat({ upper: -75, fore: -80 }),
    peak: seat({ upper: 110, fore: -60 }),
    finish: seat({ upper: -75, fore: -80 }),
    mistake: seat({ torso: -105, upper: 110, fore: -60 }),
  },
  {
    id: 'pu_lat_pulldown', posture: 'seated', band: [84, -4], track: 'wrist', anchor: ['hip', 'Thighs under pad'],
    props: [...chair(false), { t: 'rect', x: 44, y: 55, w: 24, h: 4 }, { t: 'line', x1: 84, y1: -4, x2: 84, y2: 70, w: 3 }],
    held: 'weight',
    setup: seat({ upper: -75, fore: -80 }),
    peak: seat({ upper: 110, fore: -60 }),
    mistake: seat({ torso: -105, upper: 110, fore: -60 }),
  },
  {
    id: 'ca_supine_heel_slide', posture: 'supine', props: mat, track: 'ankle2', anchor: ['ankle', 'Feet planted'],
    setup: lie({ thigh: -50, shin: 55, thigh2: -50, shin2: 55 }),
    peak: lie({ thigh: -50, shin: 55, thigh2: 0, shin2: 0 }),
    mistake: lie({ hip: [52, 74], torso: 176, thigh: -50, shin: 55, thigh2: 0, shin2: 0 }),
  },
  {
    id: 'ca_wall_plank', posture: 'standing', props: wall(92), anchor: ['wrist', 'Forearms on wall'],
    setup: plank(60, [46, 84], { upper: 20, fore: -80 }),
    peak: plank(65, [46, 84], { upper: 15, fore: -85 }),
    mistake: { ankle: [45, 84], torso: -65, thigh: 138, shin: 130, upper: 20, fore: -80 },
  },
  {
    id: 'ca_forearm_plank', posture: 'prone', props: mat, anchor: ['wrist', 'Forearms on floor'],
    setup: plank(10, [10, 79], { upper: 90, fore: 0 }),
    peak: plank(14, [10, 79], { upper: 90, fore: 0 }),
    mistake: plank(26, [10, 79], { upper: 90, fore: 0 }),
  },
  {
    id: 'cr_seated_pallof', posture: 'seated', props: chair(), band: [94, 46], track: 'wrist',
    anchor: ['ankle', 'Feet planted'],
    setup: seat({ upper: 100, fore: -20 }),
    peak: seat({ upper: 5, fore: 0 }),
    mistake: seat({ torso: -76, upper: 5, fore: 0 }),
  },
  {
    id: 'cl_suitcase_carry', posture: 'standing', held: 'weight', track: 'ankle', anchor: ['ankle', 'Start spot'],
    setup: stand(),
    peak: stand({ ...STRIDE_A }),
    finish: stand({ ...STRIDE_B }),
    mistake: stand({ torso: -78 }),
  },
  {
    id: 'cy_farmer_carry', posture: 'standing', held: 'weight', track: 'ankle', anchor: ['ankle', 'Start spot'],
    setup: stand({ upper2: 88, fore2: 90 }),
    peak: stand({ ...STRIDE_A, upper2: 88, fore2: 90 }),
    finish: stand({ ...STRIDE_B, upper2: 88, fore2: 90 }),
    mistake: stand({ torso: -76, head: -60, upper2: 88, fore2: 90 }),
  },
  {
    id: 'cd_seated_march', posture: 'seated', props: chair(), track: 'knee', anchor: ['ankle', 'Foot planted'],
    setup: seat({ thigh2: 0, shin2: 90 }),
    peak: seat({ thigh: -22, shin: 80, thigh2: 0, shin2: 90 }),
    finish: seat({ thigh: 0, shin: 90, thigh2: -22, shin2: 80 }),
    mistake: seat({ torso: -108, thigh: -22, shin: 80, thigh2: 0, shin2: 90 }),
  },
  {
    id: 'cd_recumbent_bike', posture: 'seated', track: 'ankle', anchor: ['hip', 'Back on seat'],
    props: [
      { t: 'line', x1: 20, y1: 70, x2: 46, y2: 70, w: 3 },
      { t: 'line', x1: 36, y1: 68, x2: 16, y2: 38, w: 3 },
      { t: 'circle', cx: 74, cy: 66, r: 8 },
      { t: 'line', x1: 74, y1: 66, x2: 74, y2: 84, w: 2 },
      { t: 'line', x1: 24, y1: 72, x2: 24, y2: 84, w: 2 },
    ],
    setup: seat({ hip: [44, 64], torso: -112, thigh: -5, shin: 10, thigh2: -40, shin2: 35, upper: 60, fore: 20 }),
    peak: seat({ hip: [44, 64], torso: -112, thigh: -40, shin: 35, thigh2: -5, shin2: 10, upper: 60, fore: 20 }),
    finish: seat({ hip: [44, 64], torso: -112, thigh: -8, shin: 35, thigh2: -40, shin2: 35, upper: 60, fore: 20 }),
    mistake: seat({ hip: [44, 64], torso: -112, thigh: -2, shin: 0, thigh2: -2, shin2: 0, upper: 60, fore: 20 }),
  },
  {
    id: 'cd_arm_ergometer', posture: 'seated', props: [...chair(false), { t: 'rect', x: 58, y: 48, w: 38, h: 4 }, { t: 'line', x1: 78, y1: 52, x2: 78, y2: 84 }, { t: 'circle', cx: 66, cy: 40, r: 7 }],
    track: 'wrist', anchor: ['ankle', 'Feet planted'],
    setup: seat({ upper: 0, fore: 0 }),
    peak: seat({ upper: -35, fore: 25 }),
    finish: seat({ upper: 60, fore: -40 }),
    mistake: seat({ torso: -76, upper: 0, fore: 0 }),
  },
  {
    id: 'cd_flat_walk', posture: 'standing', track: 'ankle', anchor: ['ankle', 'Start spot'],
    setup: stand({ upper2: 92, fore2: 90 }),
    peak: stand({ ...STRIDE_A, upper: 45, fore: 20, upper2: 130, fore2: 120 }),
    finish: stand({ ...STRIDE_B, upper: 130, fore: 120, upper2: 45, fore2: 20 }),
    mistake: stand({ ...STRIDE_A, torso: -72, head: -55, upper: 45, fore: 20, upper2: 130, fore2: 120 }),
  },
  {
    id: 'cd_incline_walk', posture: 'standing', track: 'ankle', anchor: ['ankle', 'Start spot'],
    props: [{ t: 'line', x1: 2, y1: 88, x2: 98, y2: 62, w: 3 }],
    setup: stand({ dy: -9, torso: -86, upper2: 92, fore2: 90 }),
    peak: stand({ ...STRIDE_A, dy: -9, torso: -84, upper: 45, fore: 20, upper2: 130, fore2: 120 }),
    finish: stand({ ...STRIDE_B, dy: -9, torso: -84, upper: 130, fore: 120, upper2: 45, fore2: 20 }),
    mistake: stand({ ...STRIDE_A, dy: -9, torso: -108, upper: 45, fore: 20, upper2: 130, fore2: 120 }),
  },
  {
    id: 'mb_seated_cat_cow', posture: 'seated', props: chair(false), track: 'head', anchor: ['ankle', 'Feet planted'],
    setup: seat({ upper: 70, fore: 30 }),
    peak: seat({ torso: -84, head: -70, upper: 70, fore: 30 }),
    finish: seat({ torso: -100, head: 70, upper: 70, fore: 30 }),
    mistake: seat({ torso: -125, head: 50, upper: 70, fore: 30 }),
  },
  {
    id: 'mb_seated_thoracic_turn', posture: 'seated', props: chair(false), track: 'wrist', anchor: ['ankle', 'Feet planted'],
    setup: seat({ upper: 70, fore: -160 }),
    peak: seat({ torso: -88, upper: 25, fore: -130 }),
    mistake: seat({ torso: -72, upper: 25, fore: -130 }),
  },
  {
    id: 'mb_ankle_rock', posture: 'standing', props: wall(74), track: 'knee', anchor: ['ankle', 'Foot planted'],
    setup: stand({ ankle: [56, 84], upper: 60, fore: -10 }),
    peak: stand({ ankle: [58, 84], shin: 125, thigh: 80, torso: -82, upper: 60, fore: -10 }),
    mistake: stand({ ankle: [58, 79], shin: 125, thigh: 80, torso: -82, upper: 60, fore: -10 }),
  },
  {
    id: 'mb_tandem_stance', posture: 'standing', props: wall(92), track: 'wrist', anchor: ['ankle', 'Front foot'],
    setup: stand({ ankle: [54, 84], thigh2: 100, shin2: 95 }),
    peak: stand({ ankle: [54, 84], thigh2: 100, shin2: 95, upper: 40, fore: 30 }),
    finish: stand({ ankle: [54, 84], thigh2: 100, shin2: 95 }),
    mistake: stand({ ankle: [54, 84], thigh2: 118, shin2: 100 }),
  },
  {
    id: 'mb_pursed_lip_breathing', posture: 'seated', props: chair(), anchor: ['ankle', 'Feet planted'],
    setup: seat({ upper: 95, fore: -10 }),
    peak: seat({ torso: -92, upper: 95, fore: -10 }),
    finish: seat({ upper: 95, fore: -10 }),
    mistake: seat({ torso: -80, upper: 95, fore: -10 }),
    arrows: { peak: [[53, 50, 61, 50]], finish: [[58, 30, 74, 30]] },
  },
  {
    id: 'mb_box_breathing', posture: 'seated', props: chair(), anchor: ['ankle', 'Feet planted'],
    setup: seat({ upper: 70, fore: 30 }),
    peak: seat({ torso: -92, upper: 70, fore: 30 }),
    finish: seat({ upper: 70, fore: 30 }),
    mistake: seat({ torso: -118, upper: 70, fore: 30 }),
    arrows: { setup: [[76, 54, 76, 36]], finish: [[76, 36, 76, 54]] },
    extra: { peak: [{ t: 'rect', x: 72, y: 38, w: 10, h: 10 }] },
  },
];

export const ILLUSTRATION_POSES: readonly IllustrationPose[] = [...POSES, ...EXPANDED_POSES].map(build);

const BY_ASSET: ReadonlyMap<string, IllustrationPose> = new Map(
  ILLUSTRATION_POSES.map((p) => [p.assetSetId, p]),
);

export function getIllustrationPose(assetSetId: string): IllustrationPose | undefined {
  return BY_ASSET.get(assetSetId);
}

/** Screen-reader caption for one keyframe, drawn from the variant's own instructions. */
export function getFrameCaption(variant: MovementVariant, key: FrameKey): string {
  const { setup, steps, commonMistakes } = variant.instructions;
  switch (key) {
    case 'setup':
      return `Setup. ${setup[0] ?? variant.name}`;
    case 'peak':
      return `Peak. ${steps[1] ?? steps[0] ?? variant.name}`;
    case 'finish':
      return `Finish. ${steps[steps.length - 1] ?? variant.name}`;
    case 'mistake': {
      const m = commonMistakes[0];
      return m ? `Common mistake. ${m.mistake}. Fix: ${m.fix}` : 'Common mistake. Avoid rushing or losing control.';
    }
  }
}
