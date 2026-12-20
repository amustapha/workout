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
  getKeyframeProgress,
  getReducedMotionStops,
  hasDistinctFinish,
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

  it('reaches the exact authored peak frame at getKeyframeProgress(pose, "peak") for all dynamic moves', () => {
    for (const pose of ILLUSTRATION_POSES) {
      if (isIsometricPose(pose)) continue;
      const peakT = getKeyframeProgress(pose, 'peak');
      const frame = interpolatePoseCycle(pose, peakT);
      expect(maxPointDelta(frame.joints, pose.frames.peak.joints), pose.variantId).toBeLessThan(0.2);
      expect(frame.phase, pose.variantId).toBe('peak');
    }

    // 3-position move (chair sit-to-stand) peaks at 1/3, not 0.5, and returns by 0.5
    const chairStand = getIllustrationPose('asset_sq_chair_sit_to_stand_seated');
    expect(chairStand).toBeDefined();
    if (chairStand) {
      expect(hasDistinctFinish(chairStand)).toBe(true);
      expect(getKeyframeProgress(chairStand, 'peak')).toBeCloseTo(1 / 3, 5);
      const stops = getReducedMotionStops(chairStand);
      const peakStop = stops.find((s) => s.label === 'Peak');
      expect(peakStop?.progress).toBeCloseTo(1 / 3, 5);
      expect(interpolatePoseCycle(chairStand, 0.5).phase).toBe('returning');
    }
  });

  it('derives phase labels from each movement direction rather than hardcoding Lowering', () => {
    const trapBar = getIllustrationPose('asset_hg_trap_bar_dl_standing');
    expect(trapBar).toBeDefined();
    if (trapBar) {
      const early = interpolatePoseCycle(trapBar, 0.15);
      expect(early.phase).toBe('lifting');
      expect(early.phaseLabel).toBe('Lifting');
    }

    const goblet = getIllustrationPose('asset_sq_goblet_standing');
    expect(goblet).toBeDefined();
    if (goblet) {
      const early = interpolatePoseCycle(goblet, 0.15);
      expect(early.phase).toBe('lowering');
      expect(early.phaseLabel).toBe('Lowering');
    }

    const row = getIllustrationPose('asset_pl_seated_band_row_seated');
    expect(row).toBeDefined();
    if (row) {
      const early = interpolatePoseCycle(row, 0.15);
      expect(early.phase).toBe('moving');
      expect(early.phaseLabel).toBe('Moving');
    }
  });

  it('classifies holds and breathing explicitly without misclassifying cy_calf_raise', () => {
    const calfRaise = getIllustrationPose('asset_cy_calf_raise_standing');
    expect(calfRaise).toBeDefined();
    if (calfRaise) {
      expect(isIsometricPose(calfRaise)).toBe(false);
      const early = interpolatePoseCycle(calfRaise, 0.15);
      expect(early.phase).toBe('lifting');
      expect(early.breathingCue).toBeUndefined();
    }

    const knownStaticIds = [
      'ca_forearm_plank',
      'ca_wall_plank',
      'sq_wall_sit',
      'mb_tandem_stance',
      'mb_pursed_lip_breathing',
      'mb_box_breathing',
    ];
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
      expect(maxPointDelta(start.joints, mid.joints)).toBeGreaterThan(0.5);
    }

    // Plank breathing preserves straight torso line instead of bending at the hip
    const plank = getIllustrationPose('asset_ca_forearm_plank_prone');
    expect(plank).toBeDefined();
    if (plank) {
      const baseAngle = Math.atan2(
        plank.frames.setup.joints.shoulder[1] - plank.frames.setup.joints.hip[1],
        plank.frames.setup.joints.shoulder[0] - plank.frames.setup.joints.hip[0],
      );
      const mid = interpolatePoseCycle(plank, 0.5);
      const midAngle = Math.atan2(
        mid.joints.shoulder[1] - mid.joints.hip[1],
        mid.joints.shoulder[0] - mid.joints.hip[0],
      );
      const degDiff = Math.abs(((midAngle - baseAngle) * 180) / Math.PI);
      expect(degDiff).toBeLessThan(6);
    }

    // Holds stay at their authored hold pose (hips & ankles stay put; no repeated reps)
    const holdStabilityIds = ['sq_wall_sit', 'mb_childs_pose', 'ca_forearm_plank'];
    for (const id of holdStabilityIds) {
      const variant = MOVEMENT_VARIANTS.find((v) => v.id === id);
      expect(variant, id).toBeDefined();
      if (!variant) continue;
      const pose = getIllustrationPose(variant.assetSetId);
      expect(pose, id).toBeDefined();
      if (!pose) continue;

      const authoredHold = pose.frames.peak.joints;
      for (const t of SAMPLE_TIMES) {
        const frame = interpolatePoseCycle(pose, t);
        const ankleDrift = Math.hypot(
          frame.joints.ankle[0] - authoredHold.ankle[0],
          frame.joints.ankle[1] - authoredHold.ankle[1],
        );
        const hipDrift = Math.hypot(
          frame.joints.hip[0] - authoredHold.hip[0],
          frame.joints.hip[1] - authoredHold.hip[1],
        );
        expect(ankleDrift, `${id} ankle @ t=${t}`).toBeLessThan(0.1);
        expect(hipDrift, `${id} hip @ t=${t}`).toBeLessThanOrEqual(1.0);
      }
    }
  });

  it('keeps planted wrists anchored on bars/surfaces across the cycle (e.g. pullup & inverted row)', () => {
    const fixedWristIds = ['pu_pullup', 'pl_inverted_row_high'];
    for (const id of fixedWristIds) {
      const variant = MOVEMENT_VARIANTS.find((v) => v.id === id);
      expect(variant, id).toBeDefined();
      if (!variant) continue;
      const pose = getIllustrationPose(variant.assetSetId);
      expect(pose, id).toBeDefined();
      if (!pose) continue;

      const anchor = pose.frames.setup.joints.wrist;
      for (const t of SAMPLE_TIMES) {
        const frame = interpolatePoseCycle(pose, t);
        const drift = Math.hypot(frame.joints.wrist[0] - anchor[0], frame.joints.wrist[1] - anchor[1]);
        expect(drift, `${id} @ t=${t}`).toBeLessThan(0.5);
      }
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
