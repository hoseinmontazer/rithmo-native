/**
 * API base URL.
 * Both dev and production point to the live Rithmo API.
 *
 * LOCAL_BACKEND_OVERRIDE exists only for device verification against a
 * local/throwaway backend (e.g. `adb reverse` + a server on 127.0.0.1) —
 * every prior device-verification pass had to hand-edit DEV_API_URL's
 * string value directly and remember to revert it, which is exactly the
 * kind of change a `git diff` easily misses. Editing this ONE named
 * constant instead makes the change obvious and greppable, and never
 * touches PROD_API_URL or affects a release build at all: __DEV__ is
 * false there, so DEV_API_URL (and this override) is never even read —
 * see src/__tests__/config.test.ts, which fails CI if this is left set.
 *
 * Usage: temporarily set this to e.g. 'http://127.0.0.1:8000', verify,
 * then set it back to null before committing.
 */
const LOCAL_BACKEND_OVERRIDE: string | null = null;

const DEV_API_URL = LOCAL_BACKEND_OVERRIDE || 'https://api.rithmo.ir';
const PROD_API_URL = 'https://api.rithmo.ir';

export const API_BASE_URL = __DEV__ ? DEV_API_URL : PROD_API_URL;

export const API_TIMEOUT_MS = 15_000;

export const API_ENDPOINTS = {
  // Auth
  AUTH_LOGIN: '/api/auth/jwt/create/',
  AUTH_REFRESH: '/api/auth/jwt/refresh/',
  AUTH_VERIFY: '/api/auth/jwt/verify/',
  AUTH_REGISTER: '/api/auth/users/',
  AUTH_ACTIVATE: '/api/auth/users/activation/',
  AUTH_ME: '/api/auth/users/me/',
  AUTH_SET_PASSWORD: '/api/auth/users/set_password/',
  AUTH_RESET_PASSWORD: '/api/auth/users/reset_password/',
  AUTH_RESET_PASSWORD_CONFIRM: '/api/auth/users/reset_password_confirm/',

  // Profile
  USER_PROFILE: '/api/user/profile/',
  USER_INVITATION: '/api/user/invitation/',
  USER_PARTNER_REMOVE: '/api/user/partner/remove/',
  USER_PARTNER_SELF_REVOKE: '/api/user/partner/self-revoke/',
  USER_SHARE_SETTINGS: '/api/user/share-settings/',

  // Periods
  PERIODS: '/api/periods/',
  PERIODS_UPDATE_LATEST: '/api/periods/update/',
  PERIODS_CYCLE_ANALYSIS: '/api/periods/cycle_analysis/',
  PERIODS_CYCLE_INSIGHTS: '/api/periods/cycle_insights/',
  PERIODS_WELLNESS_CORRELATION: '/api/periods/wellness_correlation/',
  PERIODS_SYMPTOM_PATTERNS: '/api/periods/symptom_patterns/',

  // Analytics (newer endpoints)
  ANALYTICS_CYCLE: '/api/analytics/cycle/',

  // Personal intelligence — the server-side pattern/guidance engine.
  // Insights and recommendations are computed there, not on the device,
  // so the phone, notifications and the partner view can never disagree
  // about what the user's data says.
  INTELLIGENCE_TODAY: '/api/intelligence/today/',
  INTELLIGENCE_INSIGHTS: '/api/intelligence/insights/',
  INTELLIGENCE_INSIGHT_DISMISS: '/api/intelligence/insights/',
  INTELLIGENCE_ACTIONS: '/api/intelligence/actions/',
  INTELLIGENCE_CHECKIN: '/api/intelligence/checkin/',
  INTELLIGENCE_PROGRESS: '/api/intelligence/progress/',
  // Premium — see intelligence/domain/forecast.py / monthly_review_payload().
  INTELLIGENCE_FORECAST: '/api/intelligence/forecast/',
  INTELLIGENCE_REVIEW_MONTHLY: '/api/intelligence/review/monthly/',
  INTELLIGENCE_DOCTOR_REPORT: '/api/intelligence/doctor-report/',
  // P1.1 — see intelligence/domain/fertility.py / fertile_window_payload().
  INTELLIGENCE_FERTILE_WINDOW: '/api/intelligence/fertile-window/',
  // P1.2 — see intelligence/services.py's health_change_payload(). A
  // curated digest over the same deviation/phase/recurrence/symptom
  // insights the free INTELLIGENCE_INSIGHTS feed already computes.
  INTELLIGENCE_HEALTH_CHANGES: '/api/intelligence/health-changes/',
  // P1.3 — see intelligence/services.py's pregnancy_timeline_payload().
  // Reframes cycle_tracker's existing PREGNANCY/PREGNANCY_END data as a
  // small deterministic timeline; does not replace those endpoints.
  INTELLIGENCE_PREGNANCY: '/api/intelligence/pregnancy/',
  // P1.4.1 — see intelligence/services.py's ttc_status_payload(). Reuses
  // fertile_window_payload() and the existing cycle-analysis engine
  // unchanged; adds only the user's own TTC status/start date.
  INTELLIGENCE_TTC: '/api/intelligence/ttc/',
  INTELLIGENCE_PARTNER_TODAY: '/api/intelligence/partner/today/',
  INTELLIGENCE_PARTNER_ACTION: '/api/intelligence/partner/action/',
  // Partner 2.0 P3 - the owner's one small receipt and reactions.
  INTELLIGENCE_SUPPORT_RECEIPT: '/api/intelligence/support/receipt/',
  // Today 2.1 Phase B/D — the adaptive daily check-in session. Deliberately
  // separate from INTELLIGENCE_CHECKIN above, which is the older, unrelated
  // single-question CheckIn nudge (intelligence.CheckIn) — see
  // docs/features/today-2.1-design.md Decision 1.
  CHECKIN_SESSION_TODAY: '/api/intelligence/checkin-session/today/',
  CHECKIN_SESSION_ANSWER: '/api/intelligence/checkin-session/answer/',

  // Ovulation — nested under analytics/, not a top-level router (there was
  // never a bare "/api/ovulation/" route; this pointed at a 404).
  OVULATION: '/api/analytics/ovulation/',

  // Wellness
  WELLNESS: '/api/wellness/',
  WELLNESS_ANALYTICS: '/api/wellness/analytics/',
  WELLNESS_STREAKS: '/api/wellness/streaks/',
  WELLNESS_TODAY: '/api/wellness/today/',
  WELLNESS_WEEKLY_SUMMARY: '/api/wellness/weekly-summary/',

  // Today 2.0 — contextual events (illness/medication/... tags, optional
  // short note). Independent of /wellness/: multiple entries per day.
  CONTEXT_ENTRIES: '/api/context-entries/',

  // Notifications
  NOTIFICATIONS: '/api/notifications/notifications/',
  NOTIFICATIONS_UNREAD: '/api/notifications/notifications/unread/',
  NOTIFICATIONS_MARK_ALL_READ: '/api/notifications/notifications/mark_all_read/',
  NOTIFICATIONS_PREFERENCES: '/api/notifications/preferences/',
  NOTIFICATIONS_PREFERENCES_UPDATE: '/api/notifications/preferences/update_preferences/',
  PUSH_TOKENS: '/api/notifications/push-tokens/',
  GENERATE_NOTIFICATIONS: '/api/generate-notifications/',

  // Messages
  MESSAGES: '/api/notifications/messages/',
  MESSAGES_CONVERSATION: '/api/notifications/messages/conversation/',
  MESSAGES_UNREAD: '/api/notifications/messages/unread/',

  // AI
  AI_SUGGESTIONS: '/api/ai/suggestions/',
  AI_SUGGESTION_HISTORY: '/api/ai/suggestion-history/',
  AI_MODEL_STATUS: '/api/ai/model-status/',
  AI_DEBUG_SUGGESTIONS: '/api/ai/debug-suggestions/',
  AI_FEEDBACK: '/api/ai/feedback/',

  // Dashboard
  DASHBOARD_CORRELATIONS: '/api/dashboard/correlations/',
  DASHBOARD_COMPARISON: '/api/dashboard/comparison/',

  // Medications
  MEDICATION_TYPES: '/api/medications/types/',
  MEDICATION_DRUGS: '/api/medications/drugs/',
  MEDICATION_DRUG_SEARCH: '/api/medications/drugs/search/',
  USER_MEDICATIONS: '/api/medications/my-medications/',
  USER_MEDICATIONS_TODAY: '/api/medications/my-medications/today/',
  MEDICATION_LOGS: '/api/medications/logs/',
  MEDICATION_REMINDERS: '/api/medications/reminders/',
  // Subscriptions
  SUBSCRIPTION_STATUS: '/api/subscriptions/status/',
  SUBSCRIPTION_PLANS:  '/api/subscriptions/plans/',
  STRIPE_WEBHOOK:      '/api/subscriptions/webhook/',
  SUBSCRIPTION_BAZAAR_VERIFY: '/api/subscriptions/bazaar/verify/',
  SUBSCRIPTION_BAZAAR_DISCOUNT_TOKEN: '/api/subscriptions/bazaar/discount-token/',
  SUBSCRIPTION_ZIBAL_PLANS:   '/api/subscriptions/zibal/plans/',
  SUBSCRIPTION_ZIBAL_REQUEST: '/api/subscriptions/zibal/request/',

  // Living Health Knowledge Layer
  KNOWLEDGE_BASE:    '/api/knowledge/',
  KNOWLEDGE_TODAY:   '/api/knowledge/today/',
  KNOWLEDGE_CARE:    '/api/knowledge/care/',
  KNOWLEDGE_HISTORY: '/api/knowledge/history/',

  // Pregnancy (premium)
  PREGNANCY:     '/api/pregnancy/',
  PREGNANCY_END: '/api/pregnancy/end/',

  // AI Daily Reflection (premium) — backend-owned Qwen pipeline; the app
  // never talks to the AI provider directly.
  AI_DAILY_REFLECTION: '/api/ai/daily-reflection/',
  AI_PARTNER_REFLECTION: '/api/ai/partner-reflection/',
  AI_CYCLE_CHANGE_REVIEW: '/api/ai/cycle-change-review/',
  AI_WEEKLY_REVIEW: '/api/ai/weekly-review/',
  AI_MONTHLY_REVIEW: '/api/ai/monthly-review/',
  AI_ASK_RITHMO: '/api/ai/ask-rithmo/',
  AI_DOCTOR_REPORT: '/api/ai/doctor-report/',
  // Today 2.0 AI Feedback — free for every user (quota-limited, not
  // premium-gated); distinct from the unrelated legacy AI_FEEDBACK above.
  AI_TODAY_FEEDBACK: '/api/ai/today-feedback/',

  // Support (user-facing tickets; internal notes are server-side only)
  SUPPORT_TICKETS: '/api/support/tickets/',
  // Optional in-app product feedback (creates a support ticket server-side).
  SUPPORT_FEEDBACK: '/api/support/feedback/',

  // Optional reproductive goal. Owner-only and deliberately NOT part of
  // /api/user/profile/ - it has its own endpoint and its own query key so it
  // never rides along in a generic profile cache or payload.
  REPRODUCTIVE_GOAL: '/api/user/reproductive-goal/',

  // Reviewed contraception / sexual-health education. Anonymous and read-only
  // on the server; nothing about what is read is stored.
  HEALTH_GUIDE: '/api/health-guide/',
  HEALTH_GUIDE_METHODS: '/api/health-guide/methods/',

  // PRIVATE records (owner only, never shared, never part of /user/profile/):
  // the method the user uses, reminders they set themselves, and the dates of
  // sexual-health checks. Own endpoints and own query keys.
  CONTRACEPTION_SUMMARY: '/api/contraception/summary/',
  CONTRACEPTION_RECORDS: '/api/contraception/records/',
  CONTRACEPTION_REMINDERS: '/api/contraception/reminders/',
  SEXUAL_HEALTH_CHECKS: '/api/sexual-health/checks/',
} as const;

export const KEYCHAIN_SERVICE = 'com.rithmo.auth';
export const QUERY_STALE_TIME_MS = 5 * 60 * 1000; // 5 minutes
export const QUERY_CACHE_TIME_MS = 10 * 60 * 1000; // 10 minutes

/**
 * Cafe Bazaar in-app billing (Poolakey).
 *
 * Cafe Bazaar's publishing rules require any subscription or digital
 * content unlocked inside the app to go through Bazaar's own in-app
 * billing — not Stripe, not a link to an external checkout page. This
 * only applies when the app was installed from Bazaar (see
 * `isBazaarInstall` in `@utils/store`); everywhere else (direct APK,
 * future iOS) the existing Stripe checkout flow is used.
 *
 * The RSA public key below is the *public* verification key from the
 * Bazaar Developer Panel (App → In-app Billing) — safe to ship in the
 * app, same as it would be for Google Play Billing. It is only used for
 * the SDK's optional local signature check; purchases are still verified
 * server-side against Bazaar's REST API before granting premium access.
 */
export const CAFEBAZAAR_PACKAGE_NAME = 'com.farsitel.bazaar';

export const CAFEBAZAAR_RSA_PUBLIC_KEY =
  'MIHNMA0GCSqGSIb3DQEBAQUAA4G7ADCBtwKBrwDyfbBUdi2AIPVw9VrZ2lYwJXywjnklz2rmuidtgEBq2534zbLldiF6h3qeUm/4eqtaKssyb87bkeVLPK6BtZxwqqB5zoG9cDB1EwFKq38bgf48ZeW35fVKCVB2x/7Kk9nEAU0Uj1L/vDNofoT0ph6Ysv4VT0MYnoDku3aQNg4FYjOu4bhPNLbCV7zxzXYjDL3X/erjvBdaPsFfF/FKoRi+hFRgRY1nSXlGXtZ3b3UCAwEAAQ==';

// The real, admin-managed plan catalog now lives on the backend
// (subscriptions.models.Plan, edited at /ops/plans/ — see
// SUBSCRIPTION_PLANS above) so a new or retired SKU never needs a
// mobile release. This is only the OFFLINE FALLBACK the app falls back
// to if that fetch fails — it should track whatever the two original,
// always-expected-to-exist plans are, not every plan an admin might add.
export const DEFAULT_BAZAAR_PLANS = [
  { plan: 'monthly',   sku: 'rithmo_premium_monthly', label_fa: 'ماهانه' },
  { plan: 'quarterly', sku: 'rithmo_premium_3month',  label_fa: 'سه‌ماهه' },
] as const;
