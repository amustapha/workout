import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import type { SessionFormat, TimeWindow } from '../../domain/types';
import { onboardingSharedStyles as s } from './theme';

interface FormatOption {
  id: SessionFormat;
  title: string;
  subtitle: string;
}

const FORMAT_OPTIONS: readonly FormatOption[] = [
  { id: 'snacks_5m', title: '5-min snacks ×4–5/day', subtitle: 'Short office-safe bursts spaced through the day' },
  { id: 'short_10m', title: '10 min', subtitle: 'Quick focused daily routine' },
  { id: 'standard_30m', title: '30 min', subtitle: 'Balanced full-body strength & cardio' },
  { id: 'extended_60m', title: '60 min', subtitle: 'Complete strength, cardio & mobility sessions' },
];

const DAYS_OPTIONS = [2, 3, 4, 5, 6, 7] as const;

const WINDOW_OPTIONS: ReadonlyArray<{ id: TimeWindow; label: string }> = [
  { id: 'morning', label: 'Morning' },
  { id: 'midday', label: 'Midday' },
  { id: 'afternoon', label: 'Afternoon' },
  { id: 'evening', label: 'Evening' },
  { id: 'distributed', label: 'Spread out' },
];

export interface Step3ScheduleProps {
  sessionFormat: SessionFormat;
  daysPerWeek: number;
  preferredWindows: TimeWindow[];
  bedtimeLocal?: string;
  onChangeFormat: (format: SessionFormat) => void;
  onChangeDays: (days: number) => void;
  onToggleWindow: (window: TimeWindow) => void;
  onChangeBedtime: (bedtime: string) => void;
}

export function Step3Schedule({
  sessionFormat,
  daysPerWeek,
  preferredWindows,
  bedtimeLocal,
  onChangeFormat,
  onChangeDays,
  onToggleWindow,
  onChangeBedtime,
}: Step3ScheduleProps) {
  return (
    <View style={s.section}>
      <Text style={s.heading}>Daily structure &amp; schedule</Text>
      <Text style={s.lead}>Choose the session length that realistically fits your week.</Text>

      <View style={s.cardGrid}>
        {FORMAT_OPTIONS.map((opt) => {
          const selected = opt.id === sessionFormat;
          return (
            <Pressable
              key={opt.id}
              accessibilityRole="radio"
              accessibilityState={{ checked: selected }}
              onPress={() => onChangeFormat(opt.id)}
              style={[s.card, selected && s.cardSelected]}
              testID={`format-${opt.id}`}
            >
              <Text style={[s.cardTitle, selected && s.cardTitleSelected]}>{opt.title}</Text>
              <Text style={s.cardSubtitle}>{opt.subtitle}</Text>
            </Pressable>
          );
        })}
      </View>

      <Text style={s.subHeading}>Days per week</Text>
      <View style={s.chipRow}>
        {DAYS_OPTIONS.map((days) => {
          const selected = days === daysPerWeek;
          return (
            <Pressable
              key={days}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => onChangeDays(days)}
              style={[s.chip, styles.dayChip, selected && s.chipSelected]}
              testID={`days-${days}`}
            >
              <Text style={[s.chipText, selected && s.chipTextSelected]}>{days}</Text>
            </Pressable>
          );
        })}
      </View>

      <Text style={s.subHeading}>Preferred time of day</Text>
      <View style={s.chipRow}>
        {WINDOW_OPTIONS.map((win) => {
          const selected = preferredWindows.includes(win.id);
          return (
            <Pressable
              key={win.id}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              onPress={() => onToggleWindow(win.id)}
              style={[s.chip, selected && s.chipSelected]}
              testID={`window-${win.id}`}
            >
              <Text style={[s.chipText, selected && s.chipTextSelected]}>{win.label}</Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.field}>
        <Text style={s.subHeading}>Usual bedtime — optional (HH:MM)</Text>
        <Text style={s.helperText}>
          Used to keep hard sessions at least 2 hours before sleep.
        </Text>
        <TextInput
          accessibilityLabel="Usual bedtime in 24-hour HH:MM format"
          value={bedtimeLocal ?? ''}
          onChangeText={onChangeBedtime}
          placeholder="e.g. 22:30"
          autoCapitalize="none"
          style={s.input}
          testID="input-bedtime"
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  dayChip: {
    minWidth: 48,
  },
  field: {
    gap: 6,
  },
});
