/**
 * On-device local reminder scheduling (Android AlarmManager bridge).
 *
 * Acts as a reliable offline/Iran-resilient companion to FCM push notifications:
 *   - Period approaching reminder (2 days before predicted next period at 19:30 local)
 *   - Optional daily check-in reminder (next 20:00 local when user opted in)
 *
 * Privacy rule: lock-screen copy is always generic and never names symptoms,
 * fertility, contraception, or personal health measurements.
 * All local reminders are cancelled on logout so a signed-out device stays quiet.
 */
import { NativeModules, Platform } from 'react-native';

interface LocalReminderNative {
  schedule(id: number, triggerAtMillis: number, title: string, body: string): Promise<boolean>;
  cancel(id: number): Promise<boolean>;
}

const REMINDER_ID_PERIOD = 4101;
const REMINDER_ID_CHECKIN = 4102;

function getNative(): LocalReminderNative | null {
  if (Platform.OS !== 'android') { return null; }
  const mod = NativeModules?.LocalReminderModule as LocalReminderNative | undefined;
  return mod && typeof mod.schedule === 'function' && typeof mod.cancel === 'function' ? mod : null;
}

export interface LocalReminderSyncInput {
  predictedNextPeriodISO?: string | null;
  isPregnant?: boolean;
  periodReminderEnabled?: boolean;
  dailyCheckInReminderEnabled?: boolean;
}

/**
 * Pure helper computing trigger timestamps (ms epoch) for period and daily
 * check-in reminders relative to `now`. Exported for unit testing.
 */
export function computeLocalReminderTimes(
  input: LocalReminderSyncInput,
  now: Date = new Date(),
): { periodTriggerAt: number | null; checkInTriggerAt: number | null } {
  let periodTriggerAt: number | null = null;
  if (input.periodReminderEnabled !== false && !input.isPregnant && input.predictedNextPeriodISO) {
    const parts = input.predictedNextPeriodISO.split('-').map(Number);
    if (parts.length === 3 && parts.every(Number.isFinite)) {
      const target = new Date(parts[0], parts[1] - 1, parts[2] - 2, 19, 30, 0, 0);
      if (target.getTime() > now.getTime() + 60_000) {
        periodTriggerAt = target.getTime();
      }
    }
  }

  let checkInTriggerAt: number | null = null;
  if (input.dailyCheckInReminderEnabled === true) {
    const nextCheckIn = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 20, 0, 0, 0);
    if (nextCheckIn.getTime() <= now.getTime() + 60_000) {
      nextCheckIn.setDate(nextCheckIn.getDate() + 1);
    }
    checkInTriggerAt = nextCheckIn.getTime();
  }

  return { periodTriggerAt, checkInTriggerAt };
}

export async function syncLocalReminders(input: LocalReminderSyncInput): Promise<void> {
  const native = getNative();
  if (!native) { return; }
  const { periodTriggerAt, checkInTriggerAt } = computeLocalReminderTimes(input);

  try {
    if (periodTriggerAt !== null) {
      await native.schedule(
        REMINDER_ID_PERIOD,
        periodTriggerAt,
        'ریتمو',
        'یادآور ریتمو — وضعیت تقویم و چرخه‌ات را ببین.',
      );
    } else {
      await native.cancel(REMINDER_ID_PERIOD);
    }

    if (checkInTriggerAt !== null) {
      await native.schedule(
        REMINDER_ID_CHECKIN,
        checkInTriggerAt,
        'ریتمو',
        'یه دقیقه برای خودت؛ حال امروزت چطور بود؟',
      );
    } else {
      await native.cancel(REMINDER_ID_CHECKIN);
    }
  } catch {
    /* local reminder scheduling is best-effort and must never throw */
  }
}

export async function cancelAllLocalReminders(): Promise<void> {
  const native = getNative();
  if (!native) { return; }
  try {
    await Promise.all([
      native.cancel(REMINDER_ID_PERIOD),
      native.cancel(REMINDER_ID_CHECKIN),
    ]);
  } catch {
    /* best-effort */
  }
}
