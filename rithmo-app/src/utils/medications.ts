/**
 * Medications as a daily habit: pure helpers shared by the Home card, the
 * Medications screen and the add sheet. No React, no network.
 */
import type { MarkDoseRequest, MedicationDose } from '@types/medication.types';
import { toFa } from '@utils/persian';

/** The device's UTC offset in minutes (Tehran: 210). Reminder times are local. */
export function utcOffsetMinutes(now: Date = new Date()): number {
  return -now.getTimezoneOffset();
}

export interface FrequencyOption {
  key: string;
  label: string;
  /** Reminder times offered by default for this choice (editable). */
  defaultTimes: string[];
}

export const FREQUENCY_OPTIONS: FrequencyOption[] = [
  { key: 'daily', label: 'روزی یک بار', defaultTimes: ['09:00'] },
  { key: 'twice_daily', label: 'روزی دو بار', defaultTimes: ['09:00', '21:00'] },
  { key: 'three_times_daily', label: 'روزی سه بار', defaultTimes: ['08:00', '14:00', '20:00'] },
  { key: 'as_needed', label: 'هر وقت لازم شد', defaultTimes: [] },
];

export function frequencyLabel(key: string): string {
  return FREQUENCY_OPTIONS.find((f) => f.key === key)?.label ?? 'برنامه‌ی خودم';
}

/** Common things women take, offered as one-tap names. Pregnancy first lists
 *  what is usually taken then. Names only: no dose advice. */
const GENERAL_SUGGESTIONS = [
  'آهن', 'اسید فولیک', 'ویتامین D', 'کلسیم', 'منیزیم', 'امگا ۳', 'قرص ضدبارداری', 'مسکن',
];
const PREGNANCY_SUGGESTIONS = [
  'مولتی‌ویتامین بارداری', 'اسید فولیک', 'آهن', 'ویتامین D', 'کلسیم', 'امگا ۳',
];
/** A partner tracks their own medicines; no pregnancy or contraceptive names. */
const PARTNER_SUGGESTIONS = [
  'مولتی‌ویتامین', 'ویتامین D', 'امگا ۳', 'منیزیم', 'زینک', 'مسکن',
];

export function nameSuggestions(pregnant: boolean, taken: string[] = [], partner = false): string[] {
  const have = new Set(taken.map((n) => n.trim()));
  const list = partner ? PARTNER_SUGGESTIONS : pregnant ? PREGNANCY_SUGGESTIONS : GENERAL_SUGGESTIONS;
  return list.filter((n) => !have.has(n));
}

/** "09:00" -> "۰۹:۰۰"; null -> "" */
export function faTime(t: string | null): string {
  return t ? toFa(t) : '';
}

/** Valid local "HH:MM" (24h). */
export function isValidTime(t: string): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(t);
}

/** Shift a "HH:MM" time by `minutes`, wrapping around midnight. */
export function shiftTime(t: string, minutes: number): string {
  const [h, m] = t.split(':').map(Number);
  const total = (((h * 60 + m + minutes) % 1440) + 1440) % 1440;
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${pad(Math.floor(total / 60))}:${pad(total % 60)}`;
}

/**
 * The dose list after a tick, before the server answers. A timed dose is
 * found by its time; an untimed one: marking fills the first unmarked dose,
 * clearing empties the last marked one (as the server does).
 */
export function applyMark(doses: MedicationDose[], req: MarkDoseRequest): MedicationDose[] {
  const same = (d: MedicationDose) => d.medication_id === req.medication_id && d.time === req.time;
  let index = -1;
  if (req.time !== null) {
    index = doses.findIndex(same);
  } else if (req.status === null) {
    for (let i = doses.length - 1; i >= 0; i -= 1) {
      if (same(doses[i]) && doses[i].status !== null) { index = i; break; }
    }
  } else {
    index = doses.findIndex((d) => same(d) && d.status === null);
  }
  if (index < 0) { return doses; }
  return doses.map((d, i) => (i === index ? { ...d, status: req.status } : d));
}

/** "این هفته ۶ از ۷ نوبت را خوردی" — null until something was planned. */
export function weekLine(week: { planned: number; taken: number } | undefined): string | null {
  if (!week || week.planned === 0) { return null; }
  return `این هفته ${toFa(week.taken)} از ${toFa(week.planned)} نوبت را به‌موقع ثبت کردی`;
}

/** Short status line for today's doses. */
export function todayLine(doses: MedicationDose[]): string {
  const left = doses.filter((d) => d.status === null).length;
  if (doses.length === 0) { return ''; }
  if (left === 0) { return 'همه‌ی داروهای امروز ثبت شد'; }
  return `${toFa(left)} نوبت باقی مانده`;
}
