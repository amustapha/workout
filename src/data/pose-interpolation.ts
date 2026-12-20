import type { MovementVariant, Posture } from '../domain/types';
import { getVariantById } from './catalog';
import {
  ILLUSTRATION_VIEWBOX,
  type Arrow,
  type FrameKey,
  type IllustrationPose,
  type Joints,
  type Pt,
  type Shape,
} from './illustration-poses';

export type AnimationPhase = 'lowering' | 'lifting' | 'moving' | 'peak' | 'returning' | 'hold';

export const PHASE_LABELS: Record<AnimationPhase, string> = {
  lowering: 'Lowering',
  lifting: 'Lifting',
  moving: 'Moving',
  peak: 'Peak',
  returning: 'Returning',
  hold: 'Hold & Breathe',
};

export interface BreathingCue {
  cx: number;
  cy: number;
  radius: number;
  opacity: number;
}

export interface ReducedMotionStop {
  label: string;
  progress: number;
}

export interface InterpolatedPoseFrame {
  progress: number;
  phase: AnimationPhase;
  phaseLabel: string;
  isIsometric: boolean;
  joints: Joints;
  shapes: Shape[];
  arrows: Arrow[];
  breathingCue?: BreathingCue;
}

export interface PoseBoundsReport {
  minX: number;
  maxX: number;
  minY: number;
  maxY: number;
  allFinite: boolean;
  withinViewBox: boolean;
  maxLimbStretchRatio: number;
}

const HEAD_RADIUS = 5.5;
const DISTINCT_FRAME_THRESHOLD = 1.0;
const SYNTHETIC_ISOMETRIC_THRESHOLD = 1.0;
const PLANTED_JOINT_THRESHOLD = 0.5;
const MIN_CYCLE_MS = 2400;
const MAX_CYCLE_MS = 3600;

const REQUIRED_JOINT_KEYS = ['hip', 'neck', 'head', 'shoulder', 'elbow', 'wrist', 'knee', 'ankle'] as const;

function round1(n: number): number {
  return Math.round(n * 10) / 10;
}

function clamp(v: number, lo: number, hi: number): number {
  if (v < lo) return lo;
  if (v > hi) return hi;
  return v;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function lerpPt(a: Pt, b: Pt, t: number): Pt {
  return [round1(lerp(a[0], b[0], t)), round1(lerp(a[1], b[1], t))];
}

function dist(a: Pt, b: Pt): number {
  return Math.hypot(a[0] - b[0], a[1] - b[1]);
}

function angleOf(from: Pt, to: Pt): number {
  return Math.atan2(to[1] - from[1], to[0] - from[0]);
}

function lerpAngle(a: number, b: number, t: number): number {
  const tau = 2 * Math.PI;
  const diff = ((((b - a + Math.PI) % tau) + tau) % tau) - Math.PI;
  return a + diff * t;
}

function stepRad(origin: Pt, rad: number, len: number): Pt {
  return [round1(origin[0] + len * Math.cos(rad)), round1(origin[1] + len * Math.sin(rad))];
}

function easeInOutSine(u: number): number {
  const c = clamp(u, 0, 1);
  return 0.5 - 0.5 * Math.cos(Math.PI * c);
}

/** Wraps any finite progress value into [0, 1) with seamless 1.0 -> 0.0 continuity. */
export function wrapProgress(progress01: number): number {
  if (!Number.isFinite(progress01)) return 0;
  const wrapped = ((progress01 % 1) + 1) % 1;
  if (wrapped === 0 || wrapped >= 1) return 0;
  return wrapped;
}

function allJointPoints(j: Joints): Pt[] {
  const pts: Pt[] = [j.hip, j.neck, j.head, j.shoulder, j.elbow, j.wrist, j.knee, j.ankle];
  if (j.elbow2) pts.push(j.elbow2);
  if (j.wrist2) pts.push(j.wrist2);
  if (j.knee2) pts.push(j.knee2);
  if (j.ankle2) pts.push(j.ankle2);
  return pts;
}

function maxJointDistance(a: Joints, b: Joints): number {
  let maxD = 0;
  for (const key of REQUIRED_JOINT_KEYS) {
    const d = dist(a[key], b[key]);
    if (d > maxD) maxD = d;
  }
  if (a.elbow2 || b.elbow2) {
    const d = dist(a.elbow2 ?? a.elbow, b.elbow2 ?? b.elbow);
    if (d > maxD) maxD = d;
  }
  if (a.wrist2 || b.wrist2) {
    const d = dist(a.wrist2 ?? a.wrist, b.wrist2 ?? b.wrist);
    if (d > maxD) maxD = d;
  }
  if (a.knee2 || b.knee2) {
    const d = dist(a.knee2 ?? a.knee, b.knee2 ?? b.knee);
    if (d > maxD) maxD = d;
  }
  if (a.ankle2 || b.ankle2) {
    const d = dist(a.ankle2 ?? a.ankle, b.ankle2 ?? b.ankle);
    if (d > maxD) maxD = d;
  }
  return maxD;
}

function cloneJoints(j: Joints): Joints {
  const out: Joints = {
    hip: [j.hip[0], j.hip[1]],
    neck: [j.neck[0], j.neck[1]],
    head: [j.head[0], j.head[1]],
    shoulder: [j.shoulder[0], j.shoulder[1]],
    elbow: [j.elbow[0], j.elbow[1]],
    wrist: [j.wrist[0], j.wrist[1]],
    knee: [j.knee[0], j.knee[1]],
    ankle: [j.ankle[0], j.ankle[1]],
  };
  if (j.elbow2) out.elbow2 = [j.elbow2[0], j.elbow2[1]];
  if (j.wrist2) out.wrist2 = [j.wrist2[0], j.wrist2[1]];
  if (j.knee2) out.knee2 = [j.knee2[0], j.knee2[1]];
  if (j.ankle2) out.ankle2 = [j.ankle2[0], j.ankle2[1]];
  return out;
}

function interpolateSegment(
  origin: Pt,
  fromParent: Pt,
  fromChild: Pt,
  toParent: Pt,
  toChild: Pt,
  t: number,
): Pt {
  const a1 = angleOf(fromParent, fromChild);
  const a2 = angleOf(toParent, toChild);
  const l1 = dist(fromParent, fromChild);
  const l2 = dist(toParent, toChild);
  return stepRad(origin, lerpAngle(a1, a2, t), lerp(l1, l2, t));
}

function crossBend(root: Pt, mid: Pt, tip: Pt): number {
  return (mid[0] - root[0]) * (tip[1] - root[1]) - (mid[1] - root[1]) * (tip[0] - root[0]);
}

/** Two-bone IK solver keeping `tip` locked on a fixed anchor (bar, wall, floor) while preserving segment lengths. */
function solveTwoBoneIK(root: Pt, target: Pt, l1: number, l2: number, bendSign: 1 | -1): { mid: Pt; end: Pt } {
  const span = dist(root, target);
  const maxReach = Math.max(0.01, l1 + l2 - 0.01);
  const minReach = Math.abs(l1 - l2) + 0.01;
  const d = clamp(span, minReach, maxReach);
  const aim = angleOf(root, target);
  const cosInner = clamp((d * d + l1 * l1 - l2 * l2) / (2 * d * l1), -1, 1);
  const inner = Math.acos(cosInner);
  const firstAngle = aim - bendSign * inner;
  const mid = stepRad(root, firstAngle, l1);
  const end = span <= maxReach + 0.5 ? [round1(target[0]), round1(target[1])] as Pt : stepRad(root, aim, d);
  return { mid, end };
}

function solvePlantedArm(
  shoulder: Pt,
  fromShoulder: Pt,
  fromElbow: Pt,
  fromWrist: Pt,
  toShoulder: Pt,
  toElbow: Pt,
  toWrist: Pt,
  t: number,
): { elbow: Pt; wrist: Pt } {
  const targetWrist = lerpPt(fromWrist, toWrist, t);
  const upperLen = lerp(dist(fromShoulder, fromElbow), dist(toShoulder, toElbow), t);
  const foreLen = lerp(dist(fromElbow, fromWrist), dist(toElbow, toWrist), t);
  const c1 = crossBend(fromShoulder, fromElbow, fromWrist);
  const c2 = crossBend(toShoulder, toElbow, toWrist);
  const s1: 1 | -1 = c1 >= 0 ? 1 : -1;
  const s2: 1 | -1 = c2 >= 0 ? 1 : -1;
  if (s1 === s2) {
    const solved = solveTwoBoneIK(shoulder, targetWrist, upperLen, foreLen, s1);
    return { elbow: solved.mid, wrist: solved.end };
  }
  // Opposite bend sides across a nearly-straight arm: rotate the elbow around the shoulder
  // through the straighter pose so upper-arm length stays fixed and both endpoints match seamlessly.
  const span = dist(shoulder, targetWrist);
  const maxReach = Math.max(0.01, upperLen + foreLen - 0.01);
  const minReach = Math.abs(upperLen - foreLen) + 0.01;
  const d = clamp(span, minReach, maxReach);
  const aim = angleOf(shoulder, targetWrist);
  const cosInner = clamp((d * d + upperLen * upperLen - foreLen * foreLen) / (2 * d * upperLen), -1, 1);
  const inner = Math.acos(cosInner);
  const straighterIsFrom = Math.abs(c1) <= Math.abs(c2);
  const blend = straighterIsFrom ? clamp(t / 0.25, 0, 1) : clamp((t - 0.75) / 0.25, 0, 1);
  const signedOffset = lerp(-s1 * inner, -s2 * inner, easeInOutSine(blend));
  const elbow = stepRad(shoulder, aim + signedOffset, upperLen);
  const wrist = span <= maxReach + 0.5 ? ([round1(targetWrist[0]), round1(targetWrist[1])] as Pt) : stepRad(shoulder, aim, d);
  return { elbow, wrist };
}

function interpolateJoints(from: Joints, to: Joints, t: number): Joints {
  if (t <= 0) return cloneJoints(from);
  if (t >= 1) return cloneJoints(to);

  const anklePlanted = dist(from.ankle, to.ankle) < PLANTED_JOINT_THRESHOLD;
  const wristPlanted = dist(from.wrist, to.wrist) < PLANTED_JOINT_THRESHOLD;

  let hip: Pt;
  let knee: Pt;
  let ankle: Pt;

  if (anklePlanted) {
    ankle = lerpPt(from.ankle, to.ankle, t);
    const shinAngle = lerpAngle(angleOf(from.knee, from.ankle), angleOf(to.knee, to.ankle), t);
    const shinLen = lerp(dist(from.knee, from.ankle), dist(to.knee, to.ankle), t);
    const thighAngle = lerpAngle(angleOf(from.hip, from.knee), angleOf(to.hip, to.knee), t);
    const thighLen = lerp(dist(from.hip, from.knee), dist(to.hip, to.knee), t);
    knee = [round1(ankle[0] - shinLen * Math.cos(shinAngle)), round1(ankle[1] - shinLen * Math.sin(shinAngle))];
    hip = [round1(knee[0] - thighLen * Math.cos(thighAngle)), round1(knee[1] - thighLen * Math.sin(thighAngle))];
  } else {
    hip = lerpPt(from.hip, to.hip, t);
    knee = interpolateSegment(hip, from.hip, from.knee, to.hip, to.knee, t);
    ankle = interpolateSegment(knee, from.knee, from.ankle, to.knee, to.ankle, t);
  }

  const neck = interpolateSegment(hip, from.hip, from.neck, to.hip, to.neck, t);
  const head = interpolateSegment(neck, from.neck, from.head, to.neck, to.head, t);
  const shoulder = interpolateSegment(hip, from.hip, from.shoulder, to.hip, to.shoulder, t);

  let elbow: Pt;
  let wrist: Pt;
  if (wristPlanted) {
    const solved = solvePlantedArm(
      shoulder,
      from.shoulder,
      from.elbow,
      from.wrist,
      to.shoulder,
      to.elbow,
      to.wrist,
      t,
    );
    elbow = solved.elbow;
    wrist = solved.wrist;
  } else {
    elbow = interpolateSegment(shoulder, from.shoulder, from.elbow, to.shoulder, to.elbow, t);
    wrist = interpolateSegment(elbow, from.elbow, from.wrist, to.elbow, to.wrist, t);
  }

  const result: Joints = { hip, neck, head, shoulder, elbow, wrist, knee, ankle };

  if (from.elbow2 || to.elbow2 || from.wrist2 || to.wrist2) {
    const fE2 = from.elbow2 ?? from.elbow;
    const tE2 = to.elbow2 ?? to.elbow;
    const fW2 = from.wrist2 ?? from.wrist;
    const tW2 = to.wrist2 ?? to.wrist;
    const wrist2Planted = dist(fW2, tW2) < PLANTED_JOINT_THRESHOLD;
    if (wrist2Planted) {
      const solved = solvePlantedArm(shoulder, from.shoulder, fE2, fW2, to.shoulder, tE2, tW2, t);
      result.elbow2 = solved.elbow;
      result.wrist2 = solved.wrist;
    } else {
      const elbow2 = interpolateSegment(shoulder, from.shoulder, fE2, to.shoulder, tE2, t);
      const wrist2 = interpolateSegment(elbow2, fE2, fW2, tE2, tW2, t);
      result.elbow2 = elbow2;
      result.wrist2 = wrist2;
    }
  }

  if (from.knee2 || to.knee2 || from.ankle2 || to.ankle2) {
    const fK2 = from.knee2 ?? from.knee;
    const tK2 = to.knee2 ?? to.knee;
    const fA2 = from.ankle2 ?? from.ankle;
    const tA2 = to.ankle2 ?? to.ankle;
    const knee2 = interpolateSegment(hip, from.hip, fK2, to.hip, tK2, t);
    const ankle2 = interpolateSegment(knee2, fK2, fA2, tK2, tA2, t);
    result.knee2 = knee2;
    result.ankle2 = ankle2;
  }

  return clampJointsToViewBox(result);
}

function clampPtToViewBox(pt: Pt, marginTop = 0): Pt {
  const minX = ILLUSTRATION_VIEWBOX.x + 1;
  const maxX = ILLUSTRATION_VIEWBOX.x + ILLUSTRATION_VIEWBOX.width - 1;
  const minY = ILLUSTRATION_VIEWBOX.y + marginTop;
  const maxY = ILLUSTRATION_VIEWBOX.y + ILLUSTRATION_VIEWBOX.height - 1;
  return [round1(clamp(pt[0], minX, maxX)), round1(clamp(pt[1], minY, maxY))];
}

function clampJointsToViewBox(j: Joints): Joints {
  const out: Joints = {
    hip: clampPtToViewBox(j.hip),
    neck: clampPtToViewBox(j.neck),
    head: clampPtToViewBox(j.head, HEAD_RADIUS),
    shoulder: clampPtToViewBox(j.shoulder),
    elbow: clampPtToViewBox(j.elbow),
    wrist: clampPtToViewBox(j.wrist),
    knee: clampPtToViewBox(j.knee),
    ankle: clampPtToViewBox(j.ankle),
  };
  if (j.elbow2) out.elbow2 = clampPtToViewBox(j.elbow2);
  if (j.wrist2) out.wrist2 = clampPtToViewBox(j.wrist2);
  if (j.knee2) out.knee2 = clampPtToViewBox(j.knee2);
  if (j.ankle2) out.ankle2 = clampPtToViewBox(j.ankle2);
  return out;
}

function interpolateShape(a: Shape, b: Shape, t: number): Shape | null {
  if (a.t === 'rect' && b.t === 'rect') {
    return {
      t: 'rect',
      x: round1(lerp(a.x, b.x, t)),
      y: round1(lerp(a.y, b.y, t)),
      w: round1(lerp(a.w, b.w, t)),
      h: round1(lerp(a.h, b.h, t)),
    };
  }
  if (a.t === 'line' && b.t === 'line') {
    const w = a.w !== undefined || b.w !== undefined ? round1(lerp(a.w ?? 1.6, b.w ?? 1.6, t)) : undefined;
    return {
      t: 'line',
      x1: round1(lerp(a.x1, b.x1, t)),
      y1: round1(lerp(a.y1, b.y1, t)),
      x2: round1(lerp(a.x2, b.x2, t)),
      y2: round1(lerp(a.y2, b.y2, t)),
      ...(w !== undefined ? { w } : {}),
    };
  }
  if (a.t === 'circle' && b.t === 'circle') {
    return {
      t: 'circle',
      cx: round1(lerp(a.cx, b.cx, t)),
      cy: round1(lerp(a.cy, b.cy, t)),
      r: round1(lerp(a.r, b.r, t)),
    };
  }
  return null;
}

function interpolateShapes(fromShapes: readonly Shape[], toShapes: readonly Shape[], t: number): Shape[] {
  if (fromShapes.length === 0 && toShapes.length === 0) return [];
  if (fromShapes.length === toShapes.length) {
    const out: Shape[] = [];
    for (let i = 0; i < fromShapes.length; i += 1) {
      const a = fromShapes[i];
      const b = toShapes[i];
      if (!a || !b) continue;
      const merged = interpolateShape(a, b, t);
      out.push(merged ?? (t < 0.5 ? a : b));
    }
    return out;
  }
  return t < 0.5 ? [...fromShapes] : [...toShapes];
}

/**
 * Classifies isometric holds & breathing exercises explicitly from domain metadata
 * (tempo containing "hold" or primary diaphragm breathing role), with a strict static fallback
 * for synthetic poses outside the catalog.
 */
const isometricCache = new WeakMap<IllustrationPose, boolean>();
const distinctFinishCache = new WeakMap<IllustrationPose, boolean>();

export function isIsometricPose(assetSet: IllustrationPose): boolean {
  const cached = isometricCache.get(assetSet);
  if (cached !== undefined) return cached;
  const result = computeIsometric(assetSet);
  isometricCache.set(assetSet, result);
  return result;
}

function computeIsometric(assetSet: IllustrationPose): boolean {
  const variant = getVariantById(assetSet.variantId);
  if (variant) {
    const tempo = variant.instructions.defaultTempo?.toLowerCase() ?? '';
    if (tempo.includes('hold')) return true;
    if (variant.id.includes('breathing')) return true;
    return false;
  }
  const { setup, peak, finish } = assetSet.frames;
  const maxDelta = Math.max(
    maxJointDistance(setup.joints, peak.joints),
    maxJointDistance(peak.joints, finish.joints),
    maxJointDistance(finish.joints, setup.joints),
  );
  return maxDelta < SYNTHETIC_ISOMETRIC_THRESHOLD;
}

function applyBreathingMotion(
  joints: Joints,
  progress01: number,
  posture: Posture,
): { joints: Joints; cue: BreathingCue } {
  const breath = 0.5 - 0.5 * Math.cos(2 * Math.PI * progress01);
  const isInclinedOrPlank =
    posture === 'prone' ||
    posture === 'supine' ||
    posture === 'side_lying' ||
    Math.abs(joints.shoulder[0] - joints.hip[0]) > 5;

  const liftY = isInclinedOrPlank ? -1.0 * breath : -1.5 * breath;
  const ribShiftX = isInclinedOrPlank ? 0 : 0.3 * breath;
  const maxHeadLift = ILLUSTRATION_VIEWBOX.y + HEAD_RADIUS - joints.head[1];
  const safeLiftY = Math.max(liftY, Math.min(0, maxHeadLift));

  const next: Joints = cloneJoints(joints);
  if (isInclinedOrPlank) {
    // Shift hip proportionally with shoulder/neck/head so plank lines stay straight.
    next.hip = [joints.hip[0], round1(joints.hip[1] + safeLiftY * 0.55)];
  }
  next.shoulder = [round1(joints.shoulder[0] + ribShiftX), round1(joints.shoulder[1] + safeLiftY)];
  next.neck = [round1(joints.neck[0] + ribShiftX * 0.7), round1(joints.neck[1] + safeLiftY)];
  next.head = [round1(joints.head[0] + ribShiftX * 0.5), round1(joints.head[1] + safeLiftY)];

  const clamped = clampJointsToViewBox(next);
  const cx = round1(lerp(clamped.hip[0], clamped.shoulder[0], 0.65));
  const cy = round1(lerp(clamped.hip[1], clamped.shoulder[1], 0.65));
  const cue: BreathingCue = {
    cx,
    cy,
    radius: round1(3.2 + 3.0 * breath),
    opacity: Math.round((0.25 + 0.45 * breath) * 100) / 100,
  };
  return { joints: clamped, cue };
}

export function hasDistinctFinish(assetSet: IllustrationPose): boolean {
  const cached = distinctFinishCache.get(assetSet);
  if (cached !== undefined) return cached;
  const result = computeDistinctFinish(assetSet);
  distinctFinishCache.set(assetSet, result);
  return result;
}

function computeDistinctFinish(assetSet: IllustrationPose): boolean {
  const { setup, finish } = assetSet.frames;
  if (maxJointDistance(setup.joints, finish.joints) >= DISTINCT_FRAME_THRESHOLD) return true;
  const setupExtra = assetSet.extra?.setup ?? [];
  const finishExtra = assetSet.extra?.finish ?? [];
  return JSON.stringify(setupExtra) !== JSON.stringify(finishExtra);
}

/** Returns the exact progress01 where an authored keyframe occurs in the continuous cycle. */
export function getKeyframeProgress(assetSet: IllustrationPose, key: FrameKey): number {
  if (key === 'setup' || key === 'mistake') return 0;
  if (hasDistinctFinish(assetSet)) {
    return key === 'peak' ? 1 / 3 : 2 / 3;
  }
  return key === 'peak' ? 0.5 : 0;
}

/** Returns reduced-motion scrubber stops aligned to the movement's actual keyframe timings. */
export function getReducedMotionStops(assetSet: IllustrationPose): readonly ReducedMotionStop[] {
  if (hasDistinctFinish(assetSet)) {
    return [
      { label: 'Start', progress: 0 },
      { label: 'Peak', progress: 1 / 3 },
      { label: 'Finish', progress: 2 / 3 },
      { label: 'Return', progress: 5 / 6 },
    ];
  }
  return [
    { label: 'Start', progress: 0 },
    { label: 'Mid', progress: 0.25 },
    { label: 'Peak', progress: 0.5 },
    { label: 'Return', progress: 0.75 },
  ];
}

function firstPhaseDirection(assetSet: IllustrationPose): 'lowering' | 'lifting' | 'moving' {
  const s = assetSet.frames.setup.joints;
  const p = assetSet.frames.peak.joints;
  const hipDx = p.hip[0] - s.hip[0];
  const hipDy = p.hip[1] - s.hip[1];
  const wristDx = p.wrist[0] - s.wrist[0];
  const wristDy = p.wrist[1] - s.wrist[1];
  const headDx = p.head[0] - s.head[0];
  const headDy = p.head[1] - s.head[1];

  let dx = 0;
  let dy = 0;
  if (Math.abs(hipDy) >= 2.5) {
    dx = hipDx;
    dy = hipDy;
  } else if (Math.abs(wristDy) >= 4.0) {
    dx = wristDx;
    dy = wristDy;
  } else if (Math.abs(headDy) >= 3.0) {
    dx = headDx;
    dy = headDy;
  }

  if (Math.abs(dy) < Math.abs(dx) * 0.7) return 'moving';
  if (dy > 1.5) return 'lowering';
  if (dy < -1.5) return 'lifting';
  return 'moving';
}

function resolvePhase(
  assetSet: IllustrationPose,
  progress: number,
  isometric: boolean,
  threePhase: boolean,
): AnimationPhase {
  if (isometric) return 'hold';
  const lead = firstPhaseDirection(assetSet);
  if (threePhase) {
    if (progress < 0.22) return lead;
    if (progress <= 0.44) return 'peak';
    return 'returning';
  }
  if (progress < 0.38) return lead;
  if (progress <= 0.62) return 'peak';
  return 'returning';
}

/**
 * Smoothly interpolates an IllustrationPose across a seamless looping cycle [0, 1).
 * Uses ease-in-out timing with zero discontinuity at the 1.0 -> 0.0 seam.
 */
export function interpolatePoseCycle(assetSet: IllustrationPose, progress01: number): InterpolatedPoseFrame {
  const progress = wrapProgress(progress01);
  const isometric = isIsometricPose(assetSet);

  if (isometric) {
    const holdFrame = assetSet.frames.peak;
    const { joints, cue } = applyBreathingMotion(holdFrame.joints, progress, assetSet.posture);
    let shapes: Shape[];
    if (assetSet.gear || assetSet.extra) {
      const gearShapes = assetSet.gear ? assetSet.gear(joints) : [];
      const holdExtra = assetSet.extra?.peak ?? [];
      shapes = [...gearShapes, ...holdExtra];
    } else {
      shapes = [...holdFrame.shapes];
    }
    return {
      progress,
      phase: 'hold',
      phaseLabel: PHASE_LABELS.hold,
      isIsometric: true,
      joints,
      shapes,
      arrows: holdFrame.arrows,
      breathingCue: cue,
    };
  }

  const threePhase = hasDistinctFinish(assetSet);
  let fromKey: FrameKey;
  let toKey: FrameKey;
  let localT: number;

  if (threePhase) {
    const seg = 1 / 3;
    if (progress < seg) {
      fromKey = 'setup';
      toKey = 'peak';
      localT = easeInOutSine(progress / seg);
    } else if (progress < 2 * seg) {
      fromKey = 'peak';
      toKey = 'finish';
      localT = easeInOutSine((progress - seg) / seg);
    } else {
      fromKey = 'finish';
      toKey = 'setup';
      localT = easeInOutSine((progress - 2 * seg) / seg);
    }
  } else if (progress < 0.5) {
    fromKey = 'setup';
    toKey = 'peak';
    localT = easeInOutSine(progress / 0.5);
  } else {
    fromKey = 'peak';
    toKey = 'setup';
    localT = easeInOutSine((progress - 0.5) / 0.5);
  }

  const fromFrame = assetSet.frames[fromKey];
  const toFrame = assetSet.frames[toKey];
  const joints = interpolateJoints(fromFrame.joints, toFrame.joints, localT);

  let shapes: Shape[];
  if (assetSet.gear || assetSet.extra) {
    const gearShapes = assetSet.gear ? assetSet.gear(joints) : [];
    const fromExtra = assetSet.extra?.[fromKey] ?? [];
    const toExtra = assetSet.extra?.[toKey] ?? [];
    shapes = [...gearShapes, ...interpolateShapes(fromExtra, toExtra, localT)];
  } else {
    shapes = interpolateShapes(fromFrame.shapes, toFrame.shapes, localT);
  }

  const phase = resolvePhase(assetSet, progress, false, threePhase);
  const arrows = localT < 0.5 ? fromFrame.arrows : toFrame.arrows;

  return {
    progress,
    phase,
    phaseLabel: PHASE_LABELS[phase],
    isIsometric: false,
    joints,
    shapes,
    arrows,
  };
}

/**
 * Derives a smooth loop cycle duration in milliseconds (2400-3600ms)
 * from a variant's movement tempo or movement pattern.
 */
export function getCycleDurationMs(variant: MovementVariant): number {
  const raw = variant.instructions.defaultTempo?.trim().toLowerCase() ?? '';
  if (raw.includes('hold') || raw.includes('breath')) return 3600;
  if (raw.includes('cyclic') || raw.includes('rhythmic') || raw.includes('walk')) return 2400;

  const tempoMatch = /^(\d+)-(\d+)-(\d+|x)-(\d+)$/i.exec(raw);
  if (tempoMatch) {
    const c1 = Number(tempoMatch[1]);
    const c2 = Number(tempoMatch[2]);
    const c3 = tempoMatch[3]?.toLowerCase() === 'x' ? 0.5 : Number(tempoMatch[3]);
    const c4 = Number(tempoMatch[4]);
    const total = c1 + c2 + c3 + c4;
    const scaled = 2200 + total * 160;
    return Math.round(clamp(scaled, MIN_CYCLE_MS, MAX_CYCLE_MS));
  }

  switch (variant.pattern) {
    case 'cardio_cyclic':
      return 2400;
    case 'mobility':
      return 3400;
    case 'core_anti_ext':
    case 'core_anti_rot':
    case 'core_anti_lat':
      return 3200;
    default:
      return 2800;
  }
}

function limbLengths(j: Joints): number[] {
  return [
    dist(j.hip, j.knee),
    dist(j.knee, j.ankle),
    dist(j.hip, j.neck),
    dist(j.shoulder, j.elbow),
    dist(j.elbow, j.wrist),
  ];
}

/**
 * Samples `samples` evenly spaced frames across [0, 1) to verify viewBox bounds,
 * coordinate finiteness, and connected limb proportions.
 */
export function samplePoseBounds(assetSet: IllustrationPose, samples = 16): PoseBoundsReport {
  const count = Math.max(2, Math.floor(samples));
  let minX = Number.POSITIVE_INFINITY;
  let maxX = Number.NEGATIVE_INFINITY;
  let minY = Number.POSITIVE_INFINITY;
  let maxY = Number.NEGATIVE_INFINITY;
  let allFinite = true;
  let maxLimbStretchRatio = 1;

  const baseLengths = limbLengths(assetSet.frames.setup.joints);
  const peakLengths = limbLengths(assetSet.frames.peak.joints);
  const finishLengths = limbLengths(assetSet.frames.finish.joints);

  for (let i = 0; i < count; i += 1) {
    const t = i / count;
    const frame = interpolatePoseCycle(assetSet, t);
    const pts = allJointPoints(frame.joints);
    for (const pt of pts) {
      if (!Number.isFinite(pt[0]) || !Number.isFinite(pt[1])) {
        allFinite = false;
        continue;
      }
      if (pt[0] < minX) minX = pt[0];
      if (pt[0] > maxX) maxX = pt[0];
      if (pt[1] < minY) minY = pt[1];
      if (pt[1] > maxY) maxY = pt[1];
    }
    const headTop = frame.joints.head[1] - HEAD_RADIUS;
    if (Number.isFinite(headTop) && headTop < minY) minY = headTop;

    const curLengths = limbLengths(frame.joints);
    for (let k = 0; k < curLengths.length; k += 1) {
      const cur = curLengths[k] ?? 0;
      const b0 = baseLengths[k] ?? cur;
      const b1 = peakLengths[k] ?? cur;
      const b2 = finishLengths[k] ?? cur;
      const lo = Math.min(b0, b1, b2);
      const hi = Math.max(b0, b1, b2);
      if (lo > 1 && cur < lo) {
        const ratio = lo / Math.max(cur, 0.01);
        if (ratio > maxLimbStretchRatio) maxLimbStretchRatio = ratio;
      }
      if (hi > 1 && cur > hi) {
        const ratio = cur / hi;
        if (ratio > maxLimbStretchRatio) maxLimbStretchRatio = ratio;
      }
    }
  }

  const vb = ILLUSTRATION_VIEWBOX;
  const withinViewBox =
    allFinite &&
    minX >= vb.x &&
    maxX <= vb.x + vb.width &&
    minY >= vb.y &&
    maxY <= vb.y + vb.height;

  return {
    minX: round1(minX),
    maxX: round1(maxX),
    minY: round1(minY),
    maxY: round1(maxY),
    allFinite,
    withinViewBox,
    maxLimbStretchRatio: Math.round(maxLimbStretchRatio * 100) / 100,
  };
}
