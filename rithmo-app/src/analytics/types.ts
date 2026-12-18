/**
 * The client half of the product-event contract.
 *
 * Mirrors `analytics/events.py` on the server. The server is the enforcing
 * side — it allowlists names and filters property keys — but the types here
 * make the correct call the easy one, so a developer has to work at it to
 * send something that will be stripped.
 *
 * The rule these types encode: **analytics records behaviour, never a
 * measurement of the user's body.** There is no permitted property anywhere
 * below for mood, energy, pain, sleep, symptoms, notes, cycle length or
 * dates. If a new event needs one of those to be useful, the event is
 * wrong — not the contract.
 */

export type EventName =
  | 'app_opened'
  | 'screen_viewed'
  | 'auth_register_started'
  | 'auth_register_succeeded'
  | 'auth_register_failed'
  | 'auth_login_succeeded'
  | 'auth_login_failed'
  | 'onboarding_started'
  | 'onboarding_step_viewed'
  | 'onboarding_completed'
  | 'ask_rithmo_opened'
  | 'app_lock_toggled'
  | 'home_viewed'
  | 'insight_viewed'
  | 'insight_explanation_opened'
  | 'insight_action_started'
  | 'insight_action_completed'
  | 'insight_action_dismissed'
  | 'daily_log_opened'
  | 'daily_log_submitted'
  | 'pattern_viewed'
  | 'cycle_viewed'
  | 'period_logged'
  | 'partner_home_viewed'
  | 'partner_support_action_viewed'
  | 'partner_today_state'
  | 'partner_support_action_taken'
  | 'partner_support_action_recorded'
  | 'support_receipt_viewed'
  | 'support_receipt_reacted'
  | 'support_receipt_dismissed'
  | 'subscription_viewed'
  | 'subscription_action_started'
  | 'subscription_restore_started'
  | 'subscription_restored'
  | 'subscription_restore_failed'
  | 'zibal_payment_finished'
  | 'zibal_free_activation'
  | 'knowledge_impression'
  | 'knowledge_open'
  | 'knowledge_source_open'
  | 'knowledge_save'
  | 'knowledge_dismiss'
  | 'knowledge_feedback'
  | 'notification_opened'
  | 'push_permission_result'
  | 'push_token_registered'
  | 'goal_prompt_viewed'
  | 'goal_set'
  | 'goal_removed'
  | 'feedback_opened'
  | 'feedback_submitted';

/** Scalars only — nested values are dropped server-side. */
export type EventPropValue = string | number | boolean | null;

/**
 * Per-event property shapes. Every field is an identifier, a bounded enum,
 * or a count.
 */
/** The four PartnerAction values. Role is never sent: the server derives it. */
export type PartnerSupportAction = 'message' | 'checked_in' | 'time_together' | 'gave_space';

/** The Partner Today state shown, once per transition. */
export type PartnerTodayAnalyticsState =
  | 'usable' | 'stale' | 'low_data' | 'first_use' | 'not_shared' | 'no_partner' | 'error';

export type NotificationOpenSource = 'list' | 'push';

export type AuthFailureReason = 'validation' | 'credentials' | 'network' | 'server';

export interface EventProps {
  app_opened: { cold_start?: boolean };
  screen_viewed: { route: string };
  auth_register_started: Record<string, never>;
  auth_register_succeeded: Record<string, never>;
  auth_register_failed: { reason: AuthFailureReason };
  auth_login_succeeded: Record<string, never>;
  auth_login_failed: { reason: AuthFailureReason };
  onboarding_started: Record<string, never>;
  onboarding_step_viewed: { step: number };
  onboarding_completed: { role: 'owner' | 'partner'; steps_completed?: number };
  ask_rithmo_opened: { source: 'home' | 'insights' | 'dashboard' };
  app_lock_toggled: { enabled: boolean };

  home_viewed: {
    learning_mode?: boolean;
    has_primary_insight?: boolean;
    action_count?: number;
  };

  /** `insight_key` identifies which RULE fired, not the user's values. */
  insight_viewed: { insight_key: string; insight_kind?: string; confidence?: string };
  insight_explanation_opened: { insight_key: string; insight_kind?: string };
  insight_action_started: { intervention: string; slot?: string };
  insight_action_completed: { intervention: string; slot?: string; helpfulness?: number };
  insight_action_dismissed: { intervention: string; slot?: string };

  daily_log_opened: { is_edit?: boolean };
  /** How MANY fields were filled — never which, never the values. */
  daily_log_submitted: { field_count?: number; had_symptoms?: boolean; had_context?: boolean };

  pattern_viewed: { insight_count?: number; maturity?: string };

  cycle_viewed: { has_data?: boolean };
  period_logged: { is_edit?: boolean };

  partner_home_viewed: { has_partner?: boolean; is_shared?: boolean };
  partner_support_action_viewed: { theme?: string };
  partner_today_state: { state: PartnerTodayAnalyticsState };
  /** The partner SELECTED the action (before anything is persisted). */
  partner_support_action_taken: { action: PartnerSupportAction };
  /** Fired only after the server confirmed the record. */
  partner_support_action_recorded: { action: PartnerSupportAction; deduplicated: boolean };
  /** Owner side (P3). Enums only; never any content. */
  support_receipt_viewed: { kind: 'checked_in' | 'time_together' };
  support_receipt_reacted: { kind: 'checked_in' | 'time_together'; reaction: 'heart' | 'thanks' | 'hug' };
  support_receipt_dismissed: { kind: 'checked_in' | 'time_together' };

  subscription_viewed: { is_active?: boolean; feature_name?: string };
  subscription_action_started: { plan?: string };
  subscription_restore_started: Record<string, never>;
  subscription_restored: Record<string, never>;
  /** `reason` is which of the pure BazaarRestoreResult kinds it was — never a raw error message. */
  subscription_restore_failed: { reason?: string };
  /**
   * The WebView reached our callback URL — not itself proof of payment
   * success (see ZibalPaymentScreen); the real state comes from a
   * GET /api/subscriptions/status/ refetch triggered right after this.
   */
  zibal_payment_finished: Record<string, never>;

  /**
   * A Zibal checkout activated immediately, server-side, with no
   * payment page ever opened — either a 100%-off admin plan promo or a
   * discount code (see request_zibal_payment's own docstring). Distinct
   * from zibal_payment_finished, which is specifically about the WebView
   * flow reaching the callback URL — this event has no WebView at all.
   */
  zibal_free_activation: Record<string, never>;

  /** item_id/category/value are identifiers or bounded enums — never the
   * generated title/summary/body text itself. Mirrors the backend
   * allowlist in analytics/events.py exactly. */
  knowledge_impression:  { item_id: number; category: string; is_personalized?: boolean; is_premium_item?: boolean };
  knowledge_open:        { item_id: number; category: string };
  knowledge_source_open: { item_id: number; category: string };
  knowledge_save:        { item_id: number; category: string };
  knowledge_dismiss:     { item_id: number; category: string };
  knowledge_feedback:    { item_id: number; value: 'helpful' | 'not_relevant' };

  notification_opened: { notification_type?: string; source?: NotificationOpenSource };
  /** Notification opt-in funnel (client side). Says nothing about delivery. */
  push_permission_result: { status: 'granted' | 'denied' };
  push_token_registered: Record<string, never>;

  /**
   * Reproductive goal + in-app feedback. NO properties on any of these, by
   * design and mirrored by the server allowlist: the chosen goal, the feedback
   * topic and the feedback text say whether someone is trying to conceive or
   * avoiding pregnancy, so they never leave the owner-only store.
   *   goal_prompt_viewed - the goal screen was opened (once per mount)
   *   goal_set           - the server CONFIRMED a goal was saved or changed
   *   goal_removed       - the server CONFIRMED the goal was removed
   *   feedback_opened    - the feedback form was opened (once per mount)
   *   feedback_submitted - the server CONFIRMED feedback was stored
   */
  goal_prompt_viewed: Record<string, never>;
  goal_set: Record<string, never>;
  goal_removed: Record<string, never>;
  feedback_opened: Record<string, never>;
  feedback_submitted: Record<string, never>;
}

/** The wire shape sent to `/api/analytics/events/`. */
export interface AnalyticsEvent {
  name: EventName;
  timestamp: string;
  session_id: string;
  anonymous_id: string;
  screen?: string;
  app_version: string;
  platform: string;
  props: Record<string, EventPropValue>;
}
