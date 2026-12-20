import { StyleSheet, View } from 'react-native';
import { sampleCurveZones } from '../../data';
import type { SafetyDecision, ScheduledOccurrence, UserProfile, WeekPlan } from '../../domain/types';
import {
  addLocalDays,
  buildPlanExplanationBadges,
  calculateSessionDurationSec,
  type PlanExplanationBadge,
} from '../../engine';
import { useTheme, useThemedStyles, type Theme } from '../../theme';
import { plainZoneText } from '../effort-helpers';
import { weekdayShort } from '../home/home-helpers';
import { AppText, Banner, Card, EffortHill, FadeIn, Icon, type BannerTone } from '../ui';
import { StepIntro, SubHeading, stepStyles as s } from './StepIntro';

export interface Step7PreviewProps {
  profile: UserProfile;
  safety: SafetyDecision;
  weekPlan: WeekPlan;
}

function badgeTone(tone: PlanExplanationBadge['tone']): BannerTone {
  if (tone === 'warning') return 'warning';
  if (tone === 'safety') return 'safety';
  return 'info';
}

function summarizeDay(occurrences: readonly ScheduledOccurrence[]): string {
  if (occurrences.length === 0) return 'Rest';
  if (occurrences.length > 1) return `${occurrences.length}× 5m`;
  const first = occurrences[0];
  if (!first) return 'Rest';
  const mins = Math.max(1, Math.round(calculateSessionDurationSec(first.blocks) / 60));
  return `${mins}m`;
}

export function Step7Preview({ profile, safety, weekPlan }: Step7PreviewProps) {
  const t = useTheme();
  const styles = useThemedStyles(createStyles);
  const badges = buildPlanExplanationBadges(profile, safety, weekPlan);

  const byDate = new Map<string, ScheduledOccurrence[]>();
  for (const occ of weekPlan.occurrences) {
    const existing = byDate.get(occ.localDate) ?? [];
    existing.push(occ);
    byDate.set(occ.localDate, existing);
  }

  const firstOccurrence = weekPlan.occurrences[0];
  const sampleZones = firstOccurrence
    ? sampleCurveZones({ shape: firstOccurrence.curvePreset, startZone: 1, peakZone: safety.maxZone, endZone: 1 }, 12)
    : [];

  return (
    <View style={s.section}>
      <StepIntro icon="sparkle" tint={1} title="Your first week is ready" lead="Built around your goal, schedule and safety check. Everything stays adjustable." />

      <Card>
        <AppText variant="subheading">Your 7 days</AppText>
        <View style={styles.weekStrip} testID="preview-week-strip">
          {Array.from({ length: 7 }, (_, idx) => {
            const date = addLocalDays(weekPlan.weekStartDate, idx);
            const dayOccs = byDate.get(date) ?? [];
            const isActive = dayOccs.length > 0;
            return (
              <FadeIn key={date} delay={idx * 50} style={styles.flex1}>
                <View style={[styles.dayTile, isActive ? styles.dayActive : null]} testID={`preview-day-${idx}`}>
                  <AppText
                    variant="caption"
                    numberOfLines={1}
                    style={[styles.dayText, { color: isActive ? t.colors.onHeroMuted : t.colors.textMuted }]}
                  >
                    {weekdayShort(date)}
                  </AppText>
                  {isActive ? (
                    <Icon name="bolt" size={16} color={t.colors.accent} />
                  ) : (
                    <Icon name="moon" size={16} color={t.colors.textMuted} />
                  )}
                  <AppText
                    variant="caption"
                    numberOfLines={1}
                    style={[styles.dayText, { color: isActive ? t.colors.onHero : t.colors.textMuted }]}
                  >
                    {summarizeDay(dayOccs)}
                  </AppText>
                </View>
              </FadeIn>
            );
          })}
        </View>
      </Card>

      {sampleZones.length > 0 ? (
        <Card>
          <AppText variant="subheading">How Day 1 will feel</AppText>
          <EffortHill zones={sampleZones} height={64} />
        </Card>
      ) : null}

      <SubHeading>Why this plan fits you</SubHeading>
      <View style={s.list} testID="preview-badges">
        {badges.map((badge, i) => (
          <FadeIn key={badge.id} delay={i * 60}>
            <Banner
              tone={badgeTone(badge.tone)}
              title={plainZoneText(badge.label)}
              lines={[plainZoneText(badge.detail)]}
              testID={`badge-${badge.id}`}
            />
          </FadeIn>
        ))}
      </View>
    </View>
  );
}

const createStyles = (t: Theme) =>
  StyleSheet.create({
    weekStrip: { flexDirection: 'row', gap: 4 },
    flex1: { flex: 1 },
    dayTile: {
      minHeight: 76,
      paddingVertical: 8,
      paddingHorizontal: 2,
      borderRadius: t.radii.md,
      backgroundColor: t.colors.surfaceMuted,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 4,
    },
    dayText: { fontSize: 11, lineHeight: 15 },
    dayActive: { backgroundColor: t.colors.hero },
  });
