import { StyleSheet, View } from 'react-native';
import type { ScheduledOccurrence } from '../../domain/types';
import { useTheme, useThemedStyles, type Theme } from '../../theme';
import { AppText } from '../ui/AppText';
import { Icon } from '../ui/Icon';
import { PressableScale } from '../ui/PressableScale';
import { dayPillLabel, dayStatus, weekdayShort, type DayStatus } from './home-helpers';

export interface WeekStripProps {
  dates: readonly string[];
  byDate: ReadonlyMap<string, ScheduledOccurrence[]>;
  selectedDate: string;
  today: string;
  onSelect: (date: string) => void;
}

function StatusDot({ status, isToday }: { status: DayStatus; isToday: boolean }) {
  const t = useTheme();
  if (status === 'done') {
    return (
      <View style={[dotStyles.dot, { backgroundColor: t.colors.successStrong }]}>
        <Icon name="check" size={12} color="#FFFFFF" strokeWidth={3.4} />
      </View>
    );
  }
  let bg = t.colors.surfaceSunken;
  if (status === 'planned') bg = t.colors.borderStrong;
  if (isToday && status !== 'rest') bg = t.colors.accent;
  return <View style={[dotStyles.dot, dotStyles.small, { backgroundColor: bg }]} />;
}

export function WeekStrip({ dates, byDate, selectedDate, today, onSelect }: WeekStripProps) {
  const t = useTheme();
  const styles = useThemedStyles(createStyles);
  return (
    <View style={styles.row} testID="week-strip">
      {dates.map((date) => {
        const occs = byDate.get(date) ?? [];
        const label = dayPillLabel(occs);
        const selected = date === selectedDate;
        const isToday = date === today;
        const name = weekdayShort(date);
        return (
          <PressableScale
            key={date}
            accessibilityRole="button"
            accessibilityState={{ selected }}
            accessibilityLabel={`${name}${isToday ? ' (today)' : ''}: ${label}. Preview session`}
            onPress={() => onSelect(date)}
            haptic="selection"
            scaleTo={0.9}
            style={[styles.pill, isToday ? styles.today : null, selected ? styles.selected : null]}
            testID={`week-day-${date}`}
          >
            <AppText
              variant="caption"
              numberOfLines={1}
              style={[styles.dayLabel, { color: selected ? t.colors.bg : t.colors.textSecondary }]}
            >
              {name}
            </AppText>
            <StatusDot status={dayStatus(occs)} isToday={isToday} />
          </PressableScale>
        );
      })}
    </View>
  );
}

const dotStyles = StyleSheet.create({
  dot: { width: 20, height: 20, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  small: { width: 12, height: 12, borderRadius: 6, marginVertical: 4 },
});

const createStyles = (t: Theme) =>
  StyleSheet.create({
    row: { flexDirection: 'row', gap: 4 },
    dayLabel: { fontSize: 11, lineHeight: 15 },
    pill: {
      flex: 1,
      minHeight: 60,
      borderRadius: t.radii.md,
      borderWidth: 2,
      borderColor: 'transparent',
      backgroundColor: t.colors.surfaceMuted,
      alignItems: 'center',
      justifyContent: 'center',
      gap: 5,
    },
    today: { borderColor: t.colors.accent },
    selected: { backgroundColor: t.colors.text, borderColor: t.colors.text },
  });
