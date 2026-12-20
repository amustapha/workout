import type { IntensityDisplayMode, IntensityTarget, SessionResult, TalkCue } from '../../domain/types';
import type { PostSessionRecommendation } from '../../engine';

const TALK_TEXT: Record<TalkCue, string> = {
  sing: 'Easy: you could sing',
  full_sentences: 'Talk test: full sentences',
  short_phrases: 'Talk test: short phrases only',
  few_words: 'Talk test: a few words at a time',
  none: 'Hard effort: talking is difficult',
};

/** Plain-language effort cue. Raw heart rate is never shown here, whatever the display mode. */
export function intensityCue(target: IntensityTarget, mode: IntensityDisplayMode): string {
  const rpe = `Effort ${target.rpeRange[0]}–${target.rpeRange[1]} out of 10`;
  if (mode === 'rpe') return rpe;
  if (mode === 'hr') return `${TALK_TEXT[target.talkCue]} · ${rpe}`;
  return TALK_TEXT[target.talkCue];
}

export function formatClock(totalSec: number): string {
  const s = Math.max(0, Math.round(totalSec));
  const m = Math.floor(s / 60);
  return `${m}:${String(s % 60).padStart(2, '0')}`;
}

export function adaptationMessage(
  recommendation: PostSessionRecommendation | null,
  result: Pick<SessionResult, 'activeModerateSec' | 'activeVigorousSec'>,
): string {
  const lines: string[] = [];
  if (recommendation && recommendation.adaptations.length > 0) {
    lines.push(...recommendation.adaptations.map((a) => a.summary));
  }
  const mod = Math.round(result.activeModerateSec / 60);
  const vig = Math.round(result.activeVigorousSec / 60);
  if (vig > 0) {
    lines.push(`Logged ${mod} active moderate min and ${vig} active vigorous min`);
  } else {
    lines.push(`Logged ${mod} active moderate min`);
  }
  return lines.join('. ').replace(/\.\./g, '.');
}
