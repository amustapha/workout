// Pure-TS reminder slot planning (no native imports) so quiet-hours logic is unit-testable.

export interface QuietHours {
  /** 'HH:MM' local start (may be later than end for overnight windows, e.g. 22:00 → 07:00). */
  startLocal: string;
  endLocal: string;
}

export interface SnackSlotOptions {
  /** Earliest / latest local minute-of-day reminders may fire (used when `anchors` is omitted). */
  windowStartLocal: string;
  windowEndLocal: string;
  count: number;
  /** Optional explicit 'HH:MM' anchor times; when provided, replaces even-spread computation. */
  anchors?: readonly string[];
  /** Optional explicit anchors (e.g. Z1 evening mobility) exempt from vigorous bedtime suppression. */
  exemptFromBedtimeBuffer?: readonly string[];
  quiet?: QuietHours;
  /** When set, reminders are suppressed from (bedtime - bufferMin) until quiet end / 06:00. */
  bedtimeLocal?: string;
  bedtimeBufferMin?: number;
}

export function toMinutes(hhmm: string): number {
  const [h = '0', m = '0'] = hhmm.split(':');
  return Number(h) * 60 + Number(m);
}

export function formatMinutes(total: number): string {
  const t = ((Math.round(total) % 1440) + 1440) % 1440;
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
}

function inRange(minute: number, start: number, end: number): boolean {
  if (start === end) return false;
  if (start < end) return minute >= start && minute < end;
  return minute >= start || minute < end;
}

export function isWithinQuietHours(hhmm: string, quiet: QuietHours): boolean {
  return inRange(toMinutes(hhmm), toMinutes(quiet.startLocal), toMinutes(quiet.endLocal));
}

export function isSuppressedByBedtime(hhmm: string, bedtimeLocal: string, bufferMin = 120): boolean {
  const bed = toMinutes(bedtimeLocal);
  const start = (bed - bufferMin + 1440) % 1440;
  const wake = 6 * 60;
  return inRange(toMinutes(hhmm), start, wake);
}

/** Computes reminder slots from explicit `anchors` (if provided) or evenly across the window, dropping any in quiet/bedtime periods. */
export function computeSnackReminderSlots(options: SnackSlotOptions): string[] {
  const exempt = new Set(options.exemptFromBedtimeBuffer ?? []);

  if (options.anchors !== undefined) {
    const uniqueSorted = Array.from(new Set(options.anchors)).sort(
      (a, b) => toMinutes(a) - toMinutes(b),
    );
    const slots: string[] = [];
    for (const slot of uniqueSorted) {
      if (options.quiet && isWithinQuietHours(slot, options.quiet)) continue;
      if (
        options.bedtimeLocal &&
        !exempt.has(slot) &&
        isSuppressedByBedtime(slot, options.bedtimeLocal, options.bedtimeBufferMin)
      ) {
        continue;
      }
      slots.push(slot);
    }
    return slots;
  }

  const start = toMinutes(options.windowStartLocal);
  const end = toMinutes(options.windowEndLocal);
  if (options.count <= 0 || end <= start) return [];
  const step = (end - start) / (options.count + 1);
  const slots: string[] = [];
  for (let i = 1; i <= options.count; i += 1) {
    const slot = formatMinutes(start + step * i);
    if (options.quiet && isWithinQuietHours(slot, options.quiet)) continue;
    if (
      options.bedtimeLocal &&
      !exempt.has(slot) &&
      isSuppressedByBedtime(slot, options.bedtimeLocal, options.bedtimeBufferMin)
    ) {
      continue;
    }
    slots.push(slot);
  }
  return slots;
}
