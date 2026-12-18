/**
 * Optional 4-digit PIN app lock stored strictly in the OS Keychain / Keystore
 * (never in AsyncStorage).
 *
 * Off by default. Users who want extra privacy around family or shared phones
 * can enable a 4-digit PIN in Settings. All functions degrade gracefully if
 * Keychain is unavailable (e.g. unit-test environments).
 */
import * as Keychain from 'react-native-keychain';

const APP_LOCK_SERVICE = 'com.rithmo.applock';
const APP_LOCK_USER = 'rithmo_pin';
const PIN_PATTERN = /^\d{4}$/;

export function isValidPin(pin: string): boolean {
  return PIN_PATTERN.test(pin);
}

export const appLock = {
  async isEnabled(): Promise<boolean> {
    try {
      const creds = await Keychain.getGenericPassword({ service: APP_LOCK_SERVICE });
      return Boolean(creds && isValidPin(creds.password));
    } catch {
      return false;
    }
  },

  async setPin(pin: string): Promise<boolean> {
    if (!isValidPin(pin)) { return false; }
    await Keychain.setGenericPassword(APP_LOCK_USER, pin, {
      service: APP_LOCK_SERVICE,
      accessible: Keychain.ACCESSIBLE.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    });
    return true;
  },

  async verifyPin(pin: string): Promise<boolean> {
    if (!isValidPin(pin)) { return false; }
    try {
      const creds = await Keychain.getGenericPassword({ service: APP_LOCK_SERVICE });
      return Boolean(creds && creds.password === pin);
    } catch {
      return false;
    }
  },

  async clearPin(): Promise<void> {
    try {
      await Keychain.resetGenericPassword({ service: APP_LOCK_SERVICE });
    } catch {
      // ignore if already absent
    }
  },
};
