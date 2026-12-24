import { Linking, Platform } from 'react-native';
import { computeSnackReminderSlots, toMinutes, type SnackSlotOptions } from '../platform/reminder-schedule';

export * from '../platform/reminder-schedule';

export const ALARM_CHANNEL_ID = 'workout-alarm';
export const ALARM_CATEGORY_ID = 'workout-alarm-actions';
export const ALARM_ACTION_START = 'start-workout';
export const ALARM_ACTION_SNOOZE = 'snooze-5';
export const ALARM_KIND = 'workout-alarm';
export const ALARM_VIBRATION_PATTERN: readonly number[] = [0, 500, 250, 500, 250, 500];
export const NAG_DELAY_SEC = 2 * 60;
export const DEFAULT_SNOOZE_MIN = 5;
export const ALARM_STORAGE_KEY = 'workout:v1:alarm_reminders';

function webNotificationApi(): typeof Notification | null {
  if (typeof globalThis === 'undefined' || !('Notification' in globalThis)) return null;
  return (globalThis as unknown as { Notification: typeof Notification }).Notification;
}

/** Single permission path for web (Notification API) and native (expo-notifications). */
export async function requestNotificationPermission(): Promise<boolean> {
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

export type AlarmTriggerSource = 'notification' | 'test';

let armedAlarmSource: AlarmTriggerSource | null = null;

/** Marks an alarm screen session as legitimately triggered (active notification or Test Alarm). */
export function armAlarmSession(source: AlarmTriggerSource): void {
  armedAlarmSource = source;
}

/** Clears the armed alarm session flag so arbitrary /alarm deep links cannot ring. */
export function disarmAlarmSession(): void {
  armedAlarmSource = null;
}

/** Returns true only when an alarm session was explicitly armed. */
export function isAlarmSessionArmed(): boolean {
  return armedAlarmSource !== null;
}

export function getArmedAlarmSource(): AlarmTriggerSource | null {
  return armedAlarmSource;
}

export interface AlarmContent {
  title: string;
  body: string;
}

const ALARM_CONTENT: AlarmContent = {
  title: 'Time to move',
  body: 'Your workout is ready. Start now or snooze 5 min.',
};

export interface AlarmScheduleRequest {
  identifier: string;
  content: AlarmContent & {
    sticky: boolean;
    autoDismiss: boolean;
    priority: 'max';
    interruptionLevel: 'timeSensitive';
    categoryIdentifier: string;
    data: { kind: typeof ALARM_KIND; nag: boolean };
  };
  delaySec: number;
  channelId: string;
}

export interface AlarmChannelSpec {
  id: string;
  name: string;
  importance: 'max';
  vibrationPattern: readonly number[];
  sound: boolean;
  lockscreenVisibility: 'public';
}

export interface AlarmActionSpec {
  identifier: string;
  title: string;
}

/** Thin seam over the notification runtime so scheduling logic is unit-testable. */
export interface AlarmDriver {
  ensurePermission: () => Promise<boolean>;
  setupChannelAndCategory: (channel: AlarmChannelSpec, actions: readonly AlarmActionSpec[]) => Promise<void>;
  schedule: (request: AlarmScheduleRequest) => Promise<void>;
  /** Cancels every scheduled alarm/nag and dismisses delivered ones (survives app restarts). */
  cancelAll: () => Promise<void>;
}

export function buildAlarmChannel(): AlarmChannelSpec {
  return {
    id: ALARM_CHANNEL_ID,
    name: 'Workout alarm',
    importance: 'max',
    vibrationPattern: ALARM_VIBRATION_PATTERN,
    sound: true,
    lockscreenVisibility: 'public',
  };
}

/** Opens the OS settings page for this app (notification/alarm permissions). No-op on web. */
export async function openNotificationSettings(): Promise<boolean> {
  if (Platform.OS === 'web') return false;
  try {
    await Linking.openSettings();
    return true;
  } catch {
    return false;
  }
}

export const ALARM_ACTIONS: readonly AlarmActionSpec[] = [
  { identifier: ALARM_ACTION_START, title: 'Start Workout' },
  { identifier: ALARM_ACTION_SNOOZE, title: 'Snooze 5 min' },
];

let sequence = 0;

function nextId(prefix: string): string {
  sequence += 1;
  return `${prefix}-${Date.now()}-${sequence}`;
}

export function buildAlarmRequest(identifier: string, delaySec: number, nag: boolean): AlarmScheduleRequest {
  return {
    identifier,
    delaySec: Math.max(1, Math.round(delaySec)),
    channelId: ALARM_CHANNEL_ID,
    content: {
      ...ALARM_CONTENT,
      sticky: true,
      autoDismiss: false,
      priority: 'max',
      interruptionLevel: 'timeSensitive',
      categoryIdentifier: ALARM_CATEGORY_ID,
      data: { kind: ALARM_KIND, nag },
    },
  };
}

function createNativeDriver(): AlarmDriver {
  return {
    ensurePermission: requestNotificationPermission,
    setupChannelAndCategory: async (channel, actions) => {
      const Notifications = await import('expo-notifications');
      if (Platform.OS === 'android') {
        await Notifications.setNotificationChannelAsync(channel.id, {
          name: channel.name,
          importance: Notifications.AndroidImportance.MAX,
          vibrationPattern: [...channel.vibrationPattern],
          sound: 'default',
          lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
        });
      }
      await Notifications.setNotificationCategoryAsync(
        ALARM_CATEGORY_ID,
        actions.map((a) => ({
          identifier: a.identifier,
          buttonTitle: a.title,
          options: { opensAppToForeground: true },
        })),
      );
    },
    schedule: async (request) => {
      const Notifications = await import('expo-notifications');
      await Notifications.scheduleNotificationAsync({
        identifier: request.identifier,
        content: {
          title: request.content.title,
          body: request.content.body,
          sound: 'default',
          sticky: request.content.sticky,
          autoDismiss: request.content.autoDismiss,
          priority: Notifications.AndroidNotificationPriority.MAX,
          interruptionLevel: request.content.interruptionLevel,
          categoryIdentifier: request.content.categoryIdentifier,
          data: request.content.data,
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
          seconds: request.delaySec,
          channelId: request.channelId,
        },
      });
    },
    cancelAll: async () => {
      const Notifications = await import('expo-notifications');
      const [scheduled, presented] = await Promise.all([
        Notifications.getAllScheduledNotificationsAsync(),
        Notifications.getPresentedNotificationsAsync(),
      ]);
      const scheduledIds = scheduled.filter((n) => isAlarmData(n.content.data)).map((n) => n.identifier);
      const presentedIds = presented.filter((n) => isAlarmData(n.request.content.data)).map((n) => n.request.identifier);
      await Promise.allSettled([
        ...scheduledIds.map((id) => Notifications.cancelScheduledNotificationAsync(id)),
        ...presentedIds.map((id) => Notifications.dismissNotificationAsync(id)),
      ]);
    },
  };
}

/** Web has no background alarm; callers show the in-app preview instead. */
function createWebDriver(): AlarmDriver {
  return {
    ensurePermission: async () => false,
    setupChannelAndCategory: async () => undefined,
    schedule: async () => undefined,
    cancelAll: async () => undefined,
  };
}

export function createAlarmDriver(): AlarmDriver {
  return Platform.OS === 'web' ? createWebDriver() : createNativeDriver();
}

async function scheduleWithNag(
  delaySec: number,
  driver: AlarmDriver,
): Promise<boolean> {
  try {
    if (!(await driver.ensurePermission())) return false;
    await driver.setupChannelAndCategory(buildAlarmChannel(), ALARM_ACTIONS);
    const mainId = nextId('alarm');
    const nagId = nextId('alarm-nag');
    await driver.schedule(buildAlarmRequest(mainId, delaySec, false));
    await driver.schedule(buildAlarmRequest(nagId, delaySec + NAG_DELAY_SEC, true));
    return true;
  } catch {
    return false;
  }
}

/** Schedules an urgent alarm in `delaySec` seconds plus a +2 min nag. Returns true when armed. */
export function scheduleAlarmReminder(
  delaySec: number,
  driver: AlarmDriver = createAlarmDriver(),
): Promise<boolean> {
  return scheduleWithNag(delaySec, driver);
}

/** Clears pending alarms and nags, then re-arms them `minutes` from now. */
export async function snoozeAlarmReminder(
  minutes: number = DEFAULT_SNOOZE_MIN,
  driver: AlarmDriver = createAlarmDriver(),
): Promise<boolean> {
  await cancelPendingAlarms(driver);
  return scheduleWithNag(minutes * 60, driver);
}

/** Cancels scheduled alarms/nags and dismisses any delivered ones. Called when a session starts. */
export async function cancelPendingAlarms(driver: AlarmDriver = createAlarmDriver()): Promise<void> {
  disarmAlarmSession();
  try {
    await driver.cancelAll();
  } catch {
    // Runtime unavailable; nothing to cancel.
  }
}

export function isAlarmData(data: unknown): boolean {
  if (typeof data !== 'object' || data === null) return false;
  return (data as { kind?: unknown }).kind === ALARM_KIND;
}

// ---- Snack reminders ----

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
  if (slots.length === 0 || !(await requestNotificationPermission())) return [];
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
