import { describe, expect, it, vi } from 'vitest';

vi.mock('react-native', () => ({ Platform: { OS: 'android' } }));

import {
  ALARM_ACTIONS,
  ALARM_CATEGORY_ID,
  ALARM_CHANNEL_ID,
  NAG_DELAY_SEC,
  buildAlarmChannel,
  cancelPendingAlarms,
  isAlarmData,
  scheduleAlarmReminder,
  snoozeAlarmReminder,
  type AlarmDriver,
  type AlarmScheduleRequest,
} from '../src/services/notifications';

function spyDriver(granted = true) {
  const scheduled: AlarmScheduleRequest[] = [];
  const cancelled: string[][] = [];
  const setups: number[] = [];
  const driver: AlarmDriver = {
    ensurePermission: async () => granted,
    setupChannelAndCategory: async () => {
      setups.push(1);
    },
    schedule: async (r) => {
      scheduled.push(r);
    },
    cancel: async (ids) => {
      cancelled.push([...ids]);
    },
  };
  return { driver, scheduled, cancelled, setups };
}

describe('alarm channel', () => {
  it('is MAX importance, bypasses DND, vibrates heavily and is public', () => {
    const c = buildAlarmChannel();
    expect(c.id).toBe(ALARM_CHANNEL_ID);
    expect(c.importance).toBe('max');
    expect(c.bypassDnd).toBe(true);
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
    const { driver, scheduled, cancelled } = spyDriver();
    await scheduleAlarmReminder(5, driver);
    await snoozeAlarmReminder(5, driver);
    expect(cancelled).toHaveLength(1);
    expect(cancelled[0]).toHaveLength(2);
    const last = scheduled.slice(-2) as [AlarmScheduleRequest, AlarmScheduleRequest];
    expect(last[0].delaySec).toBe(300);
    expect(last[1].delaySec).toBe(300 + NAG_DELAY_SEC);
    await cancelPendingAlarms(driver);
  });

  it('cancelPendingAlarms clears everything once and is idempotent', async () => {
    const { driver, cancelled } = spyDriver();
    await scheduleAlarmReminder(10, driver);
    await cancelPendingAlarms(driver);
    await cancelPendingAlarms(driver);
    expect(cancelled).toHaveLength(1);
    expect(cancelled[0]).toHaveLength(2);
  });
});

describe('isAlarmData', () => {
  it('recognises alarm payloads only', () => {
    expect(isAlarmData({ kind: 'workout-alarm' })).toBe(true);
    expect(isAlarmData({ kind: 'other' })).toBe(false);
    expect(isAlarmData(null)).toBe(false);
  });
});
