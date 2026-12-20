import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { ScheduledOccurrence } from '../../domain/types';
import { COLORS } from '../onboarding/theme';
import { dayPillLabel } from './home-helpers';

const DAY_NAMES = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

export interface WeekStripProps {
  dates: readonly string[];
  byDate: ReadonlyMap<string, ScheduledOccurrence[]>;
  selectedDate: string;
  today: string;
  onSelect: (date: string) => void;
}

export function WeekStrip({ dates, byDate, selectedDate, today, onSelect }: WeekStripProps) {
  return (
    <View style={styles.row} testID="week-strip">
      {dates.map((date, idx) => {
        const occs = byDate.get(date) ?? [];
        const label = dayPillLabel(occs);
        const selected = date === selectedDate;
        const name = DAY_NAMES[idx] ?? '';
        return (
          <Pressable
            key={date}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            accessibilityLabel={`${name}${date === today ? ' (today)' : ''}: ${label}. Preview session`}
            onPress={() => onSelect(date)}
            style={[styles.pill, occs.length > 0 && styles.pillActive, selected && styles.pillSelected]}
            testID={`week-day-${date}`}
          >
            <Text style={[styles.name, selected && styles.nameSelected]}>{name}</Text>
            <Text style={[styles.state, selected && styles.nameSelected]}>{label}</Text>
            {date === today ? <View style={styles.dot} /> : null}
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  pill: {
    minWidth: 44,
    minHeight: 56,
    flexGrow: 1,
    paddingVertical: 8,
    paddingHorizontal: 4,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
    backgroundColor: COLORS.surfaceMuted,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 2,
  },
  pillActive: { backgroundColor: COLORS.primarySoft, borderColor: COLORS.primaryBorder },
  pillSelected: { backgroundColor: COLORS.primary, borderColor: COLORS.primary },
  name: { fontSize: 12, fontWeight: '700', color: COLORS.textSecondary },
  state: { fontSize: 11, fontWeight: '600', color: COLORS.text },
  nameSelected: { color: '#FFFFFF' },
  dot: { width: 5, height: 5, borderRadius: 3, backgroundColor: COLORS.successBorder },
});
