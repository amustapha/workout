import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import type { ScheduledOccurrence, TimeWindow, UserProfile } from '../../domain/types';
import {
  TIME_WINDOW_DEFAULT_TIMES,
  TIME_WINDOW_LABELS,
  inferTimeWindow,
  type CalendarGuardrail,
} from '../../engine';
import { useTheme, useThemedStyles, type Theme } from '../../theme';
import { plainZoneText } from '../effort-helpers';
import { occurrenceMeta, occurrenceTitle, todayLocalDate, weekdayShort } from '../home/home-helpers';
import { AppText, Banner, Button, Chip, FadeIn, Pill, PressableScale, SectionHeader } from '../ui';

const PICKABLE_WINDOWS: readonly TimeWindow[] = ['morning', 'midday', 'afternoon', 'evening'];

function dayNumber(localDate: string): string {
  return String(Number(localDate.split('-')[2] ?? '0'));
}

export interface WeeklyCalendarBoardProps {
  weekDates: readonly string[];
  occurrences: readonly ScheduledOccurrence[];
  profile: UserProfile;
  selectedOccurrenceId: string | null;
  guardrails: readonly CalendarGuardrail[];
  onSelectOccurrence: (occurrenceId: string) => void;
  onMoveDay: (occurrenceId: string, targetLocalDate: string) => void;
  onChangeTimeWindow: (occurrenceId: string, window: TimeWindow) => void;
  onToggleSkip: (occurrenceId: string) => void;
  onApplyGuardrailFix: (guardrail: CalendarGuardrail) => void;
}

export function WeeklyCalendarBoard({
  weekDates,
  occurrences,
  profile,
  selectedOccurrenceId,
  guardrails,
  onSelectOccurrence,
  onMoveDay,
  onChangeTimeWindow,
  onToggleSkip,
  onApplyGuardrailFix,
}: WeeklyCalendarBoardProps) {
  const t = useTheme();
  const styles = useThemedStyles(createStyles);
  const [movingOccId, setMovingOccId] = useState<string | null>(null);
  const [timingOccId, setTimingOccId] = useState<string | null>(null);
  const today = todayLocalDate();

  const byDate = new Map<string, ScheduledOccurrence[]>();
  for (const occ of occurrences) {
    const list = byDate.get(occ.localDate) ?? [];
    list.push(occ);
    byDate.set(occ.localDate, list);
  }

  return (
    <View style={styles.section} testID="customize-calendar-board">
      <SectionHeader title="This week" subtitle="Tap a session to tune its effort and moves below" />

      {weekDates.map((date, dayIdx) => {
        const dayOccs = byDate.get(date) ?? [];
        const isToday = date === today;
        const dateBadge = (
          <View style={[styles.dateBadge, isToday ? styles.dateBadgeToday : null]}>
            <AppText variant="caption" style={{ color: isToday ? t.colors.onAccent : t.colors.textMuted }}>
              {weekdayShort(date)}
            </AppText>
            <AppText variant="heading" style={{ color: isToday ? t.colors.onAccent : t.colors.text }}>
              {dayNumber(date)}
            </AppText>
          </View>
        );

        if (dayOccs.length === 0) {
          return (
            <View key={date} style={styles.dayRow} testID={`calendar-day-${dayIdx}`}>
              {dateBadge}
              <View style={styles.restBox}>
                <AppText variant="label" color="textMuted">
                  Rest day
                </AppText>
                <AppText variant="caption" color="textMuted">
                  Recovery keeps you going
                </AppText>
              </View>
            </View>
          );
        }

        return (
          <View key={date} style={styles.dayRow} testID={`calendar-day-${dayIdx}`}>
            {dateBadge}
            <View style={styles.dayOccs}>
              {dayOccs.map((occ) => {
                const isSelected = occ.id === selectedOccurrenceId;
                const isSkipped = occ.state === 'skipped';
                const window = inferTimeWindow(occ.localTime, occ.slotGroupId);
                const occGuardrails = guardrails.filter((g) => g.occurrenceId === occ.id);
                const isMoving = movingOccId === occ.id;
                const isTiming = timingOccId === occ.id;

                return (
                  <View
                    key={occ.id}
                    style={[styles.occCard, isSelected ? styles.occSelected : null, isSkipped ? styles.occSkipped : null]}
                    testID={`calendar-occ-${occ.id}`}
                  >
                    <PressableScale
                      accessibilityRole="button"
                      accessibilityState={{ selected: isSelected }}
                      onPress={() => onSelectOccurrence(occ.id)}
                      haptic="selection"
                      scaleTo={0.98}
                      style={styles.occMain}
                      testID={`calendar-select-${occ.id}`}
                    >
                      <View style={styles.occTitleRow}>
                        <AppText variant="subheading" style={[styles.flex1, isSkipped ? styles.strike : null]}>
                          {occurrenceTitle(occ)}
                        </AppText>
                        <Pill
                          icon="clock"
                          tone={isSelected ? 'primary' : 'muted'}
                          label={`${TIME_WINDOW_LABELS[window]}${occ.localTime ? ` · ${occ.localTime}` : ''}`}
                        />
                      </View>
                      <AppText variant="small" color="textMuted">
                        {isSkipped ? 'Skipped · rest day kept' : occurrenceMeta(occ, profile)}
                      </AppText>
                    </PressableScale>

                    <View style={styles.actionRow}>
                      <Chip
                        size="sm"
                        icon="calendar"
                        label="Move"
                        selected={isMoving}
                        onPress={() => {
                          setTimingOccId(null);
                          setMovingOccId(isMoving ? null : occ.id);
                        }}
                        testID={`calendar-move-btn-${occ.id}`}
                      />
                      <Chip
                        size="sm"
                        icon="clock"
                        label="Time"
                        selected={isTiming}
                        onPress={() => {
                          setMovingOccId(null);
                          setTimingOccId(isTiming ? null : occ.id);
                        }}
                        testID={`calendar-time-btn-${occ.id}`}
                      />
                      <Chip
                        size="sm"
                        icon={isSkipped ? 'undo' : 'moon'}
                        label={isSkipped ? 'Restore' : 'Skip'}
                        onPress={() => onToggleSkip(occ.id)}
                        testID={`calendar-skip-btn-${occ.id}`}
                      />
                    </View>

                    {isMoving ? (
                      <FadeIn offset={-6} style={styles.picker} testID={`calendar-move-picker-${occ.id}`}>
                        <AppText variant="caption" color="textMuted">
                          Move to…
                        </AppText>
                        <View style={styles.chipWrap}>
                          {weekDates.map((targetDate, targetIdx) => (
                            <Chip
                              key={targetDate}
                              size="sm"
                              label={weekdayShort(targetDate)}
                              selected={targetDate === occ.localDate}
                              disabled={targetDate === occ.localDate}
                              onPress={() => {
                                onMoveDay(occ.id, targetDate);
                                setMovingOccId(null);
                              }}
                              testID={`calendar-move-target-${dayIdx}-${targetIdx}`}
                            />
                          ))}
                        </View>
                      </FadeIn>
                    ) : null}

                    {isTiming ? (
                      <FadeIn offset={-6} style={styles.picker} testID={`calendar-time-picker-${occ.id}`}>
                        <AppText variant="caption" color="textMuted">
                          Time of day
                        </AppText>
                        <View style={styles.chipWrap}>
                          {PICKABLE_WINDOWS.map((w) => (
                            <Chip
                              key={w}
                              size="sm"
                              label={`${TIME_WINDOW_LABELS[w]} · ${TIME_WINDOW_DEFAULT_TIMES[w]}`}
                              selected={window === w}
                              onPress={() => {
                                onChangeTimeWindow(occ.id, w);
                                setTimingOccId(null);
                              }}
                              testID={`calendar-time-opt-${occ.id}-${w}`}
                            />
                          ))}
                        </View>
                      </FadeIn>
                    ) : null}

                    {occGuardrails.map((gr) => (
                      <Banner
                        key={gr.id}
                        tone={gr.severity === 'warning' ? 'warning' : 'info'}
                        lines={[plainZoneText(gr.message)]}
                        testID={`calendar-guardrail-${gr.kind}`}
                      >
                        {gr.fixAction ? (
                          <Button
                            label={plainZoneText(gr.fixAction.label)}
                            icon="sparkle"
                            size="sm"
                            variant="secondary"
                            onPress={() => onApplyGuardrailFix(gr)}
                            testID={`calendar-guardrail-fix-${gr.kind}`}
                            style={styles.fixBtn}
                          />
                        ) : null}
                      </Banner>
                    ))}
                  </View>
                );
              })}
            </View>
          </View>
        );
      })}
    </View>
  );
}

const createStyles = (t: Theme) =>
  StyleSheet.create({
    section: { gap: 10 },
    dayRow: { flexDirection: 'row', gap: 10, alignItems: 'flex-start' },
    dateBadge: {
      width: 52,
      paddingVertical: 8,
      borderRadius: t.radii.md,
      backgroundColor: t.colors.surfaceMuted,
      alignItems: 'center',
    },
    dateBadgeToday: { backgroundColor: t.colors.accent },
    restBox: {
      flex: 1,
      minHeight: 58,
      justifyContent: 'center',
      paddingHorizontal: 14,
      borderRadius: t.radii.lg,
      borderWidth: 1.5,
      borderStyle: 'dashed',
      borderColor: t.colors.border,
    },
    dayOccs: { flex: 1, gap: 8 },
    occCard: {
      padding: 12,
      gap: 10,
      borderRadius: t.radii.lg,
      backgroundColor: t.colors.surface,
      borderWidth: 2,
      borderColor: t.colors.surface,
      boxShadow: `0px 4px 14px ${t.colors.shadow}`,
    },
    occSelected: { borderColor: t.colors.primary },
    occSkipped: { opacity: 0.75 },
    occMain: { gap: 2 },
    occTitleRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
    flex1: { flexGrow: 1, flexShrink: 1 },
    strike: { textDecorationLine: 'line-through' },
    actionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
    picker: { gap: 6 },
    chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
    fixBtn: { alignSelf: 'flex-start', marginTop: 4 },
  });
