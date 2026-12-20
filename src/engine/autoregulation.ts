import { getVariantById } from '../data/catalog';
import type {
  Adaptation,
  Joint,
  SafetyState,
  SessionResult,
  UserProfile,
} from '../domain/types';

export interface WeeklyAccounting {
  totalElapsedSec: number;
  totalElapsedMin: number;
  activeModerateSec: number;
  activeModerateMin: number;
  activeVigorousSec: number;
  activeVigorousMin: number;
  whoEquivalentAerobicSec: number;
  whoEquivalentAerobicMin: number;
  strengthSetsCompleted: number;
  sessionsCompleted: number;
}

export interface JointPainAssessment {
  joint: Joint;
  score: number;
  action: 'monitor' | 'swap_joint_offender' | 'stop_and_route';
}

export interface PostSessionRecommendation {
  adaptations: Adaptation[];
  symptomRoute?: SafetyState;
  flaggedJoints: JointPainAssessment[];
  shouldAutoStartNextInterval: false;
  welcomeBackVolumeScale?: number;
  deloadRecommended: boolean;
  explanation: string;
}

const MS_PER_DAY = 86_400_000;

function daysBetweenIso(earlierIso: string, laterIso: string): number {
  const a = Date.parse(earlierIso);
  const b = Date.parse(laterIso);
  if (Number.isNaN(a) || Number.isNaN(b)) {
    return 0;
  }
  return Math.floor((b - a) / MS_PER_DAY);
}

/**
 * Computes weekly aerobic & resistance accounting strictly per WHO/OpenAI rules:
 * - Active aerobic WHO minutes = (activeModerateSec + 2 * activeVigorousSec) / 60
 * - Never counts total elapsed timer duration or strength rest intervals toward aerobic minutes.
 */
export function computeWeeklyAccounting(results: readonly SessionResult[]): WeeklyAccounting {
  let totalElapsedSec = 0;
  let activeModerateSec = 0;
  let activeVigorousSec = 0;
  let strengthSetsCompleted = 0;

  for (const r of results) {
    totalElapsedSec += Math.max(0, r.elapsedSec);
    activeModerateSec += Math.max(0, r.activeModerateSec);
    activeVigorousSec += Math.max(0, r.activeVigorousSec);

    if (r.variantLogs) {
      for (const log of r.variantLogs) {
        const variant = getVariantById(log.variantId);
        const isStrengthVariant =
          variant !== undefined &&
          variant.pattern !== 'cardio_cyclic' &&
          variant.pattern !== 'mobility';
        if (isStrengthVariant) {
          strengthSetsCompleted += Math.max(0, log.setsCompleted);
        }
      }
    }
  }

  const whoEquivalentAerobicSec = activeModerateSec + 2 * activeVigorousSec;

  return {
    totalElapsedSec,
    totalElapsedMin: Math.round((totalElapsedSec / 60) * 100) / 100,
    activeModerateSec,
    activeModerateMin: Math.round((activeModerateSec / 60) * 100) / 100,
    activeVigorousSec,
    activeVigorousMin: Math.round((activeVigorousSec / 60) * 100) / 100,
    whoEquivalentAerobicSec,
    whoEquivalentAerobicMin: Math.round((whoEquivalentAerobicSec / 60) * 100) / 100,
    strengthSetsCompleted,
    sessionsCompleted: results.length,
  };
}

export function checkMissedWeekWelcomeBack(
  history: readonly SessionResult[],
  referenceIsoDate: string,
): { triggered: boolean; missedDays: number; volumeScale: number } {
  if (history.length === 0) {
    return { triggered: false, missedDays: 0, volumeScale: 1 };
  }
  const sorted = [...history].sort((a, b) => Date.parse(b.completedAt) - Date.parse(a.completedAt));
  const latest = sorted[0]!;
  const missedDays = daysBetweenIso(latest.completedAt, referenceIsoDate);
  if (missedDays >= 7) {
    return { triggered: true, missedDays, volumeScale: 0.7 };
  }
  return { triggered: false, missedDays, volumeScale: 1 };
}

function chooseProgressionDimension(profile: UserProfile): Adaptation['dimension'] {
  // Strict order for deconditioned/stamina starters: duration -> frequency -> intensity
  if (profile.capacityTier <= 1 || profile.goalPrimary === 'stamina') {
    if (profile.sessionFormat === 'snacks_5m' || profile.sessionFormat === 'short_10m') {
      return 'duration';
    }
    if (profile.daysPerWeek < 4) {
      return 'frequency';
    }
    return 'intensity';
  }
  if (profile.goalPrimary === 'strength' || profile.goalPrimary === 'hypertrophy') {
    return 'volume';
  }
  return 'duration';
}

export function applyPostSessionFeedback(
  history: readonly SessionResult[],
  result: SessionResult,
  profile: UserProfile,
): PostSessionRecommendation {
  const adaptations: Adaptation[] = [];
  const flaggedJoints: JointPainAssessment[] = [];
  let symptomRoute: SafetyState | undefined = result.symptomRouteTriggered;
  let welcomeBackVolumeScale: number | undefined;
  let deloadRecommended = false;

  // 1. Check missed >= 7 days welcome-back rule
  const welcomeBack = checkMissedWeekWelcomeBack(history, result.completedAt);
  if (welcomeBack.triggered) {
    welcomeBackVolumeScale = welcomeBack.volumeScale;
    adaptations.push({
      id: `adapt_welcomeback_${result.occurrenceId}`,
      userId: profile.id,
      appliedAt: result.completedAt,
      trigger: 'missed_week',
      dimension: 'volume',
      summary: `Welcome back after ${welcomeBack.missedDays} days away: scaling next session to 70% volume.`,
      affectedOccurrenceIds: [result.occurrenceId],
    });
  }

  // 2. Silbernagel pain-monitoring rule & clinical symptom routing
  const painFlags = result.painFlags ?? [];
  let hasActionablePain = false;
  for (const pf of painFlags) {
    if (pf.score >= 7) {
      hasActionablePain = true;
      flaggedJoints.push({ joint: pf.joint, score: pf.score, action: 'stop_and_route' });
      if (!symptomRoute) {
        symptomRoute = 'review';
      }
    } else if (pf.score >= 4) {
      hasActionablePain = true;
      flaggedJoints.push({ joint: pf.joint, score: pf.score, action: 'swap_joint_offender' });
    } else if (pf.score > 0) {
      flaggedJoints.push({ joint: pf.joint, score: pf.score, action: 'monitor' });
    }
  }

  if (hasActionablePain || result.nextDayFunction === 'impaired') {
    const jointList = flaggedJoints
      .filter((j) => j.action !== 'monitor')
      .map((j) => `${j.joint} (${j.score}/10)`)
      .join(', ');
    adaptations.push({
      id: `adapt_pain_${result.occurrenceId}`,
      userId: profile.id,
      appliedAt: result.completedAt,
      trigger: 'pain_flag',
      dimension: 'variant',
      summary:
        jointList.length > 0
          ? `Joint discomfort reported (${jointList}): swapping joint-offending exercises and recording partial work.`
          : 'Impaired next-day function reported: regressing offending movements and reducing load.',
      affectedOccurrenceIds: [result.occurrenceId],
    });
  }

  if (
    symptomRoute === 'emergency' ||
    symptomRoute === 'urgent' ||
    symptomRoute === 'review'
  ) {
    return {
      adaptations,
      symptomRoute,
      flaggedJoints,
      shouldAutoStartNextInterval: false,
      welcomeBackVolumeScale,
      deloadRecommended: false,
      explanation: `Clinical symptom route (${symptomRoute}) triggered. Partial work recorded; timers paused without auto-starting the next interval.`,
    };
  }

  // 3. Evaluate progression or regression from recent history + current result
  const combined = [...history, result];
  const prev = history.length > 0 ? history[history.length - 1] : undefined;

  const twoTooEasy =
    !hasActionablePain &&
    prev !== undefined &&
    prev.feedbackEffort === 'too_easy' &&
    prev.completionPct >= 90 &&
    result.feedbackEffort === 'too_easy' &&
    result.completionPct >= 90;

  const twoTooHard =
    prev !== undefined &&
    prev.feedbackEffort === 'too_hard' &&
    result.feedbackEffort === 'too_hard';

  const lowCompletion = result.completionPct < 70;

  if (twoTooHard || lowCompletion) {
    adaptations.push({
      id: `adapt_regress_${result.occurrenceId}`,
      userId: profile.id,
      appliedAt: result.completedAt,
      trigger: 'two_hard',
      dimension: 'volume',
      summary: twoTooHard
        ? 'Two consecutive sessions felt too hard: dialing back volume by one step for sustainable recovery.'
        : 'Session completion was under 70%: dialing back volume so the next workout feels manageable.',
      affectedOccurrenceIds: [result.occurrenceId],
    });

    const recentImpaired = combined
      .slice(-2)
      .filter((r) => r.nextDayFunction === 'impaired' || r.feedbackEffort === 'too_hard').length;
    if (twoTooHard && recentImpaired >= 2) {
      deloadRecommended = true;
      adaptations.push({
        id: `adapt_deload_${result.occurrenceId}`,
        userId: profile.id,
        appliedAt: result.completedAt,
        trigger: 'deload',
        dimension: 'deload',
        summary: 'Recommending a 5-7 day deload (-30-40% volume, Z1-Z2 only) to restore readiness.',
        affectedOccurrenceIds: [result.occurrenceId],
      });
    }
  } else if (twoTooEasy) {
    const dimension = chooseProgressionDimension(profile);
    adaptations.push({
      id: `adapt_progress_${result.occurrenceId}`,
      userId: profile.id,
      appliedAt: result.completedAt,
      trigger: 'two_easy',
      dimension,
      summary: `Progressed one dimension (${dimension}) because your last two sessions felt too easy at >=90% completion.`,
      affectedOccurrenceIds: [result.occurrenceId],
    });
  }

  const explanation =
    adaptations.length > 0
      ? adaptations.map((a) => a.summary).join(' ')
      : 'Session logged as just right; keeping your current plan steady.';

  return {
    adaptations,
    symptomRoute,
    flaggedJoints,
    shouldAutoStartNextInterval: false,
    welcomeBackVolumeScale,
    deloadRecommended,
    explanation,
  };
}
