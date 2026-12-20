import AsyncStorage from '@react-native-async-storage/async-storage';
import { useEffect, useMemo, useState } from 'react';
import { Platform, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import type { SafetyDecision, UserProfile } from '../../domain/types';
import {
  cancelSnackReminders,
  isSuppressedByBedtime,
  isWithinQuietHours,
  scheduleSnackReminders,
  type QuietHours,
} from '../../platform/notifications';
import { COLORS } from '../onboarding/theme';

const CORE_ANCHORS = ['08:00', '11:00', '14:00', '17:00'] as const;
const EVENING_MOBILITY_ANCHOR = '20:00';
const STORAGE_KEY = 'workout:v1:snack_reminders';

const QUIET_PRESETS: ReadonlyArray<{ id: string; label: string; quiet: QuietHours }> = [
  { id: '22-07', label: '22:00 – 07:00', quiet: { startLocal: '22:00', endLocal: '07:00' } },
  { id: '21-07', label: '21:00 – 07:00', quiet: { startLocal: '21:00', endLocal: '07:00' } },
  { id: '23-06', label: '23:00 – 06:00', quiet: { startLocal: '23:00', endLocal: '06:00' } },
];

interface PersistedSnackPrefs {
  enabled: boolean;
  selectedAnchors: string[];
  includeEveningMobility: boolean;
  quietIndex: number;
}

function buildAnchorList(coreAnchors: readonly string[], includeEvening: boolean): string[] {
  const list = [...coreAnchors];
  if (includeEvening && !list.includes(EVENING_MOBILITY_ANCHOR)) {
    list.push(EVENING_MOBILITY_ANCHOR);
  }
  return list.sort();
}

export interface SnackNotificationsPanelProps {
  profile: UserProfile;
  safety: SafetyDecision;
}

export function SnackNotificationsPanel({ profile, safety }: SnackNotificationsPanelProps) {
  const [enabled, setEnabled] = useState(false);
  const [selectedAnchors, setSelectedAnchors] = useState<string[]>([...CORE_ANCHORS]);
  const [includeEveningMobility, setIncludeEveningMobility] = useState(false);
  const [quietIndex, setQuietIndex] = useState(0);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const quietPreset = QUIET_PRESETS[quietIndex] ?? QUIET_PRESETS[0]!;
  const bedtime = profile.bedtimeLocal ?? '23:00';

  useEffect(() => {
    let active = true;
    const loadPrefs = async () => {
      try {
        const raw = await AsyncStorage.getItem(STORAGE_KEY);
        if (!raw || !active) return;
        const parsed = JSON.parse(raw) as Partial<PersistedSnackPrefs>;
        if (typeof parsed.enabled === 'boolean') setEnabled(parsed.enabled);
        if (Array.isArray(parsed.selectedAnchors)) {
          setSelectedAnchors(parsed.selectedAnchors.filter((x): x is string => typeof x === 'string'));
        }
        if (typeof parsed.includeEveningMobility === 'boolean') {
          setIncludeEveningMobility(parsed.includeEveningMobility);
        }
        if (
          typeof parsed.quietIndex === 'number' &&
          parsed.quietIndex >= 0 &&
          parsed.quietIndex < QUIET_PRESETS.length
        ) {
          setQuietIndex(parsed.quietIndex);
        }
      } catch {
        // Ignore malformed local preference cache
      }
    };
    void loadPrefs();
    return () => {
      active = false;
    };
  }, []);

  const allSelectedAnchors = useMemo(
    () => buildAnchorList(selectedAnchors, includeEveningMobility),
    [includeEveningMobility, selectedAnchors],
  );

  const anchorStates = useMemo(
    () =>
      allSelectedAnchors.map((time) => {
        const suppressedQuiet = isWithinQuietHours(time, quietPreset.quiet);
        const suppressedBedtime =
          time !== EVENING_MOBILITY_ANCHOR &&
          isSuppressedByBedtime(time, bedtime, safety.lateVigorousBufferMin);
        let reason = 'Active';
        if (suppressedQuiet) {
          reason = 'Quiet hours';
        } else if (suppressedBedtime) {
          reason = 'Bedtime buffer';
        }
        return {
          time,
          suppressed: suppressedQuiet || suppressedBedtime,
          reason,
        };
      }),
    [allSelectedAnchors, bedtime, quietPreset.quiet, safety.lateVigorousBufferMin],
  );

  const persistAndSync = async (
    nextEnabled: boolean,
    nextCoreAnchors: readonly string[],
    nextEvening: boolean,
    nextQuietIdx: number,
  ) => {
    const prefs: PersistedSnackPrefs = {
      enabled: nextEnabled,
      selectedAnchors: [...nextCoreAnchors],
      includeEveningMobility: nextEvening,
      quietIndex: nextQuietIdx,
    };
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(prefs));
    } catch {
      // Ignore storage quota errors
    }

    const nextAnchors = buildAnchorList(nextCoreAnchors, nextEvening);
    const nextQuiet = (QUIET_PRESETS[nextQuietIdx] ?? QUIET_PRESETS[0]!).quiet;

    if (!nextEnabled || nextAnchors.length === 0) {
      await cancelSnackReminders();
      setStatusMessage('Local exercise-snack reminders are off.');
      return;
    }

    const scheduled = await scheduleSnackReminders({
      windowStartLocal: '07:00',
      windowEndLocal: nextEvening ? '21:00' : '19:00',
      count: nextAnchors.length,
      anchors: nextAnchors,
      exemptFromBedtimeBuffer: [EVENING_MOBILITY_ANCHOR],
      quiet: nextQuiet,
      bedtimeLocal: bedtime,
      bedtimeBufferMin: safety.lateVigorousBufferMin,
    });

    if (Platform.OS === 'web') {
      if (scheduled.length > 0) {
        setStatusMessage(
          `Web preview timers armed (${scheduled.join(', ')}). Full repeating daily reminders run natively on iOS & Android.`,
        );
      } else {
        setStatusMessage(
          'Saved your snack anchor plan. Web browsers block background notifications when permission is off; native iOS & Android schedule local daily reminders automatically.',
        );
      }
      return;
    }

    if (scheduled.length > 0) {
      setStatusMessage(`Scheduled ${scheduled.length} daily local reminders: ${scheduled.join(', ')}.`);
    } else {
      setStatusMessage('Enable notification permission in device settings to receive local reminders.');
    }
  };

  const handleToggleEnabled = (next: boolean) => {
    setEnabled(next);
    void persistAndSync(next, selectedAnchors, includeEveningMobility, quietIndex);
  };

  const toggleCoreAnchor = (time: string) => {
    const nextAnchors = selectedAnchors.includes(time)
      ? selectedAnchors.filter((t) => t !== time)
      : [...selectedAnchors, time];
    setSelectedAnchors(nextAnchors);
    void persistAndSync(enabled, nextAnchors, includeEveningMobility, quietIndex);
  };

  const handleToggleEveningMobility = (next: boolean) => {
    setIncludeEveningMobility(next);
    void persistAndSync(enabled, selectedAnchors, next, quietIndex);
  };

  const cycleQuietHours = () => {
    const nextIdx = (quietIndex + 1) % QUIET_PRESETS.length;
    setQuietIndex(nextIdx);
    void persistAndSync(enabled, selectedAnchors, includeEveningMobility, nextIdx);
  };

  return (
    <View style={styles.card} testID="customize-notifications-panel">
      <View style={styles.headerRow}>
        <View style={styles.headerText}>
          <Text style={styles.title}>Exercise-snack reminders</Text>
          <Text style={styles.subtitle}>
            Local on-device nudges respecting quiet hours &amp; bedtime ({bedtime})
          </Text>
        </View>
        <Switch
          accessibilityLabel="Toggle exercise-snack reminders"
          value={enabled}
          onValueChange={handleToggleEnabled}
          testID="notifications-toggle"
        />
      </View>

      <View style={styles.group}>
        <Text style={styles.groupLabel}>Daily snack anchors (default 4×/day)</Text>
        <View style={styles.chipRow}>
          {CORE_ANCHORS.map((time) => {
            const active = selectedAnchors.includes(time);
            return (
              <Pressable
                key={time}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                onPress={() => toggleCoreAnchor(time)}
                style={[styles.chip, active ? styles.chipSelected : null]}
                testID={`snack-anchor-${time}`}
              >
                <Text style={[styles.chipText, active ? styles.chipTextSelected : null]}>{time}</Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View style={styles.eveningRow}>
        <View style={styles.headerText}>
          <Text style={styles.eveningTitle}>Optional 20:00 gentle mobility snack</Text>
          <Text style={styles.eveningSub}>Z1 wind-down only — never schedules vigorous effort</Text>
        </View>
        <Switch
          accessibilityLabel="Toggle 20:00 gentle mobility snack"
          value={includeEveningMobility}
          onValueChange={handleToggleEveningMobility}
          testID="snack-evening-mobility-toggle"
        />
      </View>

      <View style={styles.quietRow}>
        <View style={styles.headerText}>
          <Text style={styles.groupLabel}>Quiet hours &amp; bedtime suppression</Text>
          <Text style={styles.eveningSub}>
            Quiet: {quietPreset.label} · Sleep buffer: {Math.round(safety.lateVigorousBufferMin / 60)}h before {bedtime}
          </Text>
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={cycleQuietHours}
          style={styles.quietBtn}
          testID="notifications-quiet-btn"
        >
          <Text style={styles.quietBtnText}>Change</Text>
        </Pressable>
      </View>

      <View style={styles.summaryRow}>
        {anchorStates.map((item) => (
          <View
            key={item.time}
            style={[styles.statusPill, item.suppressed ? styles.statusPillMuted : null]}
          >
            <Text style={[styles.statusPillText, item.suppressed ? styles.statusPillTextMuted : null]}>
              {item.time} · {item.reason}
            </Text>
          </View>
        ))}
      </View>

      {Platform.OS === 'web' ? (
        <Text style={styles.webNote} testID="notifications-web-note">
          Web fallback: reminders run as best-effort browser notifications while this tab stays open. Native iOS &amp; Android schedule persistent local notifications.
        </Text>
      ) : null}

      {statusMessage ? (
        <Text style={styles.statusMessage} testID="notifications-status-message">
          {statusMessage}
        </Text>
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
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  headerText: { flex: 1, gap: 2 },
  title: { fontSize: 17, fontWeight: '800', color: COLORS.text },
  subtitle: { fontSize: 13, color: COLORS.textSecondary },
  group: { gap: 8 },
  groupLabel: { fontSize: 13, fontWeight: '700', color: COLORS.text },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    minHeight: 38,
    paddingHorizontal: 14,
    borderRadius: 999,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipSelected: {
    borderColor: COLORS.primaryBorder,
    backgroundColor: COLORS.primarySoft,
  },
  chipText: { fontSize: 13, fontWeight: '700', color: COLORS.text },
  chipTextSelected: { color: COLORS.primary },
  eveningRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    paddingTop: 4,
  },
  eveningTitle: { fontSize: 14, fontWeight: '700', color: COLORS.text },
  eveningSub: { fontSize: 12, color: COLORS.textSecondary },
  quietRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
    padding: 10,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceMuted,
  },
  quietBtn: {
    minHeight: 34,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quietBtnText: { fontSize: 12, fontWeight: '700', color: COLORS.text },
  summaryRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  statusPill: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
    backgroundColor: COLORS.successBg,
    borderWidth: 1,
    borderColor: COLORS.successBorder,
  },
  statusPillMuted: {
    backgroundColor: COLORS.surfaceMuted,
    borderColor: COLORS.border,
  },
  statusPillText: { fontSize: 11, fontWeight: '700', color: COLORS.successText },
  statusPillTextMuted: { color: COLORS.textMuted },
  webNote: { fontSize: 12, lineHeight: 17, color: COLORS.textMuted },
  statusMessage: { fontSize: 12, fontWeight: '600', color: COLORS.primary },
});
