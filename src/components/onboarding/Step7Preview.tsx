import { StyleSheet, Text, View } from 'react-native';
import { sampleCurveZones } from '../../data';
import type { SafetyDecision, ScheduledOccurrence, UserProfile, WeekPlan } from '../../domain/types';
import {
  addLocalDays,
  buildPlanExplanationBadges,
  calculateSessionDurationSec,
  type PlanExplanationBadge,
} from '../../engine';
import { IntensitySparkline } from '../IntensitySparkline';
import { COLORS, onboardingSharedStyles as s } from './theme';

const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

export interface Step7PreviewProps {
  profile: UserProfile;
  safety: SafetyDecision;
  weekPlan: WeekPlan;
}

function getBadgeStyle(tone: PlanExplanationBadge['tone']) {
  if (tone === 'warning') {
    return {
      borderColor: COLORS.warningBorder,
      backgroundColor: COLORS.warningBg,
      titleColor: COLORS.warningText,
    };
  }
  if (tone === 'safety') {
    return {
      borderColor: COLORS.primaryBorder,
      backgroundColor: COLORS.primarySoft,
      titleColor: COLORS.primary,
    };
  }
  return {
    borderColor: COLORS.borderSubtle,
    backgroundColor: COLORS.surface,
    titleColor: COLORS.text,
  };
}

function summarizeDay(occurrences: readonly ScheduledOccurrence[]): string {
  if (occurrences.length === 0) {
    return 'Rest';
  }
  if (occurrences.length > 1) {
    return `${occurrences.length}× 5m`;
  }
  const first = occurrences[0];
  if (!first) return 'Rest';
  const mins = Math.max(1, Math.round(calculateSessionDurationSec(first.blocks) / 60));
  return `${mins} min`;
}

export function Step7Preview({ profile, safety, weekPlan }: Step7PreviewProps) {
  const badges = buildPlanExplanationBadges(profile, safety, weekPlan);

  const byDate = new Map<string, ScheduledOccurrence[]>();
  for (const occ of weekPlan.occurrences) {
    const existing = byDate.get(occ.localDate) ?? [];
    existing.push(occ);
    byDate.set(occ.localDate, existing);
  }

  const firstOccurrence = weekPlan.occurrences[0];
  const sampleZones = firstOccurrence
    ? sampleCurveZones(
        {
          shape: firstOccurrence.curvePreset,
          startZone: 1,
          peakZone: safety.maxZone,
          endZone: 1,
        },
        10,
      )
    : [];

  return (
    <View style={s.section}>
      <Text style={s.heading}>Your first-week preview</Text>
      <Text style={s.lead}>
        Tailored to your goal, schedule, and safety screen. Everything stays adjustable later.
      </Text>

      <Text style={s.subHeading}>7-day schedule</Text>
      <View style={styles.weekStrip} testID="preview-week-strip">
        {DAY_NAMES.map((dayName, idx) => {
          const date = addLocalDays(weekPlan.weekStartDate, idx);
          const dayOccs = byDate.get(date) ?? [];
          const isActive = dayOccs.length > 0;
          return (
            <View
              key={date}
              style={[styles.dayTile, isActive && styles.dayTileActive]}
              testID={`preview-day-${idx}`}
            >
              <Text style={[styles.dayName, isActive && styles.dayNameActive]}>{dayName}</Text>
              <Text style={[styles.dayValue, isActive && styles.dayValueActive]}>
                {summarizeDay(dayOccs)}
              </Text>
            </View>
          );
        })}
      </View>

      {sampleZones.length > 0 ? (
        <View style={styles.curveCard}>
          <Text style={styles.curveTitle}>Day 1 intensity shape (max Z{safety.maxZone})</Text>
          <IntensitySparkline zones={sampleZones} width={260} height={56} />
        </View>
      ) : null}

      <Text style={s.subHeading}>Why this plan fits you</Text>
      <View style={styles.badgeList} testID="preview-badges">
        {badges.map((badge) => {
          const colors = getBadgeStyle(badge.tone);
          return (
            <View
              key={badge.id}
              style={[
                styles.badgeCard,
                {
                  borderColor: colors.borderColor,
                  backgroundColor: colors.backgroundColor,
                },
              ]}
              testID={`badge-${badge.id}`}
            >
              <Text style={[styles.badgeTitle, { color: colors.titleColor }]}>{badge.label}</Text>
              <Text style={s.helperText}>{badge.detail}</Text>
            </View>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  weekStrip: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  dayTile: {
    minWidth: 42,
    flexGrow: 1,
    paddingVertical: 10,
    paddingHorizontal: 6,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    backgroundColor: COLORS.surfaceMuted,
    alignItems: 'center',
    gap: 4,
  },
  dayTileActive: {
    borderColor: COLORS.primaryBorder,
    backgroundColor: COLORS.primarySoft,
  },
  dayName: {
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textMuted,
  },
  dayNameActive: {
    color: COLORS.primary,
  },
  dayValue: {
    fontSize: 11,
    fontWeight: '600',
    color: COLORS.textMuted,
  },
  dayValueActive: {
    color: COLORS.text,
  },
  curveCard: {
    padding: 14,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    backgroundColor: COLORS.surface,
    gap: 8,
    alignItems: 'center',
  },
  curveTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textSecondary,
    alignSelf: 'flex-start',
  },
  badgeList: {
    gap: 8,
  },
  badgeCard: {
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    gap: 3,
  },
  badgeTitle: {
    fontSize: 14,
    fontWeight: '700',
  },
});
