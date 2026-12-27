/**
 * HomeScreen — one story, not a stack of cards.
 *
 * Sections, in descending weight:
 *
 *   HERO      solid circle    — where am I (cycle day / gestational week)
 *   REFLECTION premium card   — today's AI reflection (renders nothing if unavailable)
 *   STORY     elevated card   — what was noticed, why, and what to do
 *   SECONDARY collapsed rows — optional, subordinate
 *   ACCRUAL   quiet card     — what is known, what is nearly known
 *
 * The one-tap mood quick-pick that used to live here moved into QuickLogScreen
 * itself, which already had its own (richer, illustrated) mood picker as the
 * first step of the full log — keeping a second, plainer one on Home was a
 * duplicate control for the same write. "ثبت کامل روز" is the one route into
 * logging now, matching F-02's original lesson (don't give two routes to one
 * screen) more completely than the quick-pick card did.
 *
 * Retuned to the "Rhythmo App" design mockup (warm/green palette — see
 * theme/colors.ts).
 *
 * Context (cycle day / phase / prediction) is no longer a separate flat
 * strip — it is now the hero ring card's content (see HeroRingCard), so
 * there is exactly one headline element, not two competing for it.
 *
 * Data: ONE query. `/api/intelligence/today/` already carries cycle context,
 * insight, actions, evidence and baselines, so the separate
 * `/api/analytics/cycle/` and `/api/wellness/` calls this screen used to
 * make were removed rather than added to.
 */

import React, { useCallback, useMemo, useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  RefreshControl,
} from 'react-native';
import { useNavigation } from '@react-navigation/native';
import { useQueryClient } from '@tanstack/react-query';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { queryKeys } from '@api/queryKeys';
import { useTheme } from '@hooks/useTheme';
import { useAuth } from '@hooks/useAuth';
import { useUnreadNotifications, useUnreadMessages, useNotificationPreferences } from '@hooks/queries/useNotifications';
import { useProfile } from '@hooks/queries/useProfile';
import { useToday } from '@hooks/queries/useIntelligence';
import { usePregnancyStatus } from '@hooks/queries/usePregnancy';
import { syncLocalReminders } from '@services/localReminders';
import type { HomeScreenProps } from '@navigation/types';
import type { GuidedAction, Insight } from '@types/intelligence.types';
import { textRoles } from '@theme/typography';
import { ACTION_ICONS } from '@design-system/iconography';
import { screen } from '@theme/spacing';
import { toFa, faDate } from '@utils/persian';
import {
  ErrorState,
  ContextSkeleton,
  StoryCardSkeleton,
  AccrualSkeleton,
  Reveal,
} from '@components/ui';
import { track } from '@analytics';
import { StoryCard } from './components/StoryCard';
import { CheckInPrompt } from './components/CheckInPrompt';
import { SecondaryActions } from './components/SecondaryActions';
import { AccrualLedger } from './components/AccrualLedger';
import { DailyReflectionCard } from './components/DailyReflectionCard';
import { KnowledgeCard } from './components/KnowledgeCard';
import { HeroRingCard } from './components/HeroRingCard';
import { QuickCheckInWidget } from './components/QuickCheckInWidget';
import { DailyCheckInCard } from './components/DailyCheckInCard';
import { SupportReceiptCard } from './components/SupportReceiptCard';
import { TodayRecordedCard } from './components/TodayRecordedCard';
import { CurrentPeriodCard } from './components/CurrentPeriodCard';
import { TodayMedicationsCard } from './components/TodayMedicationsCard';
import { visibleActions } from './visibleActions';
import type { QuickLogFocus } from '../wellness/quickLogFocus';

type Props = HomeScreenProps<'Home'>;

/** A quiet section label. Deliberately lighter than any card title. */
function SectionLabel({ children }: { children: string }) {
  const { colors, spacing } = useTheme();
  // The `label` role, not a heading: this names a subordinate group and must
  // not compete with the story card above it.
  return (
    <Text
      style={{
        color: colors.textTertiary,
        fontSize: textRoles.label.fontSize,
        fontWeight: textRoles.label.fontWeight,
        lineHeight: textRoles.label.lineHeight,
        marginBottom: spacing[2],
      }}
    >
      {children}
    </Text>
  );
}

export default function HomeScreen() {
  const navigation = useNavigation<Props['navigation']>();
  const { colors, spacing, borderRadius } = useTheme();
  const { user } = useAuth();

  const { data: profile, refetch: refetchProfile } = useProfile();
  const shouldFetch = profile !== undefined;

  const {
    data: today,
    isLoading: todayLoading,
    isError: todayError,
    refetch: refetchToday,
  } = useToday(shouldFetch);

  const { data: unreadNotifs } = useUnreadNotifications();
  const { data: unreadMessages } = useUnreadMessages();
  const { data: notifPrefs } = useNotificationPreferences();
  const { data: pregnancy } = usePregnancyStatus();
  const hasPartner = (profile?.partners?.length ?? 0) > 0;

  // Keep on-device local reminders in sync with the latest predicted period
  // and user preferences so reminders still fire when FCM is unavailable.
  useEffect(() => {
    if (!today) { return; }
    syncLocalReminders({
      predictedNextPeriodISO: today.state?.cycle?.predicted_next_period ?? null,
      isPregnant: Boolean(pregnancy?.has_active_pregnancy),
      periodReminderEnabled: notifPrefs?.push_period_reminder ?? true,
      dailyCheckInReminderEnabled: notifPrefs?.push_wellness_reminder ?? false,
    }).catch(() => { /* best-effort */ });
  }, [
    today,
    pregnancy?.has_active_pregnancy,
    notifPrefs?.push_period_reminder,
    notifPrefs?.push_wellness_reminder,
  ]);

  const queryClient = useQueryClient();
  const [refreshing, setRefreshing] = useState(false);
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.allSettled([
      refetchProfile(),
      refetchToday(),
      queryClient.refetchQueries({ queryKey: queryKeys.knowledge.today() }),
      queryClient.refetchQueries({ queryKey: queryKeys.aiReflection.daily() }),
      queryClient.refetchQueries({ queryKey: queryKeys.notifications.unread() }),
      queryClient.refetchQueries({ queryKey: queryKeys.messages.unread() }),
      queryClient.refetchQueries({ queryKey: queryKeys.pregnancy.status() }),
      queryClient.refetchQueries({ queryKey: ['medications', 'today'] }),
    ]);
    setRefreshing(false);
  }, [refetchProfile, refetchToday, queryClient]);

  // ── Derived ───────────────────────────────────────────────────────────────
  const state = today?.state ?? null;
  const learningMode = today?.learning_mode ?? false;

  const { primaryAction, secondaryActions } = useMemo(() => {
    const actions: GuidedAction[] = visibleActions(today?.actions, today?.state);
    return {
      primaryAction: actions.find((a) => a.slot === 'primary') ?? null,
      // Everything that is not the headline, in a stable order.
      secondaryActions: actions.filter((a) => a.slot !== 'primary'),
    };
  }, [today?.actions, today?.state]);

  // ── Analytics ─────────────────────────────────────────────────────────────
  const reportedRef = useRef<string | null>(null);
  useEffect(() => {
    if (!today) { return; }
    const key = `${today.state.today}:${today.actions.length}`;
    if (reportedRef.current === key) { return; }
    reportedRef.current = key;
    track('home_viewed', {
      learning_mode: today.learning_mode,
      has_primary_insight: Boolean(today.primary_insight),
      action_count: today.actions.length,
    });
    if (today.primary_insight) {
      track('insight_viewed', {
        insight_key: today.primary_insight.key,
        insight_kind: today.primary_insight.kind,
        confidence: today.primary_insight.confidence,
      });
    }
  }, [today]);

  // ── Navigation ────────────────────────────────────────────────────────────
  const goToQuickLog = useCallback(() => {
    navigation.navigate('LogTab' as any, { screen: 'QuickLog' } as any);
  }, [navigation]);
  const goToQuickLogCategory = useCallback((focus: QuickLogFocus) => {
    navigation.navigate('LogTab' as any, { screen: 'QuickLog', params: { initialCategory: focus } } as any);
  }, [navigation]);
  const checkInPromptOffersAdaptive =
    !todayLoading && !todayError && today?.check_in?.kind === 'missing_data' && today.check_in.state === 'shown';
  const goToAdaptiveCheckIn = useCallback(() => {
    navigation.navigate('LogTab' as any, { screen: 'AdaptiveCheckIn' } as any);
  }, [navigation]);
  const goToCycle = useCallback(() => navigation.navigate('CycleTab' as any), [navigation]);
  const goToInsights = useCallback(() => navigation.navigate('InsightsTab' as any), [navigation]);
  const goToAskRithmo = useCallback((initialQuestion?: string) => {
    track('ask_rithmo_opened', { source: 'home' });
    navigation.navigate(
      'InsightsTab' as any,
      {
        screen: 'AskRithmo',
        params: initialQuestion ? { initialQuestion } : undefined,
      } as any,
    );
  }, [navigation]);
  const goToNotifications = useCallback(() => navigation.navigate('Notifications'), [navigation]);
  const goToMessages = useCallback(() => {
    navigation.navigate('ProfileTab' as any, { screen: 'PartnerMessages' } as any);
  }, [navigation]);
  const goToLogPeriod = useCallback(() => {
    navigation.navigate('CycleTab' as any, { screen: 'LogPeriod' } as any);
  }, [navigation]);
  const goToPregnancy = useCallback(() => {
    navigation.navigate('ProfileTab' as any, { screen: 'Pregnancy' } as any);
  }, [navigation]);
  const goToInsightDetail = useCallback(
    (insight: Insight) => navigation.navigate('InsightDetail', { insight }),
    [navigation],
  );
  const goToKnowledgeDetail = useCallback(
    (itemId: number) => navigation.navigate('KnowledgeDetail', { itemId }),
    [navigation],
  );

  /**
   * Only data-collection actions have somewhere to go; the rest are done in
   * the world, so their card records completion directly rather than
   * pretending to open something.
   */
  const openAction = useCallback((action: GuidedAction) => {
    if (action.intervention === 'log_today') { goToQuickLog(); return; }
    if (action.intervention === 'log_period') { goToLogPeriod(); return; }
  }, [goToQuickLog, goToLogPeriod]);

  const actionOpener = useCallback(
    (action: GuidedAction) =>
      action.intervention === 'log_today' || action.intervention === 'log_period'
        ? openAction
        : undefined,
    [openAction],
  );

  // ── Header ────────────────────────────────────────────────────────────────
  const dateStr = useMemo(() => faDate(new Date()), []);
  const userName = profile?.first_name || user?.username || '';
  const unreadCount: number = (unreadNotifs as any)?.count ?? 0;
  const unreadMessageCount: number = (unreadMessages as any)?.count ?? 0;

  return (
    <SafeAreaView
      style={[styles.root, { backgroundColor: colors.background }]}
      edges={['top', 'left', 'right']}
    >
      <ScrollView
        // `SafeAreaView edges={['top',…]}` only clears the status-bar inset —
        // it adds no breathing room — so with no paddingTop the hero card butted
        // straight against the status bar. The top now matches the horizontal
        // inset, so the content sits in an even frame.
        contentContainerStyle={{
          paddingHorizontal: screen.gutter,
          paddingTop: screen.top,
          paddingBottom: screen.bottomTab,
        }}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={colors.primary}
            colors={[colors.primary]}
          />
        }
      >
        {/* ── Header — plain, no dark banner ─────────────────────────── */}
        <View style={styles.headerRow}>
          <View style={styles.headerTextCol}>
            <Text
              style={[
                styles.greeting,
                { color: colors.textPrimary, fontSize: textRoles.screenTitle.fontSize, lineHeight: textRoles.screenTitle.lineHeight },
              ]}
            >
              {userName ? `سلام، ${userName}` : 'سلام'}
            </Text>
            <Text
              style={{
                color: colors.textTertiary,
                fontSize: textRoles.bodyCompact.fontSize,
                lineHeight: textRoles.bodyCompact.lineHeight,
                marginTop: 3,
              }}
            >
              {dateStr}
            </Text>
          </View>
          <View style={styles.headerActions}>
            {/* Partner messages — small, header-level, same weight as the
                bell beside it. Was a full-width card between Hero and the
                AI reflection; that competed with "what data do I see first"
                on a screen whose whole point is showing that data first, so
                it moved here: fast to find, never the first/primary thing
                on Home. Hidden with no partner linked — nothing to
                message otherwise. */}
            {hasPartner && (
              <TouchableOpacity
                onPress={goToMessages}
                style={[styles.bellBtn, { backgroundColor: colors.primaryLighter, borderRadius: borderRadius.pill }]}
                accessibilityRole="button"
                accessibilityLabel={
                  unreadMessageCount > 0 ? `پیام شریک، ${toFa(unreadMessageCount)} خوانده‌نشده` : 'پیام شریک'
                }
              >
                <Icon name={ACTION_ICONS.messages} size={20} color={colors.primaryDark} />
                {unreadMessageCount > 0 ? (
                  <View
                    style={[
                      styles.unreadDot,
                      { backgroundColor: colors.menstrual, borderColor: colors.primaryLighter },
                    ]}
                  />
                ) : null}
              </TouchableOpacity>
            )}
            <TouchableOpacity
              onPress={goToNotifications}
              style={[styles.bellBtn, { backgroundColor: colors.primaryLighter, borderRadius: borderRadius.pill }]}
              accessibilityRole="button"
              accessibilityLabel={`اعلان‌ها${unreadCount > 0 ? `، ${toFa(unreadCount)} خوانده‌نشده` : ''}`}
            >
              <Icon name="bell-outline" size={20} color={colors.primaryDark} />
              {unreadCount > 0 ? (
                <View
                  style={[
                    styles.unreadDot,
                    { backgroundColor: colors.menstrual, borderColor: colors.primaryLighter },
                  ]}
                />
              ) : null}
            </TouchableOpacity>
          </View>
        </View>

        {/* ── 1. Hero — cycle/pregnancy ring, the SELECTED day's fact ─── */}
        {todayLoading ? (
          <ContextSkeleton />
        ) : (
          <View style={{ marginTop: spacing[4] }}>
            <HeroRingCard
              cycle={state?.cycle}
              pregnancy={pregnancy}
              onPress={pregnancy?.has_active_pregnancy ? goToPregnancy : goToCycle}
              onStartTracking={goToLogPeriod}
            />
            {/* The visible half of the check-in loop: only what was actually
                recorded today, in words (renders nothing otherwise).
                Placed directly under the hero so the answer is on screen
                without scrolling. */}
            {/* While a period is in progress: its day, "ended today" in one
                tap, and on the usual last days a pop-up that asks whether it
                has ended (renders nothing otherwise, or while pregnant). */}
            {!pregnancy?.has_active_pregnancy ? <CurrentPeriodCard onlyOngoing /> : null}
            {/* Today's medications and supplements: one tap per dose, or an
                invitation to add one (dismissible). For every owner, pregnant
                or not, tracking a period or not. */}
            <TodayMedicationsCard pregnant={Boolean(pregnancy?.has_active_pregnancy)} />
            <TodayRecordedCard
              values={state?.today_values}
              symptoms={state?.today_symptoms}
              continuity={today?.continuity}
            />
            {(!pregnancy?.has_active_pregnancy || state?.cycle?.is_known) && (
              <QuickCheckInWidget onPressItem={goToQuickLogCategory} />
            )}
            {/* Today 2.1 — the one primary entry point for the adaptive
                check-in. Additive: QuickCheckInWidget above still routes
                into the existing QuickLogScreen form unchanged, and
                CheckInPrompt below (the existing passive nudge) is also
                unchanged — see docs/features/today-2.1-design.md
                Decision 1. */}
            {/* One prompt to log, not two - but ONLY when the proactive prompt is
                itself the way into the adaptive check-in (a live missing_data
                prompt, whose "log" button opens it). Any other prompt kind or
                state (answered, dismissed, a deviation question...) leaves
                this card as the only way to start or resume the check-in. */}
            {!checkInPromptOffersAdaptive ? <DailyCheckInCard onPress={goToAdaptiveCheckIn} /> : null}
            {/* P3: the owner's ONE small receipt of a partner's gesture.
                Renders nothing unless one exists (not a feed). */}
            <SupportReceiptCard />
            {/* Direct Day-1 entry into Rithmo's AI assistant (free for everyone). */}
            <View
              style={[
                styles.askCardOuter,
                {
                  backgroundColor: colors.surface,
                  borderColor: colors.primaryLight,
                  borderRadius: borderRadius.xl,
                  padding: spacing[4],
                  marginTop: spacing[4],
                },
              ]}
            >
              <TouchableOpacity
                onPress={() => goToAskRithmo()}
                activeOpacity={0.85}
                accessibilityRole="button"
                accessibilityLabel="از ریتمو بپرس — دستیار هوشمند چرخه و علائم"
                style={styles.askCardHeader}
              >
                <View style={[styles.askIconWrap, { backgroundColor: colors.primaryLighter, borderRadius: borderRadius.pill }]}>
                  <Icon name="creation" size={20} color={colors.primaryDark} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={{ color: colors.textPrimary, fontSize: textRoles.bodyCompact.fontSize, fontWeight: '700' }}>
                    از ریتمو بپرس
                  </Text>
                  <Text style={{ color: colors.textSecondary, fontSize: textRoles.label.fontSize, marginTop: 2 }}>
                    هر سؤالی درباره چرخه، رابطه جنسی، علائم یا حالت داری بپرس
                  </Text>
                </View>
                <Icon name="chevron-left" size={20} color={colors.primary} />
              </TouchableOpacity>
              <View style={styles.askQuickRow}>
                {[
                  { label: 'فاز امروز و پریود بعدی', q: 'الان روز چندم چرخه‌ام و کی پریود میشم؟' },
                  { label: 'رابطه جنسی و چرخه', q: 'رابطه جنسی در این روزهای چرخه‌ام چطوره؟' },
                  { label: 'کاهش درد و پی‌ام‌اس', q: 'برای کاهش درد و علائم قبل از پریود چیکار کنم؟' },
                ].map((chip) => (
                  <TouchableOpacity
                    key={chip.label}
                    onPress={() => goToAskRithmo(chip.q)}
                    activeOpacity={0.8}
                    style={[
                      styles.askQuickChip,
                      {
                        backgroundColor: colors.primaryLighter,
                        borderRadius: borderRadius.pill,
                      },
                    ]}
                  >
                    <Text style={{ color: colors.primaryDark, fontSize: textRoles.label.fontSize, fontWeight: '600' }}>
                      {chip.label}
                    </Text>
                  </TouchableOpacity>
                ))}
              </View>
            </View>
          </View>
        )}

        {/* Smallest possible Premium AI surface — renders nothing at all
            when not premium/available, so it never affects free users or
            the AI-unavailable case. See DailyReflectionCard's header. */}
        <View style={{ marginTop: spacing[4] }}>
          <DailyReflectionCard />
        </View>

        {/* ── 2. The story — insight + the action it produced ─────────── */}
        {todayLoading ? (
          <View style={{ marginTop: spacing[4] }}>
            <StoryCardSkeleton />
          </View>
        ) : todayError ? (
          /* Section-scoped failure: the header, hero and everything below
             stay on screen. A single failed query must not blank all of
             Home. */
          <View
            style={[
              styles.errorWrap,
              {
                backgroundColor: colors.surface,
                borderColor: colors.border,
                borderRadius: borderRadius.xl,
                marginTop: spacing[4],
              },
            ]}
          >
            <ErrorState error={'مشکلی در بارگذاری پیش آمد'} onRetry={refetchToday} />
          </View>
        ) : (
          <Reveal style={{ marginTop: spacing[4] }}>
            <StoryCard
              insight={today?.primary_insight ?? null}
              action={primaryAction}
              learningMode={learningMode}
              generalContext={today?.general_context ?? null}
              noticing={today?.noticing ?? null}
              onOpenAction={primaryAction ? actionOpener(primaryAction) : undefined}
              onOpenDetail={goToInsightDetail}
            />
          </Reveal>
        )}

        {/* ── Proactive check-in — at most one per day, only when the
            backend's own eligibility rules found a real reason to ask.
            Today 2.1 Phase E: CheckInPrompt itself is unmodified — its
            "missing_data" answer's "log" CTA now opens the adaptive
            check-in instead of the old full form, converging this entry
            point onto the same CheckInSession every other path uses. See
            docs/features/today-2.1-design.md Phase E. */}
        {!todayLoading && !todayError && today?.check_in ? (
          <View style={{ marginTop: spacing[4] }}>
            <CheckInPrompt checkIn={today.check_in} onGoFullLog={goToAdaptiveCheckIn} />
          </View>
        ) : null}

        {/* Living Health Knowledge Layer — "یک چیز جدید برای دانستن".
            Always visible below the personal story so Day-1 users receive
            practical, curated women's health value immediately. */}
        <View style={{ marginTop: spacing[4] }}>
          <KnowledgeCard onOpenDetail={goToKnowledgeDetail} />
        </View>

        {/* ── 3. Secondary actions — subordinate rows ───────────────── */}
        {!todayLoading && secondaryActions.length > 0 ? (
          <Reveal delay={60}>
            <View style={{ marginTop: spacing[6] }}>
              <SectionLabel>اگر خواستی</SectionLabel>
              <SecondaryActions actions={secondaryActions} onOpenAction={actionOpener} />
            </View>
          </Reveal>
        ) : null}

        {/* ── 4. Accrual — the reason to come back ──────────────────── */}
        {/* Staggered at 120ms so the column arrives in reading order rather
            than snapping in as one block. `Reveal` fires once on mount and
            honours reduced motion, so this costs nothing on a device that
            has asked for less movement. */}
        <Reveal delay={120} style={{ marginTop: spacing[6] }}>
          {todayLoading ? (
            <AccrualSkeleton />
          ) : state ? (
            <TouchableOpacity
              onPress={goToInsights}
              activeOpacity={0.85}
              accessibilityRole="button"
              accessibilityLabel="مشاهده همه الگوها"
            >
              <AccrualLedger state={state} />
              {/* The whole card has always navigated to Insights, but nothing
                  said so. The chevron points LEFT because forward is left in a
                  right-to-left layout, and React Native does not mirror icons. */}
              <View style={styles.ledgerAffordance}>
                <Text
                  style={{
                    color: colors.primary,
                    fontSize: textRoles.label.fontSize,
                    fontWeight: textRoles.label.fontWeight,
                  }}
                >
                  مشاهده همه الگوها
                </Text>
                <Icon name="chevron-left" size={16} color={colors.primary} />
              </View>
            </TouchableOpacity>
          ) : null}
        </Reveal>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: 12,
  },
  headerTextCol: { flex: 1 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  bellBtn: {
    width: 44,
    height: 44,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  unreadDot: {
    position: 'absolute',
    top: 8,
    // `end`, not `right`. React Native does NOT swap left/right under
    // `I18nManager.forceRTL`; only start/end are logical, so `right` pinned
    // this dot to the physical right and it sat on the wrong side of the bell.
    end: 9,
    width: 8,
    height: 8,
    borderRadius: 4,
    borderWidth: 1.5,
  },
  // 700, not 800: `screenTitle` in the type scale. No negative tracking —
  // Persian letterforms join, and tightening them damages the joins.
  greeting: { fontWeight: '700' },
  errorWrap: { borderWidth: 1, overflow: 'hidden' },
  ledgerAffordance: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'flex-end',
    gap: 4,
    marginTop: 8,
  },
  askCardOuter: {
    borderWidth: 1,
    gap: 12,
  },
  askCardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  askQuickRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  askQuickChip: {
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  askIconWrap: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
