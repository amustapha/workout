import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { ScheduledOccurrence, TimeWindow, UserProfile } from '../../domain/types';
import {
  TIME_WINDOW_DEFAULT_TIMES,
  TIME_WINDOW_LABELS,
  inferTimeWindow,
  type CalendarGuardrail,
} from '../../engine';
import { describeOccurrence } from '../home/home-helpers';
import { COLORS } from '../onboarding/theme';

const DAY_NAMES = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const PICKABLE_WINDOWS: readonly TimeWindow[] = ['morning', 'midday', 'afternoon', 'evening'];

function formatDayHeading(localDate: string): string {
  const [y = '2026', m = '1', d = '1'] = localDate.split('-');
  const dt = new Date(Date.UTC(Number(y), Number(m) - 1, Number(d)));
  const dayName = DAY_NAMES[dt.getUTCDay()] ?? 'Day';
  return `${dayName} · ${m}/${d}`;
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
  const [movingOccId, setMovingOccId] = useState<string | null>(null);
  const [timingOccId, setTimingOccId] = useState<string | null>(null);

  const byDate = new Map<string, ScheduledOccurrence[]>();
  for (const occ of occurrences) {
    const list = byDate.get(occ.localDate) ?? [];
    list.push(occ);
    byDate.set(occ.localDate, list);
  }

  return (
    <View style={styles.section} testID="customize-calendar-board">
      <View style={styles.header}>
        <Text style={styles.title}>Weekly schedule</Text>
        <Text style={styles.subtitle}>Tap a session to edit its curve &amp; exercises, or move days below</Text>
      </View>

      {weekDates.map((date, dayIdx) => {
        const dayOccs = byDate.get(date) ?? [];
        const dayLabel = formatDayHeading(date);

        if (dayOccs.length === 0) {
          return (
            <View key={date} style={styles.restRow} testID={`calendar-day-${dayIdx}`}>
              <Text style={styles.dayLabel}>{dayLabel}</Text>
              <Text style={styles.restText}>Rest day · Recovery preserved</Text>
            </View>
          );
        }

        return (
          <View key={date} style={styles.dayGroup} testID={`calendar-day-${dayIdx}`}>
            <Text style={styles.dayLabel}>{dayLabel}</Text>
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
                  style={[
                    styles.occCard,
                    isSelected ? styles.occCardSelected : null,
                    isSkipped ? styles.occCardSkipped : null,
                  ]}
                  testID={`calendar-occ-${occ.id}`}
                >
                  <Pressable
                    accessibilityRole="button"
                    onPress={() => onSelectOccurrence(occ.id)}
                    style={styles.occMain}
                    testID={`calendar-select-${occ.id}`}
                  >
                    <View style={styles.occTitleRow}>
                      <Text style={[styles.occTitle, isSkipped ? styles.textStrike : null]}>
                        {describeOccurrence(occ, profile)}
                      </Text>
                      <View style={styles.windowBadge}>
                        <Text style={styles.windowBadgeText}>
                          {TIME_WINDOW_LABELS[window]}
                          {occ.localTime ? ` · ${occ.localTime}` : ''}
                        </Text>
                      </View>
                    </View>
                    {isSkipped ? (
                      <Text style={styles.skippedTag}>Skipped · Rest day preserved</Text>
                    ) : null}
                  </Pressable>

                  <View style={styles.actionRow}>
                    <Pressable
                      accessibilityRole="button"
                      onPress={() => {
                        setTimingOccId(null);
                        setMovingOccId(isMoving ? null : occ.id);
                      }}
                      style={[styles.actionBtn, isMoving ? styles.actionBtnActive : null]}
                      testID={`calendar-move-btn-${occ.id}`}
                    >
                      <Text style={[styles.actionBtnText, isMoving ? styles.actionBtnTextActive : null]}>
                        Move Day
                      </Text>
                    </Pressable>

                    <Pressable
                      accessibilityRole="button"
                      onPress={() => {
                        setMovingOccId(null);
                        setTimingOccId(isTiming ? null : occ.id);
                      }}
                      style={[styles.actionBtn, isTiming ? styles.actionBtnActive : null]}
                      testID={`calendar-time-btn-${occ.id}`}
                    >
                      <Text style={[styles.actionBtnText, isTiming ? styles.actionBtnTextActive : null]}>
                        Change Time
                      </Text>
                    </Pressable>

                    <Pressable
                      accessibilityRole="button"
                      onPress={() => onToggleSkip(occ.id)}
                      style={styles.actionBtn}
                      testID={`calendar-skip-btn-${occ.id}`}
                    >
                      <Text style={styles.actionBtnText}>{isSkipped ? 'Restore' : 'Skip'}</Text>
                    </Pressable>
                  </View>

                  {isMoving ? (
                    <View style={styles.pickerRow} testID={`calendar-move-picker-${occ.id}`}>
                      <Text style={styles.pickerPrompt}>Move to:</Text>
                      <View style={styles.chipWrap}>
                        {weekDates.map((targetDate, targetIdx) => {
                          const isCurrent = targetDate === occ.localDate;
                          return (
                            <Pressable
                              key={targetDate}
                              accessibilityRole="button"
                              disabled={isCurrent}
                              onPress={() => {
                                onMoveDay(occ.id, targetDate);
                                setMovingOccId(null);
                              }}
                              style={[styles.miniChip, isCurrent ? styles.miniChipCurrent : null]}
                              testID={`calendar-move-target-${dayIdx}-${targetIdx}`}
                            >
                              <Text
                                style={[
                                  styles.miniChipText,
                                  isCurrent ? styles.miniChipTextCurrent : null,
                                ]}
                              >
                                {formatDayHeading(targetDate).split(' · ')[0]}
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    </View>
                  ) : null}

                  {isTiming ? (
                    <View style={styles.pickerRow} testID={`calendar-time-picker-${occ.id}`}>
                      <Text style={styles.pickerPrompt}>Time window:</Text>
                      <View style={styles.chipWrap}>
                        {PICKABLE_WINDOWS.map((w) => {
                          const active = window === w;
                          return (
                            <Pressable
                              key={w}
                              accessibilityRole="button"
                              onPress={() => {
                                onChangeTimeWindow(occ.id, w);
                                setTimingOccId(null);
                              }}
                              style={[styles.miniChip, active ? styles.miniChipCurrent : null]}
                              testID={`calendar-time-opt-${occ.id}-${w}`}
                            >
                              <Text
                                style={[
                                  styles.miniChipText,
                                  active ? styles.miniChipTextCurrent : null,
                                ]}
                              >
                                {TIME_WINDOW_LABELS[w]} ({TIME_WINDOW_DEFAULT_TIMES[w]})
                              </Text>
                            </Pressable>
                          );
                        })}
                      </View>
                    </View>
                  ) : null}

                  {occGuardrails.map((gr) => (
                    <View
                      key={gr.id}
                      style={styles.guardrailBox}
                      testID={`calendar-guardrail-${gr.kind}`}
                    >
                      <Text style={styles.guardrailText}>{gr.message}</Text>
                      {gr.fixAction ? (
                        <Pressable
                          accessibilityRole="button"
                          onPress={() => onApplyGuardrailFix(gr)}
                          style={styles.fixBtn}
                          testID={`calendar-guardrail-fix-${gr.kind}`}
                        >
                          <Text style={styles.fixBtnText}>{gr.fixAction.label}</Text>
                        </Pressable>
                      ) : null}
                    </View>
                  ))}
                </View>
              );
            })}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: 10 },
  header: { gap: 2 },
  title: { fontSize: 17, fontWeight: '800', color: COLORS.text },
  subtitle: { fontSize: 13, color: COLORS.textSecondary },
  dayGroup: { gap: 6 },
  dayLabel: { fontSize: 13, fontWeight: '700', color: COLORS.textSecondary },
  restRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: COLORS.border,
    backgroundColor: COLORS.surfaceMuted,
  },
  restText: { fontSize: 13, color: COLORS.textMuted },
  occCard: {
    padding: 14,
    borderRadius: 14,
    borderWidth: 1.5,
    borderColor: COLORS.borderSubtle,
    backgroundColor: COLORS.surface,
    gap: 10,
  },
  occCardSelected: {
    borderColor: COLORS.primaryBorder,
    backgroundColor: COLORS.primarySoft,
  },
  occCardSkipped: {
    opacity: 0.72,
    backgroundColor: COLORS.surfaceMuted,
  },
  occMain: { gap: 4 },
  occTitleRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 8,
  },
  occTitle: { fontSize: 15, fontWeight: '700', color: COLORS.text, flexShrink: 1 },
  textStrike: { textDecorationLine: 'line-through', color: COLORS.textMuted },
  windowBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 999,
    backgroundColor: COLORS.surfaceMuted,
    borderWidth: 1,
    borderColor: COLORS.borderSubtle,
  },
  windowBadgeText: { fontSize: 12, fontWeight: '600', color: COLORS.textSecondary },
  skippedTag: { fontSize: 12, fontWeight: '600', color: COLORS.textMuted },
  actionRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  actionBtn: {
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionBtnActive: {
    borderColor: COLORS.primaryBorder,
    backgroundColor: COLORS.primary,
  },
  actionBtnText: { fontSize: 12, fontWeight: '700', color: COLORS.text },
  actionBtnTextActive: { color: '#FFFFFF' },
  pickerRow: {
    padding: 10,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceMuted,
    gap: 8,
  },
  pickerPrompt: { fontSize: 12, fontWeight: '700', color: COLORS.textSecondary },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  miniChip: {
    minHeight: 34,
    paddingHorizontal: 10,
    borderRadius: 999,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  miniChipCurrent: {
    borderColor: COLORS.primaryBorder,
    backgroundColor: COLORS.primarySoft,
  },
  miniChipText: { fontSize: 12, fontWeight: '600', color: COLORS.text },
  miniChipTextCurrent: { color: COLORS.primary },
  guardrailBox: {
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: COLORS.warningBorder,
    backgroundColor: COLORS.warningBg,
    gap: 8,
  },
  guardrailText: { fontSize: 12, lineHeight: 18, color: COLORS.warningText },
  fixBtn: {
    alignSelf: 'flex-start',
    minHeight: 34,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: COLORS.warningBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fixBtnText: { fontSize: 12, fontWeight: '700', color: '#FFFFFF' },
});
