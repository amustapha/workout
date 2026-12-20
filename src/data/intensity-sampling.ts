import type { IntensityCurve, Zone } from '../domain/types';

function clampZone(n: number): Zone {
  return Math.min(5, Math.max(1, Math.round(n))) as Zone;
}

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

/** Samples an IntensityCurve into `samples` evenly spaced zones (for sparklines / pickers). */
export function sampleCurveZones(curve: IntensityCurve, samples = 12): Zone[] {
  const n = Math.max(2, Math.floor(samples));
  const start = curve.startZone ?? 1;
  const peak = curve.peakZone ?? 3;
  const end = curve.endZone ?? start;
  const out: Zone[] = [];
  for (let i = 0; i < n; i += 1) {
    const t = i / (n - 1);
    out.push(zoneAt(curve, t, start, peak, end, i));
  }
  return out;
}

function zoneAt(curve: IntensityCurve, t: number, start: number, peak: number, end: number, i: number): Zone {
  switch (curve.shape) {
    case 'flat':
      return clampZone(curve.startZone ?? curve.peakZone ?? 2);
    case 'ramp_up':
      return clampZone(lerp(start, peak, t));
    case 'taper_down':
      return clampZone(lerp(peak, curve.endZone ?? 1, t));
    case 'wave_intervals':
      return clampZone(Math.floor(i / 2) % 2 === 0 ? start : peak);
    case 'pyramid':
      return clampZone(t <= 0.5 ? lerp(start, peak, t * 2) : lerp(peak, end, (t - 0.5) * 2));
    case 'custom':
      return customZone(curve, t, start);
  }
}

function customZone(curve: IntensityCurve, t: number, fallback: number): Zone {
  const frames = [...(curve.keyframes ?? [])].sort((a, b) => a.t - b.t);
  let zone: number = frames[0]?.zone ?? fallback;
  for (const f of frames) {
    if (f.t <= t) zone = f.zone;
  }
  return clampZone(zone);
}

/** Screen-reader summary of a zone series, optionally including the live cursor position (0..1). */
export function describeIntensityCurve(zones: readonly Zone[], progress?: number): string {
  if (zones.length === 0) return 'Intensity curve is empty.';
  const first = zones[0] as Zone;
  const last = zones[zones.length - 1] as Zone;
  const peak = Math.max(...zones);
  const low = Math.min(...zones);
  let text = `Intensity curve, ${zones.length} steps. Starts at zone ${first}, peaks at zone ${peak}, lowest zone ${low}, ends at zone ${last}.`;
  if (progress !== undefined) {
    const idx = Math.min(zones.length - 1, Math.max(0, Math.floor(progress * zones.length)));
    text += ` Now at step ${idx + 1} of ${zones.length}, zone ${zones[idx]}.`;
  }
  return text;
}
