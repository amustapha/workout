import { Platform } from 'react-native';
import { computeSnackReminderSlots, toMinutes, type SnackSlotOptions } from './reminder-schedule';

export * from './reminder-schedule';

export interface ReminderContent {
  title: string;
  body: string;
}

const DEFAULT_CONTENT: ReminderContent = {
  title: 'Movement snack',
  body: 'A 5-minute break is ready when you are.',
};

let webTimers: ReturnType<typeof setTimeout>[] = [];
let scheduleGeneration = 0;

function webNotificationApi(): typeof Notification | null {
  if (typeof globalThis === 'undefined' || !('Notification' in globalThis)) return null;
  return (globalThis as unknown as { Notification: typeof Notification }).Notification;
}

export async function requestReminderPermission(): Promise<boolean> {
  if (Platform.OS === 'web') {
    const api = webNotificationApi();
    if (!api) return false;
    if (api.permission === 'granted') return true;
    if (api.permission === 'denied') return false;
    return (await api.requestPermission()) === 'granted';
  }
  try {
    const Notifications = await import('expo-notifications');
    const current = await Notifications.getPermissionsAsync();
    if (current.granted) return true;
    return (await Notifications.requestPermissionsAsync()).granted;
  } catch {
    return false;
  }
}

export async function cancelSnackReminders(): Promise<void> {
  scheduleGeneration += 1;
  webTimers.forEach(clearTimeout);
  webTimers = [];
  if (Platform.OS === 'web') return;
  try {
    const Notifications = await import('expo-notifications');
    await Notifications.cancelAllScheduledNotificationsAsync();
  } catch {
    // Notifications unavailable; nothing to cancel.
  }
}

function msUntilNext(hhmm: string, now: Date): number {
  const target = new Date(now);
  const minutes = toMinutes(hhmm);
  target.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0);
  if (target.getTime() <= now.getTime()) target.setDate(target.getDate() + 1);
  return target.getTime() - now.getTime();
}

/**
 * Schedules daily snack reminders (quiet hours / bedtime already filtered out).
 * Native: repeating local notifications. Web: best-effort in-session timers using the Web Notification API.
 * Returns the local 'HH:MM' slots actually scheduled.
 */
export async function scheduleSnackReminders(
  options: SnackSlotOptions,
  content: ReminderContent = DEFAULT_CONTENT,
): Promise<string[]> {
  await cancelSnackReminders();
  const generation = scheduleGeneration;
  const slots = computeSnackReminderSlots(options);
  if (slots.length === 0 || !(await requestReminderPermission())) return [];
  if (generation !== scheduleGeneration) return [];

  if (Platform.OS === 'web') {
    const api = webNotificationApi();
    if (!api) return [];
    const now = new Date();
    webTimers = slots.map((slot) =>
      setTimeout(() => {
        try {
          new api(content.title, { body: content.body });
        } catch {
          // Some browsers (e.g. mobile Chrome) forbid the constructor; skip silently.
        }
      }, Math.min(msUntilNext(slot, now), 2_147_000_000)),
    );
    return slots;
  }

  try {
    const Notifications = await import('expo-notifications');
    await Promise.all(
      slots.map((slot) => {
        const minutes = toMinutes(slot);
        return Notifications.scheduleNotificationAsync({
          content,
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.DAILY,
            hour: Math.floor(minutes / 60),
            minute: minutes % 60,
          },
        });
      }),
    );
    return slots;
  } catch {
    return [];
  }
}
