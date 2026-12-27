import {
  FREQUENCY_OPTIONS,
  applyMark,
  nameSuggestions,
  shiftTime,
  todayLine,
  utcOffsetMinutes,
  weekLine,
} from '../utils/medications';
import type { MedicationDose } from '../types/medication.types';

const dose = (over: Partial<MedicationDose>): MedicationDose => ({
  medication_id: 1, name: 'آهن', dosage: '', time: '08:00', status: null, event_id: null, ...over,
});

describe('applyMark (the list right after a tick)', () => {
  it('marks a timed dose by its time and can undo it', () => {
    const doses = [dose({ time: '08:00' }), dose({ time: '20:00' })];
    const taken = applyMark(doses, { medication_id: 1, date: 'd', time: '20:00', status: 'taken' });
    expect(taken.map((d) => d.status)).toEqual([null, 'taken']);
    const undone = applyMark(taken, { medication_id: 1, date: 'd', time: '20:00', status: null });
    expect(undone.map((d) => d.status)).toEqual([null, null]);
  });

  it('fills untimed doses in order and clears the last marked one', () => {
    const doses = [dose({ time: null }), dose({ time: null })];
    const one = applyMark(doses, { medication_id: 1, date: 'd', time: null, status: 'taken' });
    const two = applyMark(one, { medication_id: 1, date: 'd', time: null, status: 'taken' });
    expect(two.map((d) => d.status)).toEqual(['taken', 'taken']);
    expect(applyMark(two, { medication_id: 1, date: 'd', time: null, status: null }).map((d) => d.status))
      .toEqual(['taken', null]);
  });

  it('leaves other medications alone', () => {
    const doses = [dose({ medication_id: 2 })];
    expect(applyMark(doses, { medication_id: 1, date: 'd', time: '08:00', status: 'taken' })).toBe(doses);
  });
});

describe('times', () => {
  it('steps by half an hour and wraps around midnight', () => {
    expect(shiftTime('09:00', 30)).toBe('09:30');
    expect(shiftTime('00:00', -30)).toBe('23:30');
    expect(shiftTime('23:45', 30)).toBe('00:15');
  });

  it('every schedule but "as needed" comes with reminder times', () => {
    for (const f of FREQUENCY_OPTIONS) {
      expect(f.defaultTimes.length > 0).toBe(f.key !== 'as_needed');
    }
  });

  it('sends the device offset (Tehran is +210)', () => {
    const d = new Date();
    expect(utcOffsetMinutes(d)).toBe(-d.getTimezoneOffset());
  });
});

describe('copy', () => {
  it('suggests pregnancy vitamins first while pregnant and drops names already added', () => {
    expect(nameSuggestions(true)[0]).toBe('مولتی‌ویتامین بارداری');
    expect(nameSuggestions(false, ['آهن'])).not.toContain('آهن');
  });

  it('offers a partner their own names, never pregnancy or contraceptive ones', () => {
    const partner = nameSuggestions(true, [], true);
    expect(partner).not.toContain('قرص ضدبارداری');
    expect(partner).not.toContain('مولتی‌ویتامین بارداری');
    expect(partner).toContain('ویتامین D');
  });

  it('says how many doses are left, in Persian digits', () => {
    expect(todayLine([dose({}), dose({ time: '20:00' })])).toBe('۲ نوبت باقی مانده');
    expect(todayLine([dose({ status: 'taken' })])).toBe('همه‌ی داروهای امروز ثبت شد');
  });

  it('says nothing about the week until something was planned', () => {
    expect(weekLine({ planned: 0, taken: 0 })).toBeNull();
    expect(weekLine({ planned: 7, taken: 6 })).toContain('۶ از ۷');
  });
});
