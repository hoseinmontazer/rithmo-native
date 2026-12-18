/**
 * Regression suite covering the growth, activation, retention, privacy, and
 * APK-hygiene fixes across auth, onboarding, reminders, discovery, and settings.
 */
export {};

declare const __dirname: string;
// eslint-disable-next-line @typescript-eslint/no-var-requires
const fs = require('fs');
// eslint-disable-next-line @typescript-eslint/no-var-requires
const path = require('path');

jest.mock('react-native-keychain', () => ({
  ACCESSIBLE: { WHEN_UNLOCKED_THIS_DEVICE_ONLY: 'WhenUnlockedThisDeviceOnly' },
  setGenericPassword: jest.fn(),
  getGenericPassword: jest.fn(),
  resetGenericPassword: jest.fn(),
}));

import { extractErrorMessage } from '@utils/errorHandler';
import { computeLocalReminderTimes } from '@services/localReminders';
import { isValidPin } from '@utils/appLock';

const SRC = path.join(__dirname, '..');
const APP_ROOT = path.join(SRC, '..');

function read(...parts: string[]): string {
  return fs.readFileSync(path.join(SRC, ...parts), 'utf8');
}

function responseError(data: unknown, status = 400) {
  return { message: 'Request failed', response: { status, data }, isAxiosError: true };
}

describe('registration validation errors are never swallowed into generic text', () => {
  const cases: Array<[string, Record<string, string[]>, string]> = [
    ['duplicate username', { username: ['A user with that username already exists.'] }, 'قبلاً انتخاب شده'],
    ['invalid username with space', { username: ['Enter a valid username. This value may contain only letters...'] }, 'فاصله'],
    ['invalid email', { email: ['Enter a valid email address.'] }, 'فرمت ایمیل'],
    ['numeric password', { password: ['This password is entirely numeric.'] }, 'فقط عدد'],
    ['common password', { password: ['This password is too common.'] }, 'خیلی رایج'],
    ['similar password', { password: ['The password is too similar to the username.'] }, 'شبیه نام کاربری'],
    ['short password', { password: ['This password is too short. It must contain at least 8 characters.'] }, 'حداقل ۸ کاراکتر'],
  ];

  for (const [label, payload, expectedSnippet] of cases) {
    it(`translates ${label} into actionable Persian`, () => {
      const msg = extractErrorMessage(responseError(payload));
      expect(msg).not.toBe('مشکلی پیش آمد. دوباره تلاش کن.');
      expect(msg).toContain(expectedSnippet);
      expect(msg).not.toMatch(/[A-Za-z]/);
    });
  }
});

describe('local reminder scheduling math', () => {
  const now = new Date(2026, 11, 18, 15, 0, 0, 0); // 2026-12-18 15:00 local

  it('schedules period reminder 2 days before predicted start at 19:30', () => {
    const { periodTriggerAt, checkInTriggerAt } = computeLocalReminderTimes(
      {
        predictedNextPeriodISO: '2026-12-25',
        isPregnant: false,
        periodReminderEnabled: true,
        dailyCheckInReminderEnabled: false,
      },
      now,
    );
    expect(periodTriggerAt).not.toBeNull();
    const d = new Date(periodTriggerAt!);
    expect(d.getFullYear()).toBe(2026);
    expect(d.getMonth()).toBe(11);
    expect(d.getDate()).toBe(23);
    expect(d.getHours()).toBe(19);
    expect(d.getMinutes()).toBe(30);
    expect(checkInTriggerAt).toBeNull();
  });

  it('suppresses period reminder while pregnant or opted out', () => {
    const pregnant = computeLocalReminderTimes(
      { predictedNextPeriodISO: '2026-12-25', isPregnant: true, periodReminderEnabled: true },
      now,
    );
    expect(pregnant.periodTriggerAt).toBeNull();

    const optedOut = computeLocalReminderTimes(
      { predictedNextPeriodISO: '2026-12-25', isPregnant: false, periodReminderEnabled: false },
      now,
    );
    expect(optedOut.periodTriggerAt).toBeNull();
  });

  it('schedules daily check-in at 20:00 today if before 20:00, else tomorrow', () => {
    const before = computeLocalReminderTimes({ dailyCheckInReminderEnabled: true }, now);
    expect(new Date(before.checkInTriggerAt!).getDate()).toBe(18);
    expect(new Date(before.checkInTriggerAt!).getHours()).toBe(20);

    const after = computeLocalReminderTimes(
      { dailyCheckInReminderEnabled: true },
      new Date(2026, 11, 18, 21, 0, 0, 0),
    );
    expect(new Date(after.checkInTriggerAt!).getDate()).toBe(19);
  });
});

describe('app lock PIN validation', () => {
  it('accepts strictly 4 ASCII digits', () => {
    expect(isValidPin('1234')).toBe(true);
    expect(isValidPin('0000')).toBe(true);
    expect(isValidPin('123')).toBe(false);
    expect(isValidPin('12345')).toBe(false);
    expect(isValidPin('abcd')).toBe(false);
  });
});

describe('activation, discovery, privacy, and viral-loop source contracts', () => {
  it('RegisterScreen never tells users to wait for a non-existent activation email and auto-logins', () => {
    const src = read('screens', 'auth', 'RegisterScreen.tsx');
    expect(src).not.toContain('برای فعال‌سازی، ایمیلت را بررسی کن');
    expect(src).toMatch(/await login\(\{/);
    expect(src).toMatch(/form\.username\.trim\(\)/);
    expect(src).toMatch(/track\('auth_register_started'/);
  });

  it('PartnerManageScreen share text includes the Cafe Bazaar install link', () => {
    const src = read('screens', 'profile', 'PartnerManageScreen.tsx');
    expect(src).toContain('https://cafebazaar.ir/app/com.rithmo');
  });

  it('HomeScreen and InsightsHomeScreen surface Ask Rithmo directly', () => {
    expect(read('screens', 'home', 'HomeScreen.tsx')).toContain("'AskRithmo'");
    expect(read('screens', 'insights', 'InsightsHomeScreen.tsx')).toContain("'AskRithmo'");
  });

  it('MainNavigator uses a private/dignified label for HealthTab', () => {
    const main = read('navigation', 'MainNavigator.tsx');
    expect(main).not.toContain('label="سلامت جنسی"');
    expect(main).toContain('label="مراقبت"');
  });

  it('SettingsScreen removes dead email-notification switches and exposes PIN lock', () => {
    const settings = read('screens', 'profile', 'SettingsScreen.tsx');
    expect(settings).not.toContain('اعلان‌های ایمیلی');
    expect(settings).toContain('AppLockOverlay');
    expect(settings).not.toContain('value="1.0.0"');
  });

  it('ships Persian launcher label in values-fa/strings.xml', () => {
    const xml = fs.readFileSync(
      path.join(APP_ROOT, 'android', 'app', 'src', 'main', 'res', 'values-fa', 'strings.xml'),
      'utf8',
    );
    expect(xml).toContain('ریتمو');
  });

  it('HomeScreen shows AskRithmo quick topic chips and always renders KnowledgeCard', () => {
    const home = read('screens', 'home', 'HomeScreen.tsx');
    expect(home).toContain("'AskRithmo'");
    expect(home).toContain('initialQuestion');
    expect(home).toContain('رابطه جنسی و چرخه');
    expect(home).toContain('<KnowledgeCard onOpenDetail={goToKnowledgeDetail} />');
    expect(home).not.toContain('{!today?.check_in ?');
  });

  it('RootNavigator trusts server onboarding_completed === false and authStore prevents logout 401 loop', () => {
    const root = read('navigation', 'RootNavigator.tsx');
    const authStore = read('store', 'authStore.ts');
    const delScreen = read('screens', 'profile', 'DeleteAccountScreen.tsx');
    expect(root).toContain('profile?.onboarding_completed === false');
    expect(authStore).toContain('logoutInFlight');
    expect(authStore).toContain('skipRemoteCleanup');
    expect(authStore).toContain('ONBOARDING_COMPLETE_KEY');
    expect(delScreen).toContain('skipRemoteCleanup: true');
  });
});
