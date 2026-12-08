/**
 * periodCalendar — the pure rules behind the period calendar and the
 * period-correction flow, kept out of the screens so they can be tested.
 *
 *  - describeCalendarDay: what a tapped date IS (recorded / predicted / late /
 *    unrecorded) and which actions make sense for it.
 *  - validatePeriodDraft / buildPeriodPatch / describePeriodChange: the edit
 *    form's client-side checks, the PATCH body (only changed fields, with
 *    `null` / '' used to CLEAR a value, which `undefined` never could), and the
 *    "review before saving" lines.
 *  - mapPeriodError: backend validation errors (English, list-wrapped) into
 *    plain Persian.
 *
 * Nothing here recomputes cycle predictions: the day type still comes from
 * buildCycleDateMap, and the backend stays authoritative for validation.
 */
import type { DayInfo } from '@utils/cycleDayMap';
import { addDays, daysBetween } from '@utils/dateUtils';
import { faDateShort, toFa } from '@utils/persian';

// ── Day description ──────────────────────────────────────────────────────────

export type PeriodDayStatus = 'recorded' | 'predicted' | 'late' | 'unrecorded';

export interface PeriodDayDescription {
  status: PeriodDayStatus;
  /** Short status chip text, e.g. «ثبت‌شده». */
  statusLabel: string;
  /** Headline for the day panel. */
  title: string;
  /** One honest sentence about what the app knows about this date. */
  detail: string;
  /** The recorded period this date belongs to (only for recorded days). */
  periodId: number | null;
  /** Show "edit / correct this period". Only for days inside a recorded period. */
  canEditPeriod: boolean;
  /** Show "log a period starting on this day". Never for future days. */
  canLogFromHere: boolean;
}

const PHASE_TITLES: Record<string, string> = {
  ovulation: 'پنجره‌ی باروری (تخمینی)',
  pms: 'روزهای پیش از دوره (تخمینی)',
  luteal: 'فاز لوتئال (تخمینی)',
  follicular: 'فاز فولیکولار (تخمینی)',
};

export function describeCalendarDay(
  dateStr: string,
  todayStr: string,
  entry: Pick<DayInfo, 'type' | 'periodId' | 'isStart' | 'isEnd'> | undefined,
): PeriodDayDescription {
  const isFuture = dateStr > todayStr;
  const type = entry?.type ?? 'none';
  const canLog = !isFuture;

  if (type === 'period') {
    const edge = entry?.isStart
      ? 'اولین روز این دوره'
      : entry?.isEnd
      ? 'آخرین روز این دوره'
      : null;
    return {
      status: 'recorded',
      statusLabel: 'ثبت‌شده',
      title: 'روز دوره',
      detail: edge
        ? `${edge}؛ خودت ثبتش کرده‌ای. اگر تاریخش درست نیست، اصلاحش کن.`
        : 'این روز جزو دوره‌ای است که خودت ثبت کرده‌ای.',
      periodId: entry?.periodId ?? null,
      canEditPeriod: entry?.periodId != null,
      canLogFromHere: false,
    };
  }

  if (type === 'predicted_period') {
    return {
      status: 'predicted',
      statusLabel: 'پیش‌بینی',
      title: 'دوره‌ی پیش‌بینی‌شده',
      detail: isFuture
        ? 'این روز فقط یک پیش‌بینی است و ثبت نشده. دقیقاً همین روز شروع نمی‌شود، لزوماً.'
        : 'این روز فقط یک پیش‌بینی بود و ثبت نشده. اگر دوره‌ات شروع شده، ثبتش کن.',
      periodId: null,
      canEditPeriod: false,
      canLogFromHere: canLog,
    };
  }

  if (type === 'late') {
    return {
      status: 'late',
      statusLabel: 'دیرکرد',
      title: 'دوره‌ی پیش‌بینی‌شده ثبت نشده',
      detail: 'طبق پیش‌بینی، دوره‌ات باید تا این روز شروع می‌شد. اگر شروع شده، ثبتش کن.',
      periodId: null,
      canEditPeriod: false,
      canLogFromHere: canLog,
    };
  }

  const phaseTitle = PHASE_TITLES[type];
  return {
    status: 'unrecorded',
    statusLabel: 'بدون ثبت',
    title: phaseTitle ?? 'روزی بدون ثبت دوره',
    detail: phaseTitle
      ? 'این یک تخمین از چرخه‌ی توست، نه چیزی که ثبت کرده‌ای.'
      : isFuture
      ? 'برای این روز چیزی ثبت یا پیش‌بینی نشده.'
      : 'در این روز دوره‌ای ثبت نشده است.',
    periodId: null,
    canEditPeriod: false,
    canLogFromHere: canLog,
  };
}

/** Screen-reader label for one calendar cell. `dateLabel` is the spoken date. */
export function calendarCellA11yLabel(
  dateLabel: string,
  desc: PeriodDayDescription,
  flags: { isToday: boolean; isSelected: boolean },
): string {
  const parts = [dateLabel];
  if (desc.status === 'recorded') {parts.push('دوره‌ی ثبت‌شده');}
  else if (desc.status === 'predicted') {parts.push('دوره‌ی پیش‌بینی‌شده');}
  else if (desc.status === 'late') {parts.push('دیرکرد نسبت به پیش‌بینی');}
  if (flags.isToday) {parts.push('امروز');}
  if (flags.isSelected) {parts.push('انتخاب‌شده');}
  return parts.join('، ');
}

// ── Edit draft ───────────────────────────────────────────────────────────────

export interface PeriodDraft {
  /** ISO yyyy-mm-dd */
  start: string;
  /** ISO yyyy-mm-dd, or null for "still ongoing" */
  end: string | null;
  symptoms: string;
  medication: string;
}

export interface DraftValidation {
  ok: boolean;
  field?: 'start' | 'end';
  message?: string;
}

export function validatePeriodDraft(draft: PeriodDraft, todayStr: string): DraftValidation {
  if (!draft.start) {
    return { ok: false, field: 'start', message: 'تاریخ شروع را انتخاب کن.' };
  }
  if (draft.start > todayStr) {
    return { ok: false, field: 'start', message: 'تاریخ شروع نمی‌تواند در آینده باشد.' };
  }
  if (draft.end) {
    if (draft.end < draft.start) {
      return {
        ok: false,
        field: 'end',
        message: 'تاریخ پایان باید همان روز شروع یا بعد از آن باشد.',
      };
    }
    if (draft.end > todayStr) {
      return { ok: false, field: 'end', message: 'تاریخ پایان نمی‌تواند در آینده باشد.' };
    }
  }
  return { ok: true };
}

export function periodDraftFromRecord(p: {
  start_date: string;
  end_date: string | null;
  symptoms?: string | null;
  medication?: string | null;
}): PeriodDraft {
  return {
    start: p.start_date,
    end: p.end_date ?? null,
    symptoms: p.symptoms ?? '',
    medication: p.medication ?? '',
  };
}

export interface PeriodPatch {
  start_date?: string;
  /** `null` explicitly reopens the period; omitted means "unchanged". */
  end_date?: string | null;
  symptoms?: string;
  medication?: string;
}

/**
 * Only the fields that actually changed. A removed end date is sent as `null`
 * and removed symptoms/medication as '' — the previous client sent
 * `undefined` for both, which JSON drops, so the server never saw the
 * change while the app reported success.
 */
export function buildPeriodPatch(original: PeriodDraft, draft: PeriodDraft): PeriodPatch {
  const patch: PeriodPatch = {};
  if (draft.start !== original.start) {patch.start_date = draft.start;}
  if (draft.end !== original.end) {patch.end_date = draft.end;}
  if (draft.symptoms !== original.symptoms) {patch.symptoms = draft.symptoms;}
  if (draft.medication !== original.medication) {patch.medication = draft.medication;}
  return patch;
}

export function hasPeriodChanges(original: PeriodDraft, draft: PeriodDraft): boolean {
  return Object.keys(buildPeriodPatch(original, draft)).length > 0;
}

/** Inclusive length in days; null while the period is ongoing. */
export function periodLengthDays(draft: Pick<PeriodDraft, 'start' | 'end'>): number | null {
  if (!draft.end) {return null;}
  return daysBetween(draft.start, draft.end) + 1;
}

/** The "review before saving" lines (dates only; free text is not diffed). */
export function describePeriodChange(original: PeriodDraft, draft: PeriodDraft): string[] {
  const lines: string[] = [];
  if (draft.start !== original.start) {
    lines.push(`شروع: ${faDateShort(original.start)} ← ${faDateShort(draft.start)}`);
  }
  if (draft.end !== original.end) {
    const from = original.end ? faDateShort(original.end) : 'در جریان';
    const to = draft.end ? faDateShort(draft.end) : 'در جریان (بدون پایان)';
    lines.push(`پایان: ${from} ← ${to}`);
  }
  if (draft.symptoms !== original.symptoms || draft.medication !== original.medication) {
    lines.push('علائم یا داروها تغییر کرده‌اند');
  }
  return lines;
}

export function describePeriodSpan(draft: Pick<PeriodDraft, 'start' | 'end'>): string {
  const len = periodLengthDays(draft);
  const end = draft.end ? faDateShort(draft.end) : 'در جریان';
  return `${faDateShort(draft.start)} تا ${end}${len ? ` (${toFa(len)} روز)` : ''}`;
}

// ── Backend errors → plain Persian ───────────────────────────────────────────

const first = (v: unknown): string => (Array.isArray(v) ? String(v[0] ?? '') : v == null ? '' : String(v));

export interface PeriodErrorInfo {
  message: string;
  /** True when retrying the same request can succeed (network, 5xx). */
  retryable: boolean;
  /** Which form field the message is about, when known. */
  field?: 'start' | 'end';
}

export function mapPeriodError(err: any): PeriodErrorInfo {
  const status: number | undefined = err?.response?.status;
  const data = err?.response?.data;

  if (!err?.response) {
    return {
      message: 'اتصال برقرار نشد. اینترنتت را بررسی کن و دوباره امتحان کن؛ تغییراتت همین‌جا نگه داشته شده.',
      retryable: true,
    };
  }

  if (status === 400 && data && typeof data === 'object') {
    // The server refuses dates after today (UTC+14 bound). The pickers
    // already stop this client-side; this covers a stale/odd clock.
    if (/future/i.test(first(data.end_date))) {
      return { message: 'تاریخ پایان نمی‌تواند در آینده باشد.', retryable: false, field: 'end' };
    }
    if (/future/i.test(first(data.start_date))) {
      return { message: 'تاریخ شروع نمی‌تواند در آینده باشد.', retryable: false, field: 'start' };
    }
    if (data.end_date) {
      return {
        message: 'تاریخ پایان باید همان روز شروع یا بعد از آن باشد.',
        retryable: false,
        field: 'end',
      };
    }
    if (data.start_date) {
      return { message: 'تاریخ شروع پذیرفته نشد. تاریخ دیگری انتخاب کن.', retryable: false, field: 'start' };
    }
    const errText = first(data.error).toLowerCase();
    if (errText.includes('overlap') || data.overlapping_period_id) {
      const s = first(data.overlapping_period_start);
      const e = first(data.overlapping_period_end);
      const span = s ? ` (از ${faDateShort(s)}${e ? ` تا ${faDateShort(e)}` : ''})` : '';
      return {
        message: `این بازه با دوره‌ی دیگری که ثبت کرده‌ای${span} هم‌پوشانی دارد. تاریخ‌ها را عوض کن یا اول همان دوره را اصلاح کن.`,
        retryable: false,
      };
    }
    if (errText.includes('active period') || data.active_period_id) {
      return {
        message: 'دوره‌ی قبلی‌ات هنوز پایان نیافته. اول پایانش را ثبت کن، بعد دوره‌ی جدید را شروع کن.',
        retryable: false,
      };
    }
  }

  if (status === 404) {
    return { message: 'این دوره دیگر پیدا نشد. صفحه را تازه کن و دوباره امتحان کن.', retryable: false };
  }
  if (status === 401 || status === 403) {
    return { message: 'اجازه‌ی این کار را نداری. دوباره وارد شو.', retryable: false };
  }
  if (status && status >= 500) {
    return { message: 'مشکلی در سرور پیش آمد. چند لحظه بعد دوباره امتحان کن.', retryable: true };
  }
  return { message: 'ذخیره نشد. دوباره امتحان کن.', retryable: true };
}

// ── Home "period" card selection ─────────────────────────────────────────────

/** A period that ended up to this many days ago is shown prominently. */
export const RECENT_DAYS = 7;

export type CurrentPeriodState = 'ongoing' | 'recent' | 'past';

export interface CurrentPeriodView {
  id: number;
  start_date: string;
  end_date: string | null;
  symptoms?: string | null;
  medication?: string | null;
  /** ongoing: no end date · recent: ended within RECENT_DAYS · past: older. */
  state: CurrentPeriodState;
  /** 1-based day of the period counted from its start, as of today. */
  dayNumber: number;
  /** Whole days since the recorded end (0 while ongoing). */
  daysSinceEnd: number;
  /** The user's usual period length in days. */
  usualLength: number;
  /** Ongoing from the usual last day through the grace days: worth asking
   *  "has it ended?". */
  askEnd: boolean;
  /** Ongoing past the usual length + AUTO_CLOSE_GRACE_DAYS: the user almost
   *  certainly forgot to end it, so "ended today" would be wrong. */
  overdue: boolean;
  /** The end date was filled in by the server, not entered by the user. */
  endEstimated: boolean;
}

/**
 * The period the Home card is about: always the LATEST recorded one, so the
 * last period is never missing. Only its emphasis changes with age. Returns
 * null with no periods, or when the latest start is in the future (bad data
 * the card must not echo).
 */
export function pickCurrentPeriod(periods: any[] | undefined, today: string): CurrentPeriodView | null {
  if (!periods?.length) {return null;}
  const latest = [...periods].sort((a, b) => (a.start_date < b.start_date ? 1 : -1))[0];
  if (!latest || latest.start_date > today) {return null;}
  const dayNumber = daysBetween(latest.start_date, today) + 1;
  const usualLength = usualLengthOf(periods);
  if (!latest.end_date) {
    return {
      ...latest,
      end_date: null,
      state: 'ongoing',
      dayNumber,
      daysSinceEnd: 0,
      usualLength,
      askEnd: dayNumber >= usualLength && dayNumber <= usualLength + AUTO_CLOSE_GRACE_DAYS,
      overdue: dayNumber > usualLength + AUTO_CLOSE_GRACE_DAYS,
      endEstimated: false,
    };
  }
  const daysSinceEnd = Math.max(daysBetween(latest.end_date, today), 0);
  return {
    ...latest,
    state: daysSinceEnd <= RECENT_DAYS ? 'recent' : 'past',
    dayNumber,
    daysSinceEnd,
    usualLength,
    askEnd: false,
    overdue: false,
    endEstimated: latest.end_date_estimated === true,
  };
}

// ── Ending a period the user left open ───────────────────────────────────────

/**
 * Mirrors the backend's AUTO_CLOSE_GRACE_DAYS. Everything about an open period
 * follows the user's USUAL length (declared in the profile until there are
 * records, then their average; the server sends it as usual_period_length):
 * from the usual last day the app asks whether it ended, and this many days
 * later the server ends it. Usual 5: asked on days 5-7, closed on day 8.
 */
export const AUTO_CLOSE_GRACE_DAYS = 2;
/** Longest plausible period (backend MAX_PERIOD_DURATION): some people bleed
 *  for up to two weeks; longer is almost always a forgotten end. */
export const MAX_PERIOD_DAYS = 15;

/** The user's usual length: the server's value, else from the records here. */
export function usualLengthOf(periods: any[] | undefined): number {
  const fromServer = (periods ?? []).find((p) => typeof p?.usual_period_length === 'number')
    ?.usual_period_length;
  return typeof fromServer === 'number' && fromServer > 0 ? fromServer : typicalPeriodLength(periods);
}

export interface OpenPeriodEndRange {
  /** Earliest allowed end: the period's own start (a 1-day period is valid). */
  min: string;
  /** Latest allowed end: today, and the day before the new period, if any. */
  max: string;
  /** Pre-selected end: the predicted end of that period, kept in range. */
  suggested: string;
}

/**
 * Which end dates make sense for an open period that is being closed, usually
 * because a new one is being logged. The end must stay before the new start or
 * the new period is refused as overlapping, and the suggestion is the period's
 * usual end, not "today": a forgotten period ended today would be weeks long.
 * Null when no end fits (the new start is on or before the open period's).
 */
export function endRangeForOpenPeriod(args: {
  start: string;
  predictedEnd?: string | null;
  nextStart?: string | null;
  today: string;
}): OpenPeriodEndRange | null {
  const { start, predictedEnd, nextStart, today } = args;
  let max = today;
  if (nextStart) {
    const dayBefore = addDays(nextStart, -1);
    if (dayBefore < max) {max = dayBefore;}
  }
  if (max < start) {return null;}
  let suggested = predictedEnd && predictedEnd >= start ? predictedEnd : addDays(start, 4);
  if (suggested > max) {suggested = max;}
  return { min: start, max, suggested };
}

/**
 * While pregnant, a calendar day can offer "record a symptom or observation",
 * which opens Quick Log. Quick Log only ever records TODAY (the server refuses
 * a log more than a day away), so the action is offered for today only; any
 * other day must not imply it will log against that date.
 */
export function observationActionFor(dateStr: string, todayStr: string): 'today' | 'other' {
  return dateStr === todayStr ? 'today' : 'other';
}

export const OBSERVATION_TODAY_ONLY_NOTE_FA = 'ثبت علامت فقط برای امروز ممکن است.';

/** A recorded period the server said a new one overlaps. */
export interface OverlapConflict {
  periodId: number;
  start: string;
  end: string | null;
}

/**
 * The overlapping period named in a create error (DRF wraps each value in a
 * list), or null when the error is not an overlap. The server only counts a
 * period that starts on or before the new start as overlapping.
 */
export function overlapConflictFrom(data: any): OverlapConflict | null {
  if (!data || typeof data !== 'object') {return null;}
  const id = Number(first(data.overlapping_period_id));
  const start = first(data.overlapping_period_start);
  if (!Number.isFinite(id) || id <= 0 || !start) {return null;}
  const end = first(data.overlapping_period_end);
  return { periodId: id, start: start.slice(0, 10), end: end ? end.slice(0, 10) : null };
}

/**
 * The user's usual period length from their recorded periods (plausible ones
 * only, 2-15 days), rounded; 5 with nothing to go on. Used to suggest an end
 * for a period whose recorded end is clearly wrong.
 */
export function typicalPeriodLength(periods: any[] | undefined): number {
  const lengths = (periods ?? [])
    .filter((p) => p?.end_date && !p?.end_date_estimated)
    .map((p) => daysBetween(p.start_date, p.end_date) + 1)
    // Same plausibility range as the backend (MAX_PERIOD_DURATION).
    .filter((n) => n >= 2 && n <= MAX_PERIOD_DAYS);
  if (!lengths.length) {return 5;}
  return Math.round(lengths.reduce((a, b) => a + b, 0) / lengths.length);
}

/**
 * The end to suggest when an overlapping period is shortened so a new one can
 * start: its recorded end when that is within the user's usual length + grace
 * (the range clamps it before the new start), otherwise its start + the usual
 * length, so a period wrongly ended weeks later is not kept weeks long.
 */
export function suggestedEndForOverlap(conflict: OverlapConflict, periods: any[] | undefined): string {
  const usual = usualLengthOf(periods);
  if (conflict.end && daysBetween(conflict.start, conflict.end) + 1 <= usual + AUTO_CLOSE_GRACE_DAYS) {
    return conflict.end;
  }
  return addDays(conflict.start, usual - 1);
}

/**
 * Whether Home should open the "has your period ended?" pop-up by itself.
 *
 * Only for an ongoing period that is due (askEnd) or forgotten (overdue), and
 * at most once a day per period: `answeredOn` is the date the user last
 * answered or dismissed it for this period (null when never).
 */
export function shouldPromptPeriodEnd(
  current: CurrentPeriodView | null,
  answeredOn: string | null,
  today: string,
): boolean {
  if (!current || current.state !== 'ongoing') {return false;}
  if (!current.askEnd && !current.overdue) {return false;}
  return answeredOn !== today;
}

/** Storage key for the pop-up's last answer, per period. */
export function periodEndPromptKey(periodId: number): string {
  return `period_end_prompt_answered:${periodId}`;
}
