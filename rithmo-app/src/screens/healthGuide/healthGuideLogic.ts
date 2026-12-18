/**
 * Pure logic and fixed Persian copy for the contraception / sexual-health area.
 *
 * Rules this file keeps (and its test pins):
 *  - no sentence says tracking, a reminder or the calendar prevents pregnancy;
 *  - no number of hours, doses or "safe days" is stated here: guidance numbers
 *    come only from the server's reviewed articles;
 *  - the bundled safety cards are a last-resort fallback for when the guide
 *    cannot be loaded; they only say who to ask and that time matters;
 *  - the app never words a diagnosis from a record.
 */
import { faDateShort, toFa } from '@utils/persian';
import { extractErrorMessage } from '@utils/errorHandler';
import type { GuideArea, GuideMeta } from '@types/healthGuide.types';
import type {
  CheckType,
  ContraceptionRecord,
  ContraceptionReminder,
  MethodCode,
  NoticeCode,
  SexualHealthCheck,
} from '@types/reproductiveRecords.types';

export const METHOD_LABELS: Record<MethodCode, string> = {
  male_condom: 'کاندوم مردانه',
  female_condom: 'کاندوم زنانه',
  combined_pill: 'قرص ترکیبی',
  progestin_pill: 'قرص فقط‌پروژسترونی',
  patch: 'چسب پوستی',
  ring: 'حلقه‌ی واژینال',
  injection: 'آمپول پیشگیری',
  implant: 'ایمپلنت',
  hormonal_iud: 'آی‌یو‌دی هورمونی',
  copper_iud: 'آی‌یو‌دی مسی',
  vasectomy: 'وازکتومی',
  tubal_sterilization: 'بستن لوله‌ها',
  withdrawal: 'بیرون‌کشیدن',
  fertility_awareness: 'روش‌های آگاهی از باروری',
  other: 'روش دیگر',
};

export const METHOD_CODES = Object.keys(METHOD_LABELS) as MethodCode[];

export const CHECK_LABELS: Record<CheckType, string> = {
  sti_screening: 'آزمایش عفونت‌های منتقل‌شونده‌ی جنسی',
  hpv_vaccine: 'واکسن HPV',
  hepatitis_b_vaccine: 'واکسن هپاتیت B',
  checkup: 'معاینه‌ی سلامت جنسی',
};
export const CHECK_TYPES = Object.keys(CHECK_LABELS) as CheckType[];

/** Tests and vaccines are different things to a reader; the records are the same kind. */
export type CheckKind = 'tests' | 'vaccines';
export const CHECK_GROUPS: Record<CheckKind, { title: string; types: CheckType[] }> = {
  tests: { title: 'آزمایش و معاینه', types: ['sti_screening', 'checkup'] },
  vaccines: { title: 'واکسن‌ها', types: ['hpv_vaccine', 'hepatitis_b_vaccine'] },
};

export const AREA_TITLES: Record<GuideArea, string> = {
  contraception: 'پیشگیری از بارداری',
  sexual_health: 'سلامت جنسی',
};

export const NOTICE_ICONS: Record<NoticeCode, string> = {
  pregnancy_active: 'information-outline',
  trying_to_conceive: 'information-outline',
  hormonal_method_cycle: 'information-outline',
};

export const HUB_INTRO_FA =
  'ثبت‌های شخصی‌ات و راهنماهای بازبینی‌شده، یک‌جا. همه‌چیز اختیاری است.';
export const HUB_SECTION_URGENT_FA = 'کمک فوری';
export const HUB_SECTION_RECORDS_FA = 'آزمایش‌ها و واکسن‌ها';
export const HUB_SECTION_LEARN_FA = 'آموزش';
export const HUB_LEARN_SUB_FA = 'راهنماهای بازبینی‌شده. برای خواندنشان لازم نیست چیزی ثبت کنی.';
export const LEARN_EMPTY_TITLE_FA = 'راهنماها در حال بازبینی‌اند';
export const LEARN_EMPTY_TEXT_FA = 'این راهنماها پیش از انتشار توسط متخصص بازبینی می‌شوند و هنوز آماده‌ی نمایش نیستند.';
export const STATUS_LOADING_FA = 'در حال بارگذاری';
export const STATUS_FAILED_FA = 'نمایش داده نشد. باز کن و دوباره تلاش کن.';
export const CHECK_NOT_RECORDED_FA = 'ثبت نشده';
export const NOT_MEDICAL_ADVICE_FA = 'این اطلاعات آموزشی است و جای نظر پزشک یا ماما را نمی‌گیرد.';
export const NOT_CONTRACEPTION_FA =
  'تقویم یا پیش‌بینی چرخه‌ی ریتمو روش پیشگیری از بارداری نیست و روز «امن» را مشخص نمی‌کند.';
export const PRIVACY_NOTE_FA =
  'ثبت‌هایی که اینجا می‌کنی فقط برای خودت است: در اعلان‌ها و روی صفحه‌ی قفل نمی‌آید و با شریکت به اشتراک گذاشته نمی‌شود.';
export const TRACKING_NOT_PREVENTION_FA =
  'ثبت یک روش یا ساختن یادآور از بارداری جلوگیری نمی‌کند؛ اثربخشی به نوع روش و استفاده‌ی درست بستگی دارد.';
export const REMINDER_NOTE_FA =
  'یادآور فقط همان برنامه‌ای را به تو یادآوری می‌کند که خودت (یا پزشکت) تعیین کرده‌ای؛ ریتمو فاصله‌ی زمانی یا مقدار پیشنهاد نمی‌دهد.';
export const NO_CONTENT_YET_FA =
  'این راهنما پیش از انتشار توسط متخصص بازبینی می‌شود و هنوز آماده‌ی نمایش نیست. در این فاصله، اگر موضوع فوری است با داروخانه، پزشک یا مرکز بهداشت صحبت کن.';
export const CHECKS_NOTE_FA =
  'فقط تاریخ ثبت می‌شود، نه نتیجه. ریتمو از روی این تاریخ‌ها چیزی را تشخیص نمی‌دهد.';
export const SEXUAL_SYMPTOMS_NOTE_FA =
  'اگر نشانه‌ای نگرانت کرده، بدون اینکه ریتمو چیزی را نتیجه بگیرد، با پزشک یا ماما صحبت کن؛ نبودن نشانه هم یعنی نبودن عفونت نیست.';

/** Only used when the guide cannot be loaded (offline, or nothing approved yet). */
export const ESSENTIAL_SAFETY_FALLBACK: Array<{ slug: string; title: string; text: string }> = [
  {
    slug: 'emergency-contraception',
    title: 'اگر رابطه‌ی محافظت‌نشده داشتی',
    text: 'زمان مهم است. هرچه زودتر با داروخانه، پزشک یا مرکز بهداشت صحبت کن؛ ریتمو نمی‌تواند توصیه‌ی شخصی بدهد.',
  },
  {
    slug: 'missed-or-failed-method',
    title: 'اگر روش پیشگیری را فراموش کردی یا شکست خورد',
    text: 'دستور همان بسته یا نظر داروساز یا پزشک را ملاک قرار بده. اگر بعد از آن رابطه‌ی محافظت‌نشده داشتی، هرچه زودتر با داروخانه یا پزشک صحبت کن.',
  },
  {
    slug: 'sti-without-symptoms',
    title: 'نبودن نشانه یعنی نبودن عفونت نیست',
    text: 'بسیاری از عفونت‌های منتقل‌شونده‌ی جنسی نشانه ندارند. برای آزمایش با پزشک یا مرکز بهداشت صحبت کن.',
  },
];

/** Stable server codes to wording. The server never sends prose for errors. */
const ERROR_TEXT: Record<string, string> = {
  invalid: 'اطلاعاتی که وارد کردی درست نیست. دوباره بررسی کن.',
  unknown_method: 'این روش شناخته نشد.',
  unknown_kind: 'این نوع یادآور شناخته نشد.',
  unknown_type: 'این مورد شناخته نشد.',
  unknown_record: 'این روش پیدا نشد.',
  started_on_in_future: 'تاریخ شروع نمی‌تواند در آینده باشد.',
  stopped_on_in_future: 'تاریخ پایان نمی‌تواند در آینده باشد.',
  done_on_in_future: 'تاریخ انجام نمی‌تواند در آینده باشد.',
  started_on_too_old: 'این تاریخ خیلی قدیمی است.',
  stopped_on_too_old: 'این تاریخ خیلی قدیمی است.',
  done_on_too_old: 'این تاریخ خیلی قدیمی است.',
  stopped_before_started: 'تاریخ پایان باید همان روز شروع یا بعد از آن باشد.',
  overlaps_same_method: 'برای همین روش، بازه‌ی دیگری با این تاریخ‌ها ثبت شده است.',
  too_many_reminders: 'حداکثر ۶ یادآور فعال می‌توانی داشته باشی.',
  bad_interval: 'فاصله‌ی روزها باید بین ۱ تا ۳۶۵ باشد.',
  bad_offset: 'ساعت دستگاه درست خوانده نشد.',
  anchor_required: 'تاریخ شروع یادآور را انتخاب کن.',
  anchor_too_old: 'این تاریخ خیلی قدیمی است.',
  record_stopped: 'این روش متوقف شده و برایش یادآور ساخته نمی‌شود.',
  next_due_not_after: 'تاریخ بعدی باید بعد از تاریخ انجام باشد.',
  next_due_too_far: 'این تاریخ خیلی دور است.',
  not_found: 'این مورد دیگر وجود ندارد.',
};

export function errorCode(error: unknown): string | null {
  const code = (error as { response?: { data?: { code?: unknown } } })?.response?.data?.code;
  return typeof code === 'string' ? code : null;
}

export function errorMessageFor(error: unknown): string {
  const code = errorCode(error);
  if (code && ERROR_TEXT[code]) { return ERROR_TEXT[code]; }
  return extractErrorMessage(error);
}

export function isNotFound(error: unknown): boolean {
  return (error as { response?: { status?: number } })?.response?.status === 404;
}

export function describeReminder(r: Pick<ContraceptionReminder, 'kind' | 'time_local' | 'interval_days' | 'anchor_date'>): string {
  const at = `ساعت ${toFa(r.time_local)}`;
  if (r.kind === 'daily') { return `هر روز، ${at}`; }
  if (r.kind === 'every_n_days') {
    const from = r.anchor_date ? `، از ${faDateShort(r.anchor_date)}` : '';
    return `هر ${toFa(r.interval_days ?? 0)} روز${from}، ${at}`;
  }
  return `یک‌بار، ${r.anchor_date ? faDateShort(r.anchor_date) : ''}، ${at}`;
}

export function reviewLine(m: Pick<GuideMeta, 'reviewed_on' | 'reviewer_credential' | 'review_overdue'>): string {
  const parts: string[] = [];
  if (m.reviewed_on) {
    parts.push(`بازبینی‌شده${m.reviewer_credential ? ` توسط ${m.reviewer_credential}` : ''}، ${faDateShort(m.reviewed_on)}`);
  }
  if (m.review_overdue) { parts.push('زمان بازبینی بعدی گذشته است.'); }
  return parts.join(' ');
}

/** Persian and Arabic-Indic digits to Latin, so a Persian keyboard works. */
export function toLatinDigits(text: string): string {
  return text.replace(/[۰-۹]/g, (c) => String(c.charCodeAt(0) - 0x06f0)).replace(/[٠-٩]/g, (c) => String(c.charCodeAt(0) - 0x0660));
}

/** A whole number from user text, or null (empty, decimal or not a number). */
export function parseWhole(text: string): number | null {
  const t = toLatinDigits(text).trim();
  return /^\d{1,4}$/.test(t) ? Number(t) : null;
}

/** "21:30" -> {h, m}; null when it is not a valid 24h time. */
export function parseTime(text: string): { h: number; m: number } | null {
  const mt = /^(\d{1,2}):(\d{2})$/.exec(toLatinDigits(text).trim());
  if (!mt) { return null; }
  const h = Number(mt[1]);
  const m = Number(mt[2]);
  return h <= 23 && m <= 59 ? { h, m } : null;
}

export function formatTime(h: number, m: number): string {
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

/** The device's own UTC offset in minutes (what the server stores with a reminder). */
export function deviceUtcOffsetMinutes(now: Date = new Date()): number {
  return -now.getTimezoneOffset();
}

/** Essential-safety articles first, then the rest, keeping the server order. */
export function splitGuide(articles: GuideMeta[]) {
  return {
    essential: articles.filter((a) => a.is_essential_safety),
    byArea: (area: GuideArea) => articles.filter((a) => a.area === area && a.kind !== 'comparison' && !a.is_essential_safety),
    comparison: articles.find((a) => a.kind === 'comparison') ?? null,
  };
}

/** Typical-use figure as text: "۱۳ از ۱۰۰" (never "۱۳٪ مؤثر"). */
export function perHundred(value: number | null | undefined): string {
  if (value == null) { return 'نامشخص'; }
  return `${toFa(value)} از ۱۰۰`;
}

/** Every icon name the screens in this area ask for (checked against the glyph map by a test). */
export const GUIDE_ICON_NAMES = [
  'heart-pulse', 'shield-check-outline', 'book-open-variant', 'bell-outline', 'plus', 'delete-outline',
  'alert-circle-outline', 'information-outline', 'chevron-down', 'chevron-up', 'chevron-left',
  'calendar-check-outline', 'lock-outline', 'stethoscope', 'table', 'clipboard-text-outline', 'test-tube', 'needle',
  'creation', 'message-text-outline', 'target', 'filter-variant', 'heart-outline',
] as const;


// ── One-line status for the hub (what is set up, what is not) ─────────────────

export function methodStatusLine(active: Pick<ContraceptionRecord, 'method'>[]): string {
  if (active.length === 0) { return 'هنوز روشی ثبت نکرده‌ای'; }
  const first = METHOD_LABELS[active[0].method];
  return active.length === 1 ? first : `${first} و ${toFa(active.length - 1)} روش دیگر`;
}

export function reminderStatusLine(
  reminders: Pick<ContraceptionReminder, 'is_active' | 'paused'>[],
): string {
  if (reminders.length === 0) { return 'یادآوری نساخته‌ای'; }
  const on = reminders.filter((r) => r.is_active);
  if (on.length === 0) { return 'یادآورها خاموش‌اند'; }
  if (on.some((r) => r.paused)) { return 'یادآورها به‌خاطر بارداری متوقف‌اند'; }
  return `${toFa(on.length)} یادآور فعال`;
}

/** Newest record per check type; a type never recorded is simply absent. */
export function lastDoneByType(checks: SexualHealthCheck[]): Partial<Record<CheckType, SexualHealthCheck>> {
  const out: Partial<Record<CheckType, SexualHealthCheck>> = {};
  for (const c of checks) {
    const cur = out[c.check_type];
    if (!cur || c.done_on > cur.done_on) { out[c.check_type] = c; }
  }
  return out;
}

export function checksStatusLine(checks: SexualHealthCheck[], kind?: CheckKind): string {
  if (kind) { checks = checks.filter((c) => CHECK_GROUPS[kind].types.includes(c.check_type)); }
  if (checks.length === 0) { return 'چیزی ثبت نشده'; }
  const latest = checks.reduce((a, b) => (b.done_on > a.done_on ? b : a));
  const nextLine = nextRecordedDateLine(checks);
  return nextLine ? `آخرین ثبت: ${faDateShort(latest.done_on)} · ${nextLine}` : `آخرین ثبت: ${faDateShort(latest.done_on)}`;
}

/** Shows the user's own noted next date, if any, without wording a due/overdue state. */
export function nextRecordedDateLine(checks: SexualHealthCheck[]): string | null {
  const withNext = checks.filter((c): c is SexualHealthCheck & { next_due: string } => Boolean(c.next_due));
  if (withNext.length === 0) { return null; }
  const earliest = withNext.reduce((a, b) => (b.next_due < a.next_due ? b : a));
  return `تاریخ بعدی: ${faDateShort(earliest.next_due)}`;
}

// ── Care focus targets & couple conversation starters (both sides) ────────────

export type CareFocus = 'contraception' | 'intimacy' | 'checks' | 'planning';

export interface CareFocusMeta {
  key: CareFocus;
  label: string;
  subtitleOwner: string;
  subtitlePartner: string;
  ownerPrompts: Array<{ label: string; q: string }>;
  partnerPrompts: Array<{ label: string; q: string }>;
  knowledgeCategories: string[];
}

export const CARE_FOCUS_OPTIONS: CareFocusMeta[] = [
  {
    key: 'contraception',
    label: 'پیشگیری مطمئن',
    subtitleOwner: 'روش انتخابی‌ات را مدیریت کن، روش‌ها را مقایسه کن و هر سؤالی درباره پیشگیری داری بپرس.',
    subtitlePartner: 'روش‌های پیشگیری را بشناس و ببین چطور می‌توانی تصمیم و مسئولیت پیشگیری را با شریکت شریک شوی.',
    ownerPrompts: [
      { label: 'کدام روش مناسب‌تر است؟', q: 'روش‌های مختلف پیشگیری از بارداری چه فرقی با هم دارند و چطور انتخاب کنم؟' },
      { label: 'اثر قرص روی چرخه', q: 'روش‌های هورمونی پیشگیری چه اثری روی چرخه و خلق‌وخو دارند؟' },
      { label: 'بهداشت بعد از رابطه', q: 'بعد از رابطه جنسی چه نکات بهداشتی ساده مهم است؟' },
    ],
    partnerPrompts: [
      { label: 'سهم من در پیشگیری', q: 'من به‌عنوان پارتنر چطور می‌توانم در انتخاب و اجرای روش پیشگیری همراه شریکم باشم؟' },
      { label: 'مقایسه روش‌های پیشگیری', q: 'تفاوت کاندوم و بقیه روش‌های پیشگیری در اثربخشی و محافظت از عفونت چیست؟' },
      { label: 'گفت‌وگو درباره پیشگیری', q: 'چطور محترمانه و راحت با شریکم درباره انتخاب روش پیشگیری صحبت کنم؟' },
    ],
    knowledgeCategories: ['contraception', 'sexual_health'],
  },
  {
    key: 'intimacy',
    label: 'سلامت جنسی و صمیمیت',
    subtitleOwner: 'درباره میل جنسی، راحتی، درد هنگام رابطه و ارتباط آن با فازهای چرخه‌ات بدون خجالت بپرس.',
    subtitlePartner: 'تغییرات میل، راحتی و نیازهای شریکت در طول چرخه را بفهم تا صمیمیت آرام‌تر و محترمانه‌تر باشد.',
    ownerPrompts: [
      { label: 'تغییر میل در چرخه', q: 'چرا میل جنسی در روزهای مختلف چرخه تغییر می‌کند؟' },
      { label: 'درد یا خشکی در رابطه', q: 'درد یا خشکی هنگام رابطه جنسی چه دلایلی دارد و چیکار کنم؟' },
      { label: 'رابطه جنسی در پریود', q: 'آیا رابطه جنسی در دوران پریود ضرر دارد و چه نکاتی مهم است؟' },
    ],
    partnerPrompts: [
      { label: 'رابطه جنسی و چرخه', q: 'درباره رابطه جنسی در طول چرخه و روزهای پریود چه چیزهایی را باید بدانم؟' },
      { label: 'اگر هنگام رابطه درد دارد', q: 'اگر شریکم هنگام رابطه جنسی احساس درد یا ناراحتی داشت چطور برخورد کنیم؟' },
      { label: 'کاهش میل جنسی', q: 'چرا در بعضی روزهای چرخه میل جنسی تغییر می‌کند و چطور محترمانه برخورد کنم؟' },
    ],
    knowledgeCategories: ['sexual_health', 'contraception'],
  },
  {
    key: 'checks',
    label: 'چکاپ و واکسن',
    subtitleOwner: 'تاریخ آزمایش‌ها و واکسن‌هایت را خصوصی نگه دار و درباره آزمایش‌های سلامت جنسی آگاه بمان.',
    subtitlePartner: 'سلامت جنسی یک مراقبت دوطرفه است: تاریخ آزمایش‌ها و واکسن‌های خودت را هم خصوصی ثبت کن.',
    ownerPrompts: [
      { label: 'چه آزمایش‌هایی مهم است؟', q: 'برای چکاپ سلامت جنسی چه آزمایش‌ها و واکسن‌هایی مطرح است؟' },
      { label: 'عفونت بدون نشانه', q: 'آیا ممکن است عفونت جنسی بدون نشانه وجود داشته باشد؟' },
      { label: 'علائم هشدار بعد از رابطه', q: 'چه علائمی بعد از رابطه جنسی نیاز به مراجعه به پزشک یا ماما دارد؟' },
    ],
    partnerPrompts: [
      { label: 'چکاپ سلامت جنسی من', q: 'من به‌عنوان پارتنر درباره آزمایش‌های سلامت جنسی و واکسن HPV چه چیزی باید بدانم؟' },
      { label: 'گفت‌وگو درباره آزمایش', q: 'چطور بدون ایجاد حساسیت با شریکم درباره انجام آزمایش‌های سلامت جنسی حرف بزنم؟' },
      { label: 'بهداشت و پیشگیری از عفونت', q: 'چطور می‌توانیم خطر عفونت‌های ادراری و جنسی را در رابطه کمتر کنیم؟' },
    ],
    knowledgeCategories: ['sexual_health', 'contraception'],
  },
  {
    key: 'planning',
    label: 'آمادگی برای بارداری',
    subtitleOwner: 'درباره پنجره باروری، چکاپ پیش از بارداری و نکات علمی آمادگی بدن آگاه شو.',
    subtitlePartner: 'ببین در مسیر آمادگی برای بارداری چطور می‌توانی از نظر عملی و عاطفی همراه شریکت باشی.',
    ownerPrompts: [
      { label: 'پنجره باروری و تخمک‌گذاری', q: 'پنجره باروری و تخمک‌گذاری چطور کار می‌کند و کی احتمال بارداری بیشتر است؟' },
      { label: 'آمادگی پیش از بارداری', q: 'قبل از اقدام برای بارداری چه چکاپ‌ها و مراقبت‌هایی مهم است؟' },
      { label: 'نقش خواب و استرس', q: 'خواب، تغذیه و استرس چه اثری روی چرخه و آمادگی بارداری دارند؟' },
    ],
    partnerPrompts: [
      { label: 'همراهی پیش از بارداری', q: 'در مسیر آمادگی برای بارداری من به‌عنوان پارتنر چه کارهایی می‌توانم انجام بدهم؟' },
      { label: 'فهم پنجره باروری', q: 'تخمک‌گذاری و پنجره باروری چیست و چطور بدون فشار و استرس با آن برخورد کنیم؟' },
      { label: 'حمایت عاطفی در این مسیر', q: 'چطور در دوران اقدام برای بارداری فشار روانی را کمتر کنیم و کنار هم باشیم؟' },
    ],
    knowledgeCategories: ['fertility', 'pregnancy_prep', 'sexual_health'],
  },
];

export const COUPLE_CARE_STARTERS: Array<{ id: string; title: string; message: string }> = [
  {
    id: 'method_choice',
    title: 'انتخاب مشترک روش پیشگیری',
    message: 'دوست دارم در یک وقت آرام درباره روش پیشگیری که برای هر دومون راحت‌تر و مطمئن‌تر است با هم حرف بزنیم.',
  },
  {
    id: 'comfort_boundaries',
    title: 'راحتی و صمیمیت بدون فشار',
    message: 'راحتی و حس خوب تو برایم خیلی مهم است؛ هر وقت چیزی برایت راحت یا ناراحت بود، خیلی راحت به من بگو.',
  },
  {
    id: 'mutual_checkup',
    title: 'چکاپ و مراقبت دوطرفه',
    message: 'برای مراقبت از سلامت هر دومون، موافقی درباره چکاپ یا آزمایش‌های دوره‌ای سلامت جنسی با هم برنامه‌ریزی کنیم؟',
  },
];

export type MethodFilterKey = 'all' | 'non_hormonal' | 'sti' | 'long_acting' | 'no_provider';

export const METHOD_FILTERS: Array<{ key: MethodFilterKey; label: string }> = [
  { key: 'all', label: 'همه روش‌ها' },
  { key: 'non_hormonal', label: 'بدون هورمون' },
  { key: 'sti', label: 'محافظت از عفونت' },
  { key: 'long_acting', label: 'بلندمدت' },
  { key: 'no_provider', label: 'بدون نیاز به مراجعه' },
];

export function filterMethods<T extends { group: string; reduces_sti_risk: boolean; provider_needed: boolean }>(
  methods: T[],
  filter: MethodFilterKey,
): T[] {
  if (filter === 'all') { return methods; }
  if (filter === 'non_hormonal') { return methods.filter((m) => !m.group.includes('hormonal')); }
  if (filter === 'sti') { return methods.filter((m) => m.reduces_sti_risk); }
  if (filter === 'long_acting') { return methods.filter((m) => m.group.startsWith('long_acting') || m.group === 'permanent'); }
  return methods.filter((m) => !m.provider_needed);
}
