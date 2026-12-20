import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { Zone } from '../../domain/types';
import { IntensitySparkline } from '../IntensitySparkline';
import { COLORS } from '../onboarding/theme';
import type { StationRef } from './home-helpers';

export interface TodayCardProps {
  eyebrow: string;
  summary: string;
  badges: readonly string[];
  zones: readonly Zone[];
  stations: readonly StationRef[];
  startLabel: string;
  onStart: () => void;
  onOpenStation: (station: StationRef) => void;
  children?: React.ReactNode;
}

export function TodayCard({
  eyebrow,
  summary,
  badges,
  zones,
  stations,
  startLabel,
  onStart,
  onOpenStation,
  children,
}: TodayCardProps) {
  return (
    <View style={styles.card} testID="home-today-card">
      <Text style={styles.eyebrow}>{eyebrow}</Text>
      <Text style={styles.summary} testID="today-summary">
        {summary}
      </Text>
      {badges.length > 0 ? (
        <View style={styles.badgeRow}>
          {badges.map((b) => (
            <View key={b} style={styles.badge}>
              <Text style={styles.badgeText}>{b}</Text>
            </View>
          ))}
        </View>
      ) : null}
      {zones.length > 0 ? (
        <View style={styles.spark}>
          <IntensitySparkline zones={zones} width={280} compact={false} testID="today-sparkline" />
        </View>
      ) : null}
      <Pressable
        accessibilityRole="button"
        onPress={onStart}
        style={styles.start}
        testID="start-workout-btn"
      >
        <Text style={styles.startText}>{startLabel}</Text>
      </Pressable>
      {children}
      {stations.length > 0 ? (
        <View style={styles.list} testID="today-exercises">
          <Text style={styles.listTitle}>In this session</Text>
          {stations.map((s) => (
            <Pressable
              key={`${s.index}-${s.variantId}`}
              accessibilityRole="button"
              accessibilityLabel={`${s.name}. Open exercise details`}
              onPress={() => onOpenStation(s)}
              style={styles.row}
              testID={`exercise-row-${s.index}`}
            >
              <Text style={styles.rowText}>{s.name}</Text>
              <Text style={styles.rowChevron}>›</Text>
            </Pressable>
          ))}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    padding: 18,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    backgroundColor: COLORS.surface,
    gap: 10,
  },
  eyebrow: { fontSize: 11, fontWeight: '800', letterSpacing: 0.8, color: COLORS.primaryBorder },
  summary: { fontSize: 22, fontWeight: '800', color: COLORS.text },
  badgeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.warningBorder,
    backgroundColor: COLORS.warningBg,
  },
  badgeText: { fontSize: 12, fontWeight: '600', color: COLORS.warningText },
  spark: { alignItems: 'flex-start' },
  start: {
    minHeight: 56,
    borderRadius: 14,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  startText: { fontSize: 18, fontWeight: '800', color: '#FFFFFF' },
  list: { gap: 4, marginTop: 4 },
  listTitle: { fontSize: 13, fontWeight: '700', color: COLORS.textMuted },
  row: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderSubtle,
  },
  rowText: { fontSize: 15, color: COLORS.text },
  rowChevron: { fontSize: 20, color: COLORS.textMuted },
});
