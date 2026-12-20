import type {
  CompiledSegment,
  IntensityDisplayMode,
  IntensityTarget,
  SessionPhase,
  SessionResult,
  TalkCue,
} from '../../domain/types';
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

export const PHASE_WORDS: Record<SessionPhase, string> = {
  warmup: 'Warm-up',
  main: 'Main set',
  finisher: 'Finisher',
  cooldown: 'Cool-down',
  mobility: 'Mobility',
};

export function segmentKindWord(kind: CompiledSegment['kind']): string {
  switch (kind) {
    case 'work':
      return 'Move';
    case 'rest':
      return 'Rest';
    case 'transition':
      return 'Get ready';
    case 'breathing_reset':
      return 'Breathe';
  }
}

export type BlockStatus = 'done' | 'current' | 'upcoming';

/** One status per session block, in order, for the segmented progress bar. */
export function blockProgress(segments: readonly CompiledSegment[], index: number): BlockStatus[] {
  const order: string[] = [];
  for (const s of segments) {
    if (order[order.length - 1] !== s.blockId) order.push(s.blockId);
  }
  const current = segments[index]?.blockId;
  const currentPos = current === undefined ? order.length : order.indexOf(current);
  return order.map((_, i) => {
    if (i < currentPos) return 'done';
    if (i === currentPos) return 'current';
    return 'upcoming';
  });
}

/** Fraction (0..1) of the current segment already elapsed. */
export function segmentElapsed01(durationSec: number, remainingSec: number): number {
  if (durationSec <= 0) return 1;
  return Math.min(1, Math.max(0, 1 - remainingSec / durationSec));
}

export function repsText(segment: Pick<CompiledSegment, 'targetReps' | 'targetRepRange' | 'perSide'>): string | undefined {
  let text: string | undefined;
  if (segment.targetReps) text = `${segment.targetReps} reps`;
  else if (segment.targetRepRange) text = `${segment.targetRepRange[0]}–${segment.targetRepRange[1]} reps`;
  if (text && segment.perSide) text += ' per side';
  return text;
}
