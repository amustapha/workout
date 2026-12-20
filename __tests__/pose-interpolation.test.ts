import { describe, expect, it } from 'vitest';
import { MOVEMENT_VARIANTS } from '../src/data/exercises';
import {
  ILLUSTRATION_POSES,
  ILLUSTRATION_VIEWBOX,
  getIllustrationPose,
  type Joints,
  type Pt,
} from '../src/data/illustration-poses';
import {
  getCycleDurationMs,
  interpolatePoseCycle,
  isIsometricPose,
  samplePoseBounds,
  wrapProgress,
} from '../src/data/pose-interpolation';

const SAMPLE_TIMES = [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75, 0.875] as const;

function jointPoints(j: Joints): Pt[] {
  const pts: Pt[] = [j.hip, j.neck, j.head, j.shoulder, j.elbow, j.wrist, j.knee, j.ankle];
  if (j.elbow2) pts.push(j.elbow2);
  if (j.wrist2) pts.push(j.wrist2);
  if (j.knee2) pts.push(j.knee2);
  if (j.ankle2) pts.push(j.ankle2);
  return pts;
}

function maxPointDelta(a: Joints, b: Joints): number {
  const keys = ['hip', 'neck', 'head', 'shoulder', 'elbow', 'wrist', 'knee', 'ankle'] as const;
  let maxD = 0;
  for (const k of keys) {
    const d = Math.hypot(a[k][0] - b[k][0], a[k][1] - b[k][1]);
    if (d > maxD) maxD = d;
  }
  return maxD;
}

describe('pose-interpolation engine across all 95 MovementVariants', () => {
  it('covers all 95 MovementVariant entries with an IllustrationPose', () => {
    expect(MOVEMENT_VARIANTS.length).toBe(95);
    expect(ILLUSTRATION_POSES.length).toBe(95);
    for (const v of MOVEMENT_VARIANTS) {
      expect(getIllustrationPose(v.assetSetId), v.id).toBeDefined();
    }
  });

  it('wraps progress values cleanly into [0, 1)', () => {
    expect(wrapProgress(0)).toBe(0);
    expect(wrapProgress(1)).toBe(0);
    expect(wrapProgress(2)).toBe(0);
    expect(wrapProgress(-0.25)).toBeCloseTo(0.75, 5);
    expect(wrapProgress(1.25)).toBeCloseTo(0.25, 5);
    expect(wrapProgress(Number.NaN)).toBe(0);
    expect(wrapProgress(Number.POSITIVE_INFINITY)).toBe(0);
  });

  it.each(MOVEMENT_VARIANTS.map((v) => [v.id, v] as const))(
    '%s loops seamlessly at 0 and 1 (zero jump at seam)',
    (_id, variant) => {
      const pose = getIllustrationPose(variant.assetSetId);
      expect(pose).toBeDefined();
      if (!pose) return;

      const at0 = interpolatePoseCycle(pose, 0);
      const at1 = interpolatePoseCycle(pose, 1);
      const nearEnd = interpolatePoseCycle(pose, 0.999);

      expect(at0.joints).toEqual(at1.joints);
      expect(at0.shapes).toEqual(at1.shapes);
      // Continuity just before 1.0 approaching 0.0
      expect(maxPointDelta(at0.joints, nearEnd.joints)).toBeLessThan(0.5);
    },
  );

  it.each(MOVEMENT_VARIANTS.map((v) => [v.id, v] as const))(
    '%s stays finite and inside SVG viewBox across all 8 sample times',
    (_id, variant) => {
      const pose = getIllustrationPose(variant.assetSetId);
      expect(pose).toBeDefined();
      if (!pose) return;

      const vb = ILLUSTRATION_VIEWBOX;
      for (const t of SAMPLE_TIMES) {
        const frame = interpolatePoseCycle(pose, t);
        for (const [x, y] of jointPoints(frame.joints)) {
          expect(Number.isFinite(x) && Number.isFinite(y)).toBe(true);
          expect(x).toBeGreaterThanOrEqual(vb.x);
          expect(x).toBeLessThanOrEqual(vb.x + vb.width);
          expect(y).toBeGreaterThanOrEqual(vb.y);
          expect(y).toBeLessThanOrEqual(vb.y + vb.height);
        }
        expect(frame.joints.head[1] - 5.5).toBeGreaterThanOrEqual(vb.y);
      }

      const bounds = samplePoseBounds(pose, 16);
      expect(bounds.allFinite).toBe(true);
      expect(bounds.withinViewBox).toBe(true);
      expect(bounds.maxLimbStretchRatio).toBeLessThanOrEqual(1.35);
    },
  );

  it('produces subtle continuous breathing motion and breathing cue for isometric & breathing moves', () => {
    const isometricPoses = ILLUSTRATION_POSES.filter((p) => isIsometricPose(p));
    expect(isometricPoses.length).toBeGreaterThanOrEqual(4);

    // Known isometric/breathing moves should animate rather than freeze
    const knownStaticIds = ['ca_forearm_plank', 'ca_wall_plank', 'mb_pursed_lip_breathing', 'mb_box_breathing'];
    for (const id of knownStaticIds) {
      const variant = MOVEMENT_VARIANTS.find((v) => v.id === id);
      expect(variant, id).toBeDefined();
      if (!variant) continue;
      const pose = getIllustrationPose(variant.assetSetId);
      expect(pose, id).toBeDefined();
      if (!pose) continue;

      expect(isIsometricPose(pose), id).toBe(true);
      const start = interpolatePoseCycle(pose, 0);
      const mid = interpolatePoseCycle(pose, 0.5);
      expect(start.phase).toBe('hold');
      expect(start.phaseLabel).toBe('Hold & Breathe');
      expect(start.breathingCue).toBeDefined();
      expect(mid.breathingCue).toBeDefined();
      expect(mid.breathingCue!.radius).toBeGreaterThan(start.breathingCue!.radius);
      // Visible non-zero motion at midpoint (not frozen)
      expect(maxPointDelta(start.joints, mid.joints)).toBeGreaterThan(0.5);
    }
  });

  it('derives sensible cycle durations in 2400-3600ms for all 95 variants', () => {
    for (const v of MOVEMENT_VARIANTS) {
      const ms = getCycleDurationMs(v);
      expect(ms, v.id).toBeGreaterThanOrEqual(2400);
      expect(ms, v.id).toBeLessThanOrEqual(3600);
    }
  });

  it('interpolates dynamic props smoothly (e.g. leg press sled and barbell)', () => {
    const legPress = getIllustrationPose('asset_sq_leg_press_seated');
    expect(legPress).toBeDefined();
    if (legPress) {
      const f0 = interpolatePoseCycle(legPress, 0);
      const fMid = interpolatePoseCycle(legPress, 0.25);
      const fPeak = interpolatePoseCycle(legPress, 0.5);
      expect(f0.shapes.length).toBe(1);
      expect(fMid.shapes.length).toBe(1);
      expect(fPeak.shapes.length).toBe(1);
      const s0 = f0.shapes[0];
      const sMid = fMid.shapes[0];
      const sPeak = fPeak.shapes[0];
      if (s0?.t === 'line' && sMid?.t === 'line' && sPeak?.t === 'line') {
        expect(sMid.x1).toBeGreaterThan(s0.x1);
        expect(sMid.x1).toBeLessThan(sPeak.x1);
      }
    }

    const bbDeadlift = getIllustrationPose('asset_hg_bb_deadlift_standing');
    expect(bbDeadlift).toBeDefined();
    if (bbDeadlift) {
      const fMid = interpolatePoseCycle(bbDeadlift, 0.25);
      expect(fMid.shapes.length).toBeGreaterThan(0);
      const plate = fMid.shapes[0];
      if (plate?.t === 'circle') {
        expect(plate.cx).toBeCloseTo(fMid.joints.wrist[0], 1);
        expect(plate.cy).toBeCloseTo(fMid.joints.wrist[1], 1);
      }
    }
  });
});
