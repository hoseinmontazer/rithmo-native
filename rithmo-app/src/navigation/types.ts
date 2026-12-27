import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { QuickLogFocus } from '@screens/wellness/quickLogFocus';
import type { BottomTabScreenProps } from '@react-navigation/bottom-tabs';
import type { Insight } from '@types/intelligence.types';
import type { PartnerGuideSection } from '@screens/home/partnerGuideContent';

// ── Auth Stack ────────────────────────────────────────────────────────────────
export type AuthStackParamList = {
  Login: undefined;
  Register: undefined;
  ForgotPassword: undefined;
  ResetPasswordConfirm: { uid: string; token: string };
  ActivateAccount: { uid: string; token: string };
};

// ── Main Tab Navigator ────────────────────────────────────────────────────────
export type MainTabParamList = {
  HomeTab:         undefined;
  CycleTab:        undefined;
  LogTab:          undefined;
  InsightsTab:     undefined;
  HealthTab:       undefined;
  ProfileTab:      undefined;
};

// ── Health Stack (Contraception & Sexual Health) ─────────────────────────────
// A first-class area, its own tab. Education is public and free; the two record
// screens are PRIVATE to the signed-in user. Every route here is listed in
// analytics/sensitiveRoutes.ts.
export type HealthStackParamList = {
  HealthGuide:     undefined;
  GuideArticle:    { slug: string };
  MethodCompare:   undefined;
  // `intent` lets the hub open the add-method or add-reminder form directly.
  MyContraception: { intent?: 'add_method' | 'add_reminder' } | undefined;
  // `kind` narrows the one checks screen to tests or to vaccines.
  HealthChecks:    { kind?: 'tests' | 'vaccines' } | undefined;
};

// ── Home Stack ────────────────────────────────────────────────────────────────
export type HomeStackParamList = {
  Home:            undefined;
  Notifications:   undefined;
  // Owner-only. The insight is passed as-is — it's already the exact object
  // TodayView/InsightListView returned, and re-fetching it by key would be a
  // duplicate call for data the caller already has in hand. There is no
  // partner-reachable route to this screen: PartnerHomeScreen renders no
  // trigger that navigates here, and the underlying data itself requires an
  // owner-authenticated request server-side regardless.
  InsightDetail:   { insight: Insight };
  // Living Health Knowledge Layer — fetches its own detail (body/evidence
  // aren't already client-side, unlike InsightDetail's insight object),
  // so only the id is passed.
  KnowledgeDetail: { itemId: number };
  // Partner Guide (راهنمای همراهی): static, reviewed content that reads nothing
  // about the owner. Reached only from PartnerHomeScreen's guide card; it has
  // no owner-data dependency, so it is safe for any role to open.
  PartnerGuide:    { section: PartnerGuideSection };
  // Partner Ask Rithmo: partner-safe Q&A over consent-filtered support context
  // (DEC-007) and curated knowledge (DEC-011). Backend enforces role & consent.
  PartnerAskRithmo: { initialQuestion?: string } | undefined;
  // My medications: the user's own medicines and supplements, for both roles
  // (a partner has no LogTab). Reads only the signed-in user's records.
  Medications:     undefined;
};

// ── Cycle Stack ───────────────────────────────────────────────────────────────
export type CycleStackParamList = {
  CycleTracker:    undefined;
  EditPeriod:      { periodId: number };
  LogPeriod:       { startDate?: string } | undefined;
  CycleAnalysis:   undefined;
};

// ── Wellness / Log Stack ──────────────────────────────────────────────────────
export type WellnessStackParamList = {
  // `initialCategory` is the section Home's quick check-in chip opens (see
  // screens/wellness/quickLogFocus.ts); absent means the top of the form.
  QuickLog:          { logId?: number; initialCategory?: QuickLogFocus };
  WellnessDashboard: undefined;
  LogWellness:       { logId?: number };   // legacy full-form (keep for backward compat)
  Medications:       undefined;
  // Today 2.1 Phase D — the adaptive one-question-at-a-time check-in.
  // Always operates on today (server-authoritative) — no params.
  AdaptiveCheckIn:   undefined;
};

// ── Insights Stack ────────────────────────────────────────────────────────────
export type InsightsStackParamList = {
  InsightsHome:      undefined;
  // P0.10 — the consolidated Personal Health Intelligence home. Free to
  // open; only its genuinely Premium-only cards self-gate individually
  // (see docs/DECISIONS.md DEC-005).
  PremiumDashboard:  undefined;
  // P0.7 — question answering over the user's own tracked data. Free;
  // deeper analysis on a given answer is gated per-response by the
  // backend (premium_required), reached from PremiumDashboard.
  AskRithmo:         { initialQuestion?: string } | undefined;
  // P0.8 — the doctor conversation-prep report. Free; the deterministic
  // facts always render, the cross-cycle depth self-gates per DEC-005.
  DoctorHealthReport: undefined;
  DeepInsights:      undefined;
  // Owner-only by construction: InsightsTab is never mounted for a partner
  // role at all (see MainNavigator's `{!isPartner && ...}` gate), so this
  // route inherits that same guarantee without any privacy code of its own.
  LearningTimeline:  undefined;
  // Living Health Knowledge Layer's "امروز / این هفته / ذخیره‌شده‌ها"
  // timeline — sibling to LearningTimeline, same nesting precedent.
  KnowledgeHistory:  undefined;
};

// ── Profile Stack ─────────────────────────────────────────────────────────────
export type ProfileStackParamList = {
  Profile:         undefined;
  EditProfile:     undefined;
  PartnerManage:   undefined;
  PartnerMessages: undefined;
  Settings:        undefined;
  ChangePassword:  undefined;
  DeleteAccount:   undefined;
  Support:         undefined;
  ReproductiveGoal: undefined;                // optional, owner-only; reached only from Profile
  Feedback:        undefined;                 // optional product feedback; no Premium needed
  Upgrade:         { featureName?: string };  // paywall — featureName shown in headline
  Pregnancy:       undefined;                 // premium-gated; shows setup or status internally
  TTC:             undefined;                 // premium-gated; shows setup or status internally (P1.4.1)
  // Zibal's in-app payment page (WebView) — see subscriptions/zibal.py
  // and Phase 3's request/callback contract on the backend.
  ZibalPayment:    { paymentUrl: string };
};

// ── Messages Stack ────────────────────────────────────────────────────────────
export type MessagesStackParamList = {
  MessagesList: undefined;
  /** `prefill` is an editable DRAFT for the message box - never auto-sent. */
  Conversation: { partnerId: string; partnerName: string; prefill?: string };
};

// ── Onboarding Stack ──────────────────────────────────────────────────────────
export type OnboardingStackParamList = {
  Onboarding: undefined;
};

// ── Screen prop helpers ───────────────────────────────────────────────────────
export type AuthScreenProps<T extends keyof AuthStackParamList> =
  NativeStackScreenProps<AuthStackParamList, T>;

export type HomeScreenProps<T extends keyof HomeStackParamList> =
  NativeStackScreenProps<HomeStackParamList, T>;

export type CycleScreenProps<T extends keyof CycleStackParamList> =
  NativeStackScreenProps<CycleStackParamList, T>;

export type WellnessScreenProps<T extends keyof WellnessStackParamList> =
  NativeStackScreenProps<WellnessStackParamList, T>;

export type InsightsScreenProps<T extends keyof InsightsStackParamList> =
  NativeStackScreenProps<InsightsStackParamList, T>;

export type ProfileScreenProps<T extends keyof ProfileStackParamList> =
  NativeStackScreenProps<ProfileStackParamList, T>;

export type MainTabScreenProps<T extends keyof MainTabParamList> =
  BottomTabScreenProps<MainTabParamList, T>;

export type MessagesScreenProps<T extends keyof MessagesStackParamList> =
  NativeStackScreenProps<MessagesStackParamList, T>;
