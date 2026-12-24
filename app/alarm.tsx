import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Animated, BackHandler, Easing, Platform, StatusBar, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useRouter } from 'expo-router';
import { AppText, Button, Icon } from '../src/components/ui';
import { triggerHaptic } from '../src/platform/haptics';
import { createPlatformAudioDriver } from '../src/services/audio';
import {
  DEFAULT_SNOOZE_MIN,
  cancelPendingAlarms,
  disarmAlarmSession,
  isAlarmSessionArmed,
  snoozeAlarmReminder,
} from '../src/services/notifications';
import { CONTENT_MAX_WIDTH, USE_NATIVE_DRIVER, useReducedMotion } from '../src/theme';
import { useWorkoutStore } from '../src/state/workout-store';
import type { ScheduledOccurrence } from '../src/domain/types';

const INDIGO = '#12112A';
const INDIGO_SOFT = '#25235A';
const GOLD = '#FFC857';
const ALERT_INTERVAL_MS = 2500;
const SPEAK_EVERY = 4;

function sortKey(o: ScheduledOccurrence): string {
  return `${o.localDate}T${o.localTime ?? '00:00'}`;
}

function pickNextOccurrence(occurrences: readonly ScheduledOccurrence[]): ScheduledOccurrence | undefined {
  const planned = occurrences.filter((o) => o.state === 'planned');
  const today = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  const todayKey = `${today.getFullYear()}-${pad(today.getMonth() + 1)}-${pad(today.getDate())}`;
  const sorted = [...planned].sort((a, b) => sortKey(a).localeCompare(sortKey(b)));
  return sorted.find((o) => o.localDate >= todayKey) ?? sorted[0];
}

export default function AlarmScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { weekPlan } = useWorkoutStore();
  const reduceMotion = useReducedMotion();
  const [isArmed] = useState(() => isAlarmSessionArmed());
  const pulse = useRef(new Animated.Value(0)).current;
  const ringing = useRef(isArmed);
  const audio = useMemo(() => createPlatformAudioDriver(), []);

  const stopAlarm = useCallback(() => {
    ringing.current = false;
    audio.stopSpeech();
  }, [audio]);

  useEffect(() => {
    if (!isArmed) {
      router.replace('/');
    }
  }, [isArmed, router]);

  useEffect(() => {
    if (!isArmed || reduceMotion) return undefined;
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: USE_NATIVE_DRIVER }),
        Animated.timing(pulse, { toValue: 0, duration: 700, easing: Easing.inOut(Easing.quad), useNativeDriver: USE_NATIVE_DRIVER }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [isArmed, pulse, reduceMotion]);

  useEffect(() => {
    if (!isArmed) return undefined;
    ringing.current = true;
    let tick = 0;
    const fire = () => {
      if (!ringing.current) return;
      audio.chime('complete');
      void triggerHaptic('heavy');
      if (tick % SPEAK_EVERY === 0) audio.speak('Time to work out');
      tick += 1;
    };
    fire();
    const id = setInterval(fire, ALERT_INTERVAL_MS);
    return () => {
      clearInterval(id);
      stopAlarm();
      disarmAlarmSession();
    };
  }, [audio, isArmed, stopAlarm]);

  useEffect(() => {
    if (!isArmed || Platform.OS !== 'android') return undefined;
    const sub = BackHandler.addEventListener('hardwareBackPress', () => ringing.current);
    return () => sub.remove();
  }, [isArmed]);

  const handleStart = () => {
    stopAlarm();
    disarmAlarmSession();
    void cancelPendingAlarms();
    const next = pickNextOccurrence(weekPlan?.occurrences ?? []);
    if (!next) {
      router.replace('/');
      return;
    }
    router.replace({ pathname: '/player', params: { occurrenceId: next.id } });
  };

  const handleSnooze = () => {
    stopAlarm();
    disarmAlarmSession();
    void snoozeAlarmReminder(DEFAULT_SNOOZE_MIN);
    router.replace('/');
  };

  if (!isArmed) {
    return null;
  }

  const scale = pulse.interpolate({ inputRange: [0, 1], outputRange: [1, 1.18] });
  const glow = pulse.interpolate({ inputRange: [0, 1], outputRange: [0.35, 0.9] });

  return (
    <View
      style={[styles.root, { paddingTop: insets.top + 24, paddingBottom: Math.max(insets.bottom, 0) + 24 }]}
      testID="alarm-screen"
    >
      <StatusBar barStyle="light-content" />
      <View style={styles.center}>
        <View style={styles.badgeWrap}>
          <Animated.View style={[styles.halo, { opacity: glow, transform: [{ scale }] }]} />
          <View style={styles.badge}>
            <Icon name="bell" size={56} color={INDIGO} />
          </View>
        </View>
        <AppText variant="title" style={styles.title} accessibilityRole="header">
          Time to move
        </AppText>
        <AppText variant="body" style={styles.sub}>
          Your workout is ready.
        </AppText>
      </View>
      <View style={styles.actions}>
        <Button
          label="Start Workout Now"
          icon="play"
          size="lg"
          fullWidth
          onPress={handleStart}
          testID="alarm-start-btn"
        />
        <Button
          label="Snooze 5 min"
          icon="clock"
          size="lg"
          variant="outline"
          fullWidth
          onPress={handleSnooze}
          testID="alarm-snooze-btn"
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: INDIGO, paddingHorizontal: 24, justifyContent: 'space-between' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  halo: { position: 'absolute', width: 220, height: 220, borderRadius: 110, backgroundColor: INDIGO_SOFT, borderWidth: 3, borderColor: GOLD },
  badgeWrap: { width: 220, height: 220, alignItems: 'center', justifyContent: 'center', marginBottom: 16 },
  badge: { width: 112, height: 112, borderRadius: 56, backgroundColor: GOLD, alignItems: 'center', justifyContent: 'center' },
  title: { color: GOLD, textAlign: 'center' },
  sub: { color: '#F5F3FF', textAlign: 'center' },
  actions: { gap: 12, width: '100%', maxWidth: CONTENT_MAX_WIDTH, alignSelf: 'center' },
});
