import AsyncStorage from '@react-native-async-storage/async-storage';
import { useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';
import type { SafetyDecision, UserProfile } from '../../domain/types';
import {
  cancelSnackReminders,
  isSuppressedByBedtime,
  isWithinQuietHours,
  scheduleSnackReminders,
  type QuietHours,
} from '../../platform/notifications';
import {
  ALARM_STORAGE_KEY,
  armAlarmSession,
  cancelPendingAlarms,
  openNotificationSettings,
  scheduleAlarmReminder,
} from '../../services/notifications';
import { useTheme, useThemedStyles, type Theme } from '../../theme';
import { AppText, Banner, Button, Card, Chip, Icon, Pill, Toggle, ToggleRow } from '../ui';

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
  const t = useTheme();
  const router = useRouter();
  const styles = useThemedStyles(createStyles);
  const [alarmStyle, setAlarmStyle] = useState(false);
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
    void AsyncStorage.getItem(ALARM_STORAGE_KEY)
      .then((raw) => {
        if (active && raw === 'true') setAlarmStyle(true);
      })
      .catch(() => undefined);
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

  const handleToggleAlarmStyle = (next: boolean) => {
    setAlarmStyle(next);
    void AsyncStorage.setItem(ALARM_STORAGE_KEY, next ? 'true' : 'false').catch(() => undefined);
    if (!next) void cancelPendingAlarms();
  };

  const handleTestAlarm = async () => {
    if (Platform.OS === 'web') {
      armAlarmSession('test');
      router.push('/alarm');
      return;
    }
    const armed = await scheduleAlarmReminder(5);
    if (armed) {
      setStatusMessage('Test alarm fires in 5 seconds. Lock your screen to see the full-screen takeover.');
      return;
    }
    setStatusMessage('Enable notification permission in device settings to test the alarm.');
  };

  return (
    <Card testID="customize-notifications-panel">
      <View style={styles.headerRow}>
        <View style={[styles.bell, { backgroundColor: t.colors.accentSoft }]}>
          <Icon name="bell" size={22} color={t.colors.onAccentSoft} />
        </View>
        <View style={styles.headerText}>
          <AppText variant="subheading">Exercise-snack reminders</AppText>
          <AppText variant="small" color="textMuted">
            Gentle nudges on this device · quiet hours &amp; bedtime ({bedtime}) respected
          </AppText>
        </View>
        <Toggle
          accessibilityLabel="Toggle exercise-snack reminders"
          value={enabled}
          onValueChange={handleToggleEnabled}
          testID="notifications-toggle"
        />
      </View>

      <View style={styles.group}>
        <AppText variant="caption" color="textMuted">
          Daily snack times (default 4×/day)
        </AppText>
        <View style={styles.chipRow}>
          {CORE_ANCHORS.map((time) => (
            <Chip
              key={time}
              label={time}
              icon="clock"
              showCheck
              role="checkbox"
              selected={selectedAnchors.includes(time)}
              onPress={() => toggleCoreAnchor(time)}
              testID={`snack-anchor-${time}`}
            />
          ))}
        </View>
      </View>

      <ToggleRow
        title="Optional 20:00 gentle mobility snack"
        subtitle="Easy wind-down only — never schedules hard effort"
        accessibilityLabel="Toggle 20:00 gentle mobility snack"
        value={includeEveningMobility}
        onValueChange={handleToggleEveningMobility}
        testID="snack-evening-mobility-toggle"
      />

      <ToggleRow
        title="Alarm-style urgent reminders"
        subtitle="Full-screen, loud and sticky until you start or snooze"
        accessibilityLabel="Toggle alarm-style urgent reminders"
        value={alarmStyle}
        onValueChange={handleToggleAlarmStyle}
        testID="alarm-style-toggle"
      />
      <Button
        label="Test Alarm"
        icon="bell"
        variant="secondary"
        size="sm"
        onPress={() => void handleTestAlarm()}
        testID="alarm-test-btn"
      />

      <View style={styles.quietRow}>
        <View style={styles.headerText}>
          <AppText variant="label">Quiet hours &amp; bedtime</AppText>
          <AppText variant="small" color="textMuted">
            Quiet: {quietPreset.label} · Sleep buffer: {Math.round(safety.lateVigorousBufferMin / 60)}h before {bedtime}
          </AppText>
        </View>
        <Button label="Change" icon="moon" variant="secondary" size="sm" onPress={cycleQuietHours} testID="notifications-quiet-btn" />
      </View>

      <View style={styles.chipRow}>
        {anchorStates.map((item) => (
          <Pill
            key={item.time}
            label={`${item.time} · ${item.reason}`}
            tone={item.suppressed ? 'muted' : 'success'}
            icon={item.suppressed ? 'moon' : 'check'}
          />
        ))}
      </View>

      {alarmStyle && Platform.OS === 'android' ? (
        <View style={styles.group}>
          <AppText variant="caption" color="textMuted" testID="alarm-android-note">
            On Android 14+, full-screen alarms and exact timing need notification and alarm permissions. If the alarm only shows a banner, allow them in system settings.
          </AppText>
          <Button
            label="Open notification settings"
            icon="bell"
            variant="secondary"
            size="sm"
            onPress={() => void openNotificationSettings()}
            testID="alarm-open-settings-btn"
          />
        </View>
      ) : null}

      {Platform.OS === 'web' ? (
        <AppText variant="caption" color="textMuted" testID="notifications-web-note">
          Web fallback: reminders run as best-effort browser notifications while this tab stays open. Native iOS &amp; Android schedule persistent local notifications.
        </AppText>
      ) : null}

      {statusMessage ? (
        <Banner tone="info" lines={[statusMessage]} live testID="notifications-status-message" />
      ) : null}
    </Card>
  );
}

const createStyles = (_t: Theme) =>
  StyleSheet.create({
    headerRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
    bell: { width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
    headerText: { flex: 1, gap: 2 },
    group: { gap: 8 },
    chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
    quietRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  });
