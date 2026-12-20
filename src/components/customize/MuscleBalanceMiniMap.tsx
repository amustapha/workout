import { StyleSheet, View } from 'react-native';
import { MUSCLE_GROUP_LABELS } from '../../data/muscle-map-geometry';
import type { WeeklyMuscleBalance } from '../../engine';
import { useThemedStyles, type Theme } from '../../theme';
import { MuscleMapSvg } from '../MuscleMapSvg';
import { AppText, Banner, Card } from '../ui';

export interface MuscleBalanceMiniMapProps {
  balance: WeeklyMuscleBalance;
  targetActiveAerobicMin: number;
}

function Stat({ value, label, testID }: { value: string; label: string; testID?: string }) {
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.stat}>
      <AppText variant="heading" testID={testID}>
        {value}
      </AppText>
      <AppText variant="caption" color="textMuted">
        {label}
      </AppText>
    </View>
  );
}

export function MuscleBalanceMiniMap({ balance, targetActiveAerobicMin }: MuscleBalanceMiniMapProps) {
  const styles = useThemedStyles(createStyles);
  const overloadedLabels = balance.overloadedGroups.map((g) => MUSCLE_GROUP_LABELS[g]);
  const neglectedLabels = balance.neglectedGroups.slice(0, 4).map((g) => MUSCLE_GROUP_LABELS[g]);

  return (
    <Card testID="customize-muscle-balance-card">
      <View>
        <AppText variant="subheading">Your week at a glance</AppText>
        <AppText variant="small" color="textMuted">
          Updates live as you move days, change effort or swap moves
        </AppText>
      </View>

      <View style={styles.bodyRow}>
        <MuscleMapSvg roles={balance.mapRoles} mode="compact" width={124} testID="customize-muscle-map" />
        <View style={styles.statsCol}>
          <Stat
            value={`${balance.estimatedActiveAerobicMin} / ${targetActiveAerobicMin}`}
            label="Active minutes vs. weekly goal"
            testID="customize-active-aerobic"
          />
          <Stat
            value={`${balance.activeDaysCount} on · ${balance.restDaysCount} off`}
            label={`Planned total: ${balance.totalPlannedMinutes} min`}
            testID="customize-day-split"
          />
          <Stat value={String(balance.totalWeeklySets)} label="Weekly strength sets" testID="customize-weekly-sets" />
        </View>
      </View>

      {overloadedLabels.length > 0 ? (
        <Banner
          tone="warning"
          title="A lot in one session (more than 10 sets)"
          lines={[overloadedLabels.join(', ')]}
          testID="customize-overloaded-banner"
        />
      ) : null}

      {neglectedLabels.length > 0 ? (
        <Banner
          tone="info"
          lines={[
            `Not covered this week: ${neglectedLabels.join(', ')}${
              balance.neglectedGroups.length > 4 ? ` +${balance.neglectedGroups.length - 4} more` : ''
            }`,
          ]}
          testID="customize-neglected-banner"
        />
      ) : null}
    </Card>
  );
}

const createStyles = (t: Theme) =>
  StyleSheet.create({
    bodyRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 14 },
    statsCol: { flex: 1, minWidth: 140, gap: 8 },
    stat: {
      paddingHorizontal: 12,
      paddingVertical: 8,
      borderRadius: t.radii.md,
      backgroundColor: t.colors.surfaceMuted,
    },
  });
