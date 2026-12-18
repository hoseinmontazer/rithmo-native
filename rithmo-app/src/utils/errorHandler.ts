import type { ApiError, TypedAxiosError } from '@types/api.types';
import { toFa } from '@utils/persian';

/**
 * Turn an error into something a Persian-speaking user can act on.
 *
 * This used to fall through to `axiosError.message` and, failing that, to an
 * English sentence. Both reach the user: a failed login surfaced the literal
 * string «No refresh token available» inside an otherwise Persian alert, and
 * a dropped connection surfaced «Network Error». Neither means anything to
 * the person reading it, and both break the rule that no raw English reaches
 * the UI.
 *
 * The rule here is the same transformation boundary the rest of the app
 * uses: recognise the condition, then say something Persian about it. An
 * unrecognised error becomes a generic Persian message rather than leaking
 * whatever the exception happened to carry.
 */

/**
 * Technical strings that can reach this function, mapped to what the user
 * actually needs to know. Matched case-insensitively as substrings because
 * the exact wording comes from axios, our own interceptor, and DRF.
 */
const KNOWN_MESSAGES: Array<[RegExp, string]> = [
  // Our own refresh interceptor, when the stored session is gone.
  [/no refresh token/i, 'نشستِ قبلی معتبر نیست. دوباره وارد شو.'],
  [/token .*(not valid|invalid|expired)/i, 'نشستت منقضی شده. دوباره وارد شو.'],
  // djoser / simplejwt credential failures.
  [/no active account/i, 'نام کاربری یا رمز عبور درست نیست.'],
  [/unable to log in|invalid credentials/i, 'نام کاربری یا رمز عبور درست نیست.'],
  // Django / DRF registration & account validation messages (never swallow into generic).
  [/user with that username already exists/i, 'این نام کاربری قبلاً انتخاب شده است. نام دیگری امتحان کن.'],
  [/enter a valid username/i, 'نام کاربری نباید فاصله داشته باشد (فقط حروف، عدد و _ . - مجاز است).'],
  [/enter a valid email/i, 'فرمت ایمیل درست نیست.'],
  [/password is too common/i, 'این رمز عبور خیلی رایج است. رمز متفاوت‌تری انتخاب کن.'],
  [/password is entirely numeric/i, 'رمز عبور نباید فقط عدد باشد؛ حداقل یک حرف هم اضافه کن.'],
  [/password is too similar/i, 'رمز عبور خیلی شبیه نام کاربری یا ایمیلت است. رمز دیگری انتخاب کن.'],
  [/password is too short|at least 8 characters/i, 'رمز عبور باید حداقل ۸ کاراکتر باشد.'],
  [/password fields didn't match|passwords don't match/i, 'رمز عبور و تکرار آن یکسان نیستند.'],
  [/invalid password/i, 'رمز عبور فعلی درست نیست.'],
  [/this field may not be blank|this field is required/i, 'لطفاً همه‌ی فیلدهای الزامی را پر کن.'],
  [/not found/i, 'موردی پیدا نشد.'],
  // Transport-level.
  [/network error/i, 'اتصال اینترنت برقرار نیست.'],
  [/timeout/i, 'پاسخی دریافت نشد. دوباره تلاش کن.'],
  [/aborted|canceled/i, 'درخواست نیمه‌کاره ماند. دوباره تلاش کن.'],
];

const GENERIC = 'مشکلی پیش آمد. دوباره تلاش کن.';
const GENERIC_SERVER = 'سرور الان پاسخ نمی‌دهد. چند لحظه بعد دوباره تلاش کن.';

/** True when a string is predominantly Latin — i.e. not fit to show. */
function isLatin(text: string): boolean {
  return /[A-Za-z]/.test(text) && !/[؀-ۿ]/.test(text);
}

function translate(raw: string): string {
  for (const [pattern, message] of KNOWN_MESSAGES) {
    if (pattern.test(raw)) { return message; }
  }
  // A server message already in Persian is the most specific thing we have,
  // so pass it through. Anything Latin is a developer string.
  return isLatin(raw) ? GENERIC : raw;
}

/** "حدود ۳۰ ثانیه" / "حدود ۵ دقیقه" / "حدود یک ساعت" — a natural-language
 * rounding of a Retry-After duration, never a literal second count for
 * anything past a minute (nobody reads "بعد از ۳۶۰۰ ثانیه صبر کن" as
 * "an hour"). */
function formatWaitDuration(seconds: number): string {
  if (seconds < 60) {
    return `حدود ${toFa(Math.max(1, Math.round(seconds)))} ثانیه`;
  }
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) {
    return `حدود ${toFa(minutes)} دقیقه`;
  }
  const hours = Math.round(seconds / 3600);
  return hours <= 1 ? 'حدود یک ساعت' : `حدود ${toFa(hours)} ساعت`;
}

/**
 * HTTP 429 (DRF's ScopedRateThrottle) is a distinct, non-error condition —
 * the user did nothing wrong, they just need to wait. It must never reach
 * the generic "مشکلی پیش آمد" path: DRF's own detail string ("Request was
 * throttled. Expected available in N seconds.") is English, so the normal
 * isLatin() fallback below would otherwise swallow it into the same
 * generic message a real failure gets, which is exactly the bug this
 * exists to fix. DRF sets a real `Retry-After` header (see
 * rest_framework.views.exception_handler) whenever the throttle knows how
 * long is left — used when present, never guessed when it is not.
 */
function rateLimitMessage(axiosError: TypedAxiosError): string {
  const retryAfterHeader = axiosError.response?.headers?.['retry-after'];
  const seconds = retryAfterHeader !== undefined ? Number(retryAfterHeader) : NaN;
  if (Number.isFinite(seconds) && seconds > 0) {
    return `درخواست‌های زیادی ارسال شده. ${formatWaitDuration(seconds)} صبر کن و دوباره امتحان کن.`;
  }
  return 'درخواست‌های زیادی ارسال شده. چند لحظه صبر کن و دوباره امتحان کن.';
}

/** True for HTTP 429 — callers use this to skip automatic retry logic and
 * to route to the dedicated rate-limit UI treatment rather than a plain
 * error toast. */
export function isRateLimitedError(error: unknown): boolean {
  return (error as TypedAxiosError)?.response?.status === 429;
}

export function extractErrorMessage(error: unknown): string {
  const axiosError = error as TypedAxiosError;

  if (axiosError?.response?.status === 429) {
    return rateLimitMessage(axiosError);
  }

  if (axiosError?.response?.data) {
    // A proxy/gateway error page (502/504 from nginx) arrives as an HTML
    // string, not JSON. Iterating it as an object yields its first
    // CHARACTER ("<") as the "field", which is what used to reach the user.
    // Any non-object body gets the generic Persian message; the caller keeps
    // its own retry affordance.
    if (typeof axiosError.response.data !== 'object') { return GENERIC_SERVER; }
    const data = axiosError.response.data as ApiError;

    if (data.detail) { return translate(String(data.detail)); }
    if (data.non_field_errors?.length) {
      return translate(String(data.non_field_errors[0]));
    }

    // First field-level error. The field NAME is a developer identifier, so
    // it is never shown — only the message it carries.
    const firstField = Object.keys(data).find(
      (k) => k !== 'detail' && k !== 'non_field_errors',
    );
    if (firstField) {
      const fieldError = (data as Record<string, unknown>)[firstField];
      if (Array.isArray(fieldError) && fieldError.length) {
        return translate(String(fieldError[0]));
      }
      if (typeof fieldError === 'string') { return translate(fieldError); }
    }
  }

  if (axiosError?.message) { return translate(axiosError.message); }
  return GENERIC;
}

export function isUnauthorizedError(error: unknown): boolean {
  return (error as TypedAxiosError)?.response?.status === 401;
}

export function isNetworkError(error: unknown): boolean {
  const axiosError = error as TypedAxiosError;
  return !axiosError?.response && !!axiosError?.message;
}
