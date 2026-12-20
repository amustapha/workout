import { StyleSheet, Text, View } from 'react-native';
import { MUSCLE_GROUP_LABELS } from '../../data/muscle-map-geometry';
import type { WeeklyMuscleBalance } from '../../engine';
import { MuscleMapSvg } from '../MuscleMapSvg';
import { COLORS } from '../onboarding/theme';

export interface MuscleBalanceMiniMapProps {
  balance: WeeklyMuscleBalance;
  targetActiveAerobicMin: number;
}

export function MuscleBalanceMiniMap({
  balance,
  targetActiveAerobicMin,
}: MuscleBalanceMiniMapProps) {
  const overloadedLabels = balance.overloadedGroups.map((g) => MUSCLE_GROUP_LABELS[g]);
  const neglectedLabels = balance.neglectedGroups.slice(0, 4).map((g) => MUSCLE_GROUP_LABELS[g]);

  return (
    <View style={styles.card} testID="customize-muscle-balance-card">
      <View style={styles.headerRow}>
        <View style={styles.headerText}>
          <Text style={styles.title}>Weekly muscle balance</Text>
          <Text style={styles.subtitle}>Updates live as you move days, switch curves, or swap moves</Text>
        </View>
      </View>

      <View style={styles.bodyRow}>
        <View style={styles.mapWrap}>
          <MuscleMapSvg
            roles={balance.mapRoles}
            mode="compact"
            width={156}
            testID="customize-muscle-map"
          />
        </View>

        <View style={styles.statsCol}>
          <View style={styles.statBox}>
            <Text style={styles.statValue} testID="customize-weekly-sets">
              {balance.totalWeeklySets}
            </Text>
            <Text style={styles.statLabel}>Fractional weekly sets</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statValue} testID="customize-active-aerobic">
              {balance.estimatedActiveAerobicMin} / {targetActiveAerobicMin} min
            </Text>
            <Text style={styles.statLabel}>Active aerobic target</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statValue} testID="customize-day-split">
              {balance.activeDaysCount} active · {balance.restDaysCount} rest
            </Text>
            <Text style={styles.statLabel}>Planned total: {balance.totalPlannedMinutes} min</Text>
          </View>
        </View>
      </View>

      {overloadedLabels.length > 0 ? (
        <View style={styles.warnBanner} testID="customize-overloaded-banner">
          <Text style={styles.warnTitle}>High single-session volume (&gt;10 sets)</Text>
          <Text style={styles.warnText}>{overloadedLabels.join(', ')}</Text>
        </View>
      ) : null}

      {neglectedLabels.length > 0 ? (
        <View style={styles.infoBanner} testID="customize-neglected-banner">
          <Text style={styles.infoText}>
            Uncovered major groups this week: {neglectedLabels.join(', ')}
            {balance.neglectedGroups.length > 4 ? ` +${balance.neglectedGroups.length - 4} more` : ''}
          </Text>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    backgroundColor: COLORS.surface,
    gap: 12,
  },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  headerText: { gap: 2 },
  title: { fontSize: 17, fontWeight: '800', color: COLORS.text },
  subtitle: { fontSize: 13, color: COLORS.textSecondary },
  bodyRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 16,
  },
  mapWrap: { alignItems: 'center', justifyContent: 'center' },
  statsCol: { flex: 1, minWidth: 160, gap: 8 },
  statBox: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceMuted,
  },
  statValue: { fontSize: 15, fontWeight: '800', color: COLORS.text },
  statLabel: { fontSize: 12, color: COLORS.textSecondary },
  warnBanner: {
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.warningBorder,
    backgroundColor: COLORS.warningBg,
    gap: 2,
  },
  warnTitle: { fontSize: 13, fontWeight: '700', color: COLORS.warningText },
  warnText: { fontSize: 12, color: COLORS.warningText },
  infoBanner: {
    padding: 10,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceMuted,
  },
  infoText: { fontSize: 12, color: COLORS.textSecondary },
});
