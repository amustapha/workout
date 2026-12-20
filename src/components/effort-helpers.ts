import type { Zone } from '../domain/types';

/**
 * Plain-language effort words for the canonical Z1–Z5 bridge (compiled-taxonomy §3.1 "User Label").
 * UI-only: the engine keeps working in zones.
 */
export const ZONE_WORDS: Record<Zone, string> = {
  1: 'Easy',
  2: 'Steady',
  3: 'Brisk',
  4: 'Hard',
  5: 'All-out',
};

export function zoneWord(zone: Zone): string {
  return ZONE_WORDS[zone];
}

export function peakZone(zones: readonly Zone[]): Zone | undefined {
  if (zones.length === 0) return undefined;
  return Math.max(...zones) as Zone;
}

/** Light moving-average smoothing so stepped zone samples read as a gentle hill. */
export function smoothZones(zones: readonly number[], passes = 2): number[] {
  let out = [...zones];
  for (let p = 0; p < passes; p += 1) {
    out = out.map((z, i) => {
      const prev = out[i - 1] ?? z;
      const next = out[i + 1] ?? z;
      return (prev + 2 * z + next) / 4;
    });
  }
  return out;
}

function trendWord(from: Zone, to: Zone): string {
  if (to > from) return 'builds to';
  if (to < from) return 'eases to';
  return 'holds at';
}

/** Screen-reader and caption text: "Starts easy, builds to brisk, then eases back to easy." */
export function describeEffortCurve(zones: readonly Zone[], progress?: number): string {
  const first = zones[0];
  const last = zones[zones.length - 1];
  const peak = peakZone(zones);
  if (first === undefined || last === undefined || peak === undefined) return 'No effort plan yet.';
  const parts = [`Starts ${zoneWord(first).toLowerCase()}`];
  if (peak !== first) parts.push(`${trendWord(first, peak)} ${zoneWord(peak).toLowerCase()}`);
  if (last !== peak) parts.push(`then eases back to ${zoneWord(last).toLowerCase()}`);
  let text = `${parts.join(', ')}.`;
  if (peak === first && last === first) text = `Holds ${zoneWord(first).toLowerCase()} the whole way.`;
  if (progress !== undefined) {
    const idx = Math.min(zones.length - 1, Math.max(0, Math.floor(progress * zones.length)));
    const now = zones[idx];
    if (now !== undefined) text += ` Right now: ${zoneWord(now).toLowerCase()}.`;
  }
  return text;
}

/** Rewrites engine copy such as "max Z3" or "Z1–Z2" into plain words for display. */
export function plainZoneText(text: string): string {
  return text
    .replace(/Steady Z2/g, 'Steady')
    .replace(/Z([1-5])\s?[–-]\s?Z([1-5])/g, (_m, a: string, b: string) =>
      `${ZONE_WORDS[Number(a) as Zone].toLowerCase()}–${ZONE_WORDS[Number(b) as Zone].toLowerCase()}`,
    )
    .replace(/\bZ([1-5])\b/g, (_m, a: string) => ZONE_WORDS[Number(a) as Zone].toLowerCase());
}
