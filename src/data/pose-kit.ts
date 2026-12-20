import type { FrameSpec, Pt, Shape } from './illustration-poses';

// Authoring helpers: describe a frame by where joints should be, and solve the limb angles.
// Segment lengths match the forward kinematics in illustration-poses.

const LEN = { shoulder: 23.4, thigh: 20, shin: 20, upper: 14, fore: 14 } as const;

export interface JointTargets {
  /** Hip position. */
  h: Pt;
  /** Torso angle in degrees (-90 = upright, 0 = facing right). */
  t: number;
  /** Head angle, when it differs from the torso. */
  hd?: number;
  /** Near ankle, with an optional explicit knee; `k` picks the bend side otherwise. */
  a: Pt;
  knee?: Pt;
  k?: 1 | -1;
  a2?: Pt;
  knee2?: Pt;
  k2?: 1 | -1;
  /** Near wrist, with an optional explicit elbow; `e` picks the bend side otherwise. */
  w: Pt;
  elbow?: Pt;
  e?: 1 | -1;
  w2?: Pt;
  elbow2?: Pt;
  e2?: 1 | -1;
}

function degrees(from: Pt, to: Pt): number {
  return (Math.atan2(to[1] - from[1], to[0] - from[0]) * 180) / Math.PI;
}

function step(from: Pt, deg: number, len: number): Pt {
  const r = (deg * Math.PI) / 180;
  return [from[0] + len * Math.cos(r), from[1] + len * Math.sin(r)];
}

/** Two-segment solve: returns the angles of both segments reaching from `root` toward `target`. */
function limb(root: Pt, target: Pt, l1: number, l2: number, bend: 1 | -1, mid?: Pt): [number, number] {
  if (mid) {
    const first = degrees(root, mid);
    return [first, degrees(step(root, first, l1), target)];
  }
  const span = Math.hypot(target[0] - root[0], target[1] - root[1]);
  const d = Math.min(l1 + l2 - 0.01, Math.max(Math.abs(l1 - l2) + 0.01, span));
  const aim = degrees(root, target);
  const inner = (Math.acos((d * d + l1 * l1 - l2 * l2) / (2 * d * l1)) * 180) / Math.PI;
  const first = aim - bend * inner;
  return [first, degrees(step(root, first, l1), step(root, aim, d))];
}

export function shoulderOf(hip: Pt, torso: number): Pt {
  return step(hip, torso, LEN.shoulder);
}

export function pose(o: JointTargets): FrameSpec {
  const shoulder = shoulderOf(o.h, o.t);
  const [thigh, shin] = limb(o.h, o.a, LEN.thigh, LEN.shin, o.k ?? 1, o.knee);
  const [upper, fore] = limb(shoulder, o.w, LEN.upper, LEN.fore, o.e ?? -1, o.elbow);
  const spec: FrameSpec = { hip: o.h, torso: o.t, head: o.hd, thigh, shin, upper, fore };
  if (o.a2) [spec.thigh2, spec.shin2] = limb(o.h, o.a2, LEN.thigh, LEN.shin, o.k2 ?? 1, o.knee2);
  if (o.w2) [spec.upper2, spec.fore2] = limb(shoulder, o.w2, LEN.upper, LEN.fore, o.e2 ?? -1, o.elbow2);
  return spec;
}

// ---------- equipment shapes ----------

export const line = (x1: number, y1: number, x2: number, y2: number, w?: number): Shape => ({ t: 'line', x1, y1, x2, y2, w });
export const box = (x: number, y: number, w: number, h: number): Shape => ({ t: 'rect', x, y, w, h });
export const disc = ([cx, cy]: Pt, r: number): Shape => ({ t: 'circle', cx, cy, r });
export const dumbbell = ([x, y]: Pt): Shape => box(x - 3.5, y - 2, 7, 4);
export const link = (a: Pt, b: Pt): Shape => line(a[0], a[1], b[0], b[1], 1.4);
export const foot = ([x, y]: Pt): Shape => line(x, y, x + 7, Math.min(84, y + 5), 2.4);
