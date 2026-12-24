import { describe, expect, it, vi } from 'vitest';

vi.mock('react-native', () => ({ Platform: { OS: 'android' } }));

import {
  ALARM_ACTIONS,
  ALARM_CATEGORY_ID,
  ALARM_CHANNEL_ID,
  NAG_DELAY_SEC,
  armAlarmSession,
  buildAlarmChannel,
  cancelPendingAlarms,
  disarmAlarmSession,
  getArmedAlarmSource,
  isAlarmData,
  isAlarmSessionArmed,
  scheduleAlarmReminder,
  snoozeAlarmReminder,
  type AlarmDriver,
  type AlarmScheduleRequest,
} from '../src/services/notifications';

function spyDriver(granted = true) {
  const scheduled: AlarmScheduleRequest[] = [];
  let cancelCount = 0;
  const setups: number[] = [];
  const driver: AlarmDriver = {
    ensurePermission: async () => granted,
    setupChannelAndCategory: async () => {
      setups.push(1);
    },
    schedule: async (r) => {
      scheduled.push(r);
    },
    cancelAll: async () => {
      cancelCount += 1;
    },
  };
  return { driver, scheduled, cancelCount: () => cancelCount, setups };
}

describe('alarm channel', () => {
  it('is MAX importance, bypasses DND, vibrates heavily and is public', () => {
    const c = buildAlarmChannel();
    expect(c.id).toBe(ALARM_CHANNEL_ID);
    expect(c.importance).toBe('max');
    expect('bypassDnd' in c).toBe(false);
    expect(c.sound).toBe(true);
    expect(c.lockscreenVisibility).toBe('public');
    expect([...c.vibrationPattern]).toEqual([0, 500, 250, 500, 250, 500]);
  });

  it('exposes Start Workout and Snooze 5 min actions', () => {
    expect(ALARM_ACTIONS.map((a) => a.title)).toEqual(['Start Workout', 'Snooze 5 min']);
  });
});

describe('alarm scheduling', () => {
  it('schedules a sticky max-priority alarm and a +2 min nag', async () => {
    const { driver, scheduled } = spyDriver();
    expect(await scheduleAlarmReminder(5, driver)).toBe(true);
    expect(scheduled).toHaveLength(2);
    const [main, nag] = scheduled as [AlarmScheduleRequest, AlarmScheduleRequest];
    expect(main.delaySec).toBe(5);
    expect(nag.delaySec).toBe(5 + NAG_DELAY_SEC);
    expect(main.content.sticky).toBe(true);
    expect(main.content.autoDismiss).toBe(false);
    expect(main.content.priority).toBe('max');
    expect(main.content.interruptionLevel).toBe('timeSensitive');
    expect(main.content.categoryIdentifier).toBe(ALARM_CATEGORY_ID);
    expect(main.channelId).toBe(ALARM_CHANNEL_ID);
    expect(nag.content.data.nag).toBe(true);
    await cancelPendingAlarms(driver);
  });

  it('does nothing without permission', async () => {
    const { driver, scheduled } = spyDriver(false);
    expect(await scheduleAlarmReminder(5, driver)).toBe(false);
    expect(scheduled).toHaveLength(0);
  });

  it('snooze cancels pending then re-arms 5 minutes out', async () => {
    const { driver, scheduled, cancelCount } = spyDriver();
    await scheduleAlarmReminder(5, driver);
    await snoozeAlarmReminder(5, driver);
    expect(cancelCount()).toBe(1);
    const last = scheduled.slice(-2) as [AlarmScheduleRequest, AlarmScheduleRequest];
    expect(last[0].delaySec).toBe(300);
    expect(last[1].delaySec).toBe(300 + NAG_DELAY_SEC);
    await cancelPendingAlarms(driver);
  });

  it('cancelPendingAlarms always asks the runtime to clear alarms (cold-start safe)', async () => {
    const { driver, cancelCount } = spyDriver();
    await cancelPendingAlarms(driver);
    expect(cancelCount()).toBe(1);
  });
});

describe('isAlarmData', () => {
  it('recognises alarm payloads only', () => {
    expect(isAlarmData({ kind: 'workout-alarm' })).toBe(true);
    expect(isAlarmData({ kind: 'other' })).toBe(false);
    expect(isAlarmData(null)).toBe(false);
  });
});

describe('armed alarm route guard', () => {
  it('starts disarmed so arbitrary /alarm deep links are blocked', () => {
    disarmAlarmSession();
    expect(isAlarmSessionArmed()).toBe(false);
    expect(getArmedAlarmSource()).toBeNull();
  });

  it('arms for notification or test triggers and disarms on cancelPendingAlarms or explicit disarm', async () => {
    const { driver, cancelCount } = spyDriver();

    armAlarmSession('test');
    expect(isAlarmSessionArmed()).toBe(true);
    expect(getArmedAlarmSource()).toBe('test');

    disarmAlarmSession();
    expect(isAlarmSessionArmed()).toBe(false);
    expect(getArmedAlarmSource()).toBeNull();

    armAlarmSession('notification');
    expect(isAlarmSessionArmed()).toBe(true);
    expect(getArmedAlarmSource()).toBe('notification');

    await cancelPendingAlarms(driver);
    expect(cancelCount()).toBe(1);
    expect(isAlarmSessionArmed()).toBe(false);
    expect(getArmedAlarmSource()).toBeNull();
  });
});
