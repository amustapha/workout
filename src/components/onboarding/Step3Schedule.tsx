import { StyleSheet, TextInput, View } from 'react-native';
import type { SessionFormat, TimeWindow } from '../../domain/types';
import { useTheme, useThemedStyles, type Theme } from '../../theme';
import { AppText, Chip, ChoiceCard, type IconName } from '../ui';
import { StepIntro, SubHeading, stepStyles as s } from './StepIntro';

interface FormatOption {
  id: SessionFormat;
  title: string;
  subtitle: string;
  icon: IconName;
  tint: 0 | 1 | 2 | 3;
}

const FORMAT_OPTIONS: readonly FormatOption[] = [
  { id: 'snacks_5m', title: '5-min snacks, 4–5× a day', subtitle: 'Short, office-friendly bursts spread through the day', icon: 'bolt', tint: 1 },
  { id: 'short_10m', title: '10 minutes', subtitle: 'A quick, focused daily routine', icon: 'timer', tint: 2 },
  { id: 'standard_30m', title: '30 minutes', subtitle: 'Balanced full-body strength & cardio', icon: 'clock', tint: 0 },
  { id: 'extended_60m', title: '60 minutes', subtitle: 'Complete strength, cardio & mobility sessions', icon: 'dumbbell', tint: 3 },
];

const DAYS_OPTIONS = [2, 3, 4, 5, 6, 7] as const;

const WINDOW_OPTIONS: ReadonlyArray<{ id: TimeWindow; label: string; icon: IconName }> = [
  { id: 'morning', label: 'Morning', icon: 'sun' },
  { id: 'midday', label: 'Midday', icon: 'sun' },
  { id: 'afternoon', label: 'Afternoon', icon: 'clock' },
  { id: 'evening', label: 'Evening', icon: 'moon' },
  { id: 'distributed', label: 'Spread out', icon: 'sparkle' },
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
  const t = useTheme();
  const styles = useThemedStyles(createStyles);
  return (
    <View style={s.section}>
      <StepIntro icon="calendar" tint={1} title="When can you move?" lead="Choose what realistically fits your week — consistency beats intensity." />

      <View style={s.list} accessibilityRole="radiogroup">
        {FORMAT_OPTIONS.map((opt) => (
          <ChoiceCard
            key={opt.id}
            title={opt.title}
            subtitle={opt.subtitle}
            icon={opt.icon}
            tint={opt.tint}
            selected={opt.id === sessionFormat}
            onPress={() => onChangeFormat(opt.id)}
            testID={`format-${opt.id}`}
          />
        ))}
      </View>

      <SubHeading>Days per week</SubHeading>
      <View style={styles.daysRow} accessibilityRole="radiogroup">
        {DAYS_OPTIONS.map((days) => (
          <Chip
            key={days}
            label={String(days)}
            role="radio"
            selected={days === daysPerWeek}
            onPress={() => onChangeDays(days)}
            testID={`days-${days}`}
            style={styles.dayChip}
          />
        ))}
      </View>

      <SubHeading>Best time of day</SubHeading>
      <View style={s.chipRow}>
        {WINDOW_OPTIONS.map((win) => (
          <Chip
            key={win.id}
            label={win.label}
            icon={win.icon}
            role="checkbox"
            showCheck
            selected={preferredWindows.includes(win.id)}
            onPress={() => onToggleWindow(win.id)}
            testID={`window-${win.id}`}
          />
        ))}
      </View>

      <View style={styles.field}>
        <SubHeading>Usual bedtime (optional)</SubHeading>
        <AppText variant="small" color="textMuted">
          We keep harder sessions at least 2 hours before sleep.
        </AppText>
        <TextInput
          accessibilityLabel="Usual bedtime in 24-hour HH:MM format"
          value={bedtimeLocal ?? ''}
          onChangeText={onChangeBedtime}
          placeholder="e.g. 22:30"
          placeholderTextColor={t.colors.textMuted}
          autoCapitalize="none"
          style={styles.input}
          testID="input-bedtime"
        />
      </View>
    </View>
  );
}

const createStyles = (t: Theme) =>
  StyleSheet.create({
    daysRow: { flexDirection: 'row', gap: 8 },
    dayChip: { flex: 1, paddingHorizontal: 0 },
    field: { gap: 6 },
    input: {
      minHeight: 52,
      paddingHorizontal: 14,
      borderRadius: t.radii.md,
      borderWidth: 2,
      borderColor: t.colors.border,
      backgroundColor: t.colors.surface,
      color: t.colors.text,
      fontFamily: t.fonts.bold,
      fontSize: 17,
    },
  });
