/**
 * PartnerHomeScreen — the partner's own product, not a copy of hers.
 *
 * The asymmetry this screen exists to express:
 *
 *     She   → understand myself
 *     He    → understand how to support
 *
 * So there is no insight feed here, no baselines, no per-day numbers, no
 * symptom list and no notes. What arrives from the server is already a
 * coarse, consent-filtered support context; this screen renders it and
 * says plainly what it is NOT being told, so the partner never has to
 * guess whether he is seeing everything.
 *
 * The three response states are all legitimate and all rendered as such:
 *   no_partner  → not linked yet
 *   not_shared  → linked, and she has chosen not to share. A respected
 *                 choice, never an error screen.
 *   success     → support context
 */
import React, { useCallback, useRef, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  StyleSheet,
  RefreshControl,
  TouchableOpacity,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation, useFocusEffect } from '@react-navigation/native';
import { useQueryClient } from '@tanstack/react-query';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { queryKeys } from '@api/queryKeys';
import { useTheme } from '@hooks/useTheme';
import { screen } from '@theme/spacing';
import { textRoles } from '@theme/typography';
import { useAuth } from '@hooks/useAuth';
import { useProfile } from '@hooks/queries/useProfile';
import { useUnreadNotifications, useUnreadMessages } from '@hooks/queries/useNotifications';
import { usePartnerToday, useLogPartnerAction } from '@hooks/queries/useIntelligence';
import { usePartnerReflection } from '@hooks/queries/usePartnerReflection';
import { CheckInPrompt } from './components/CheckInPrompt';
import { PartnerReflectionCard } from './components/PartnerReflectionCard';
import { SupportActionRow } from './components/SupportActionRow';
import { PartnerGuideEntry } from './components/PartnerGuideEntry';
import { TodayMedicationsCard } from './components/TodayMedicationsCard';
import { track } from '@analytics';
import { toFa, faDate } from '@utils/persian';
import { partnerResponseLine } from './supportReceipt';
import { Card, SectionHeading, Reveal, LoadingState, ErrorState, Button, AppIcon } from '@components/ui';
import { resolvePartnerHomeState } from './partnerHomeState';
import {
  resolvePartnerTodayContent,
  wellbeingFreshnessLine,
  sharedCategoryLabels,
  secondaryThemes,
  FIRST_USE_COPY,
  LOW_DATA_COPY,
  type PartnerTodayContentState,
} from './partnerTodayContent';
import type { PartnerTodayAnalyticsState } from '@analytics/types';
import icons, { type AppIconName } from '@assets/icons';
import { ACTION_ICONS } from '@design-system/iconography';

/**
 * How each theme reads to the partner. Kept as short, non-clinical
 * statements about what may be going on — never a claim about what she is
 * feeling, which he should ask her rather than read here.
 */
const THEME_COPY: Record<string, { icon: AppIconName; title: string; body: string }> = {
  on_period: {
    icon: 'menstruation',
    title: 'این روزها دوره‌اش است',
    body: 'ممکن است انرژی و حوصله‌اش کمتر از معمول باشد.',
  },
  low_energy: {
    icon: 'betterHealth',
    title: 'انرژی‌اش کمتر از حالت معمولش بوده',
    body: 'کارهای اضافه ممکن است این روزها سنگین‌تر باشند.',
  },
  low_mood: {
    icon: 'mentalHealth',
    title: 'حال و هوایش متفاوت از روال خودش بوده',
    body: 'لازم نیست درستش کنی؛ بودن کافی است.',
  },
  pain: {
    icon: 'healthcare',
    title: 'درد بیشتری نسبت به معمول ثبت کرده',
    body: 'بپرس چه چیزی کمکش می‌کند — حدس نزن.',
  },
  poor_sleep: {
    icon: 'wellness',
    title: 'خوابش کمتر از معمول بوده',
    body: 'کم‌خوابی روی همه‌چیز اثر می‌گذارد، از حوصله تا تمرکز.',
  },
  high_stress: {
    icon: 'mentalHealth',
    title: 'فشار بیشتری روی دوشش بوده',
    body: 'برداشتن یک کار از لیستش بیشتر از دلداری کمک می‌کند.',
  },
  steady: {
    icon: 'betterHealth',
    title: 'همه‌چیز طبق روال معمولش است',
    body: 'خبر خاصی نیست — همین حضور معمولت کافی است.',
  },
  unknown: {
    icon: 'collaborate',
    title: 'همیشه لازم نیست همه‌چیز را بدانی',
    body: 'برای کنارش بودن، نیازی به جزئیات دقیق نداری — همین توجه‌ات کافی است.',
  },
};

/**
 * An empty state for the partner experience.
 *
 * `action` matters more than it looks. The not-linked-yet state used to be
 * text only — it told the user that something would appear here once a link
 * existed, but gave them no way to create one, so the partner's entire home
 * screen was a dead end. Linking lives in Profile → مدیریت شریک, which is a
 * different tab; nothing on this screen pointed there.
 */
function StateMessage({
  icon, title, body, action,
}: {
  icon: AppIconName;
  title: string;
  body: string;
  action?: { label: string; onPress: () => void };
}) {
  const { colors, typography } = useTheme();
  return (
    <Card>
      <View style={{ alignItems: 'center', paddingVertical: 8, gap: 8 }}>
        <AppIcon source={icons[icon]} size={44} />
        <Text
          style={{
            color: colors.textPrimary,
            fontSize: typography.body,
            fontWeight: '700',
            textAlign: 'center',
          }}
        >
          {title}
        </Text>
        <Text
          style={{
            color: colors.textSecondary,
            fontSize: typography.bodySmall,
            textAlign: 'center',
            lineHeight: 20,
          }}
        >
          {body}
        </Text>
        {action && (
          <View style={{ alignSelf: 'stretch', marginTop: 8 }}>
            <Button label={action.label} onPress={action.onPress} fullWidth />
          </View>
        )}
      </View>
    </Card>
  );
}

export default function PartnerHomeScreen() {
  const { colors, spacing, typography, borderRadius } = useTheme();
  const navigation = useNavigation<any>();
  const { user } = useAuth();

  // Partner linking lives in the Profile tab, so this is a cross-tab jump —
  // the same shape HomeScreen uses to reach QuickLog.
  const goToPartnerManage = useCallback(() => {
    navigation.navigate('ProfileTab' as never, { screen: 'PartnerManage' } as never);
  }, [navigation]);
  const { data: profile } = useProfile();
  /**
   * The partner had no way to READ a notification.
   *
   * `Notifications` is registered in HomeStack — the same stack that renders
   * this screen — but only the owner's Home rendered an affordance for it, so
   * for a partner the route was registered and unreachable. The messaging
   * endpoint creates a Notification row for the receiver on every message, so
   * a partner was accruing notifications with nowhere to see them.
   */
  const { data: unreadNotifs } = useUnreadNotifications();
  const unreadCount: number = (unreadNotifs as any)?.count ?? 0;
  const goToNotifications = useCallback(
    () => navigation.navigate('Notifications' as never),
    [navigation],
  );
  // Small, header-level entry — same weight as the bell beside it. Was a
  // full-width card between the header and the state-dependent body, which
  // competed with "what's going on today" for first-thing-you-see space;
  // this keeps it fast to find without being the first/primary thing on
  // this screen. Hidden with no partner linked — nothing to message
  // otherwise.
  const hasPartner = (profile?.partners?.length ?? 0) > 0;
  const { data: unreadMessages } = useUnreadMessages();
  const unreadMessageCount: number = (unreadMessages as any)?.count ?? 0;
  const goToMessages = useCallback(
    () => navigation.navigate('ProfileTab' as never, { screen: 'PartnerMessages' } as never),
    [navigation],
  );
  const goToPartnerAsk = useCallback(
    (initialQuestion?: string) =>
      navigation.navigate(
        'PartnerAskRithmo' as never,
        (initialQuestion ? { initialQuestion } : undefined) as never,
      ),
    [navigation],
  );
  /*
   * Greet the partner by name, not by login handle.
   *
   * This read `user.username` directly, so a partner was greeted
   * «سلام، f05_partner» while the owner's Home correctly says «سلام، الهام».
   * Same precedence as HomeScreen: the profile's first name, falling back to
   * the username only when no name has been set.
   */
  const partnerName = profile?.first_name || user?.username || '';
  const { data, isLoading, isError, error, refetch } = usePartnerToday();
  const viewState = resolvePartnerHomeState({ data, isLoading, isError });
  // Cheap: same query key PartnerReflectionCard itself uses, so this is a
  // cache read, not a second request — only used here to decide whether
  // the deterministic fallback cards below should show.
  const { reflection: partnerReflection } = usePartnerReflection();
  const hasReflection = Boolean(partnerReflection);
  const { mutate: logPartnerAction } = useLogPartnerAction();
  const queryClient = useQueryClient();
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.allSettled([
      refetch(),
      queryClient.refetchQueries({ queryKey: queryKeys.profile.all() }),
      queryClient.refetchQueries({ queryKey: queryKeys.aiReflection.partner() }),
      queryClient.refetchQueries({ queryKey: queryKeys.notifications.unread() }),
      queryClient.refetchQueries({ queryKey: queryKeys.messages.unread() }),
    ]);
    setRefreshing(false);
  }, [refetch, queryClient]);

  // Whether a partner is linked and whether anything is shared - never any
  // of her data. `theme` is the coarse support bucket the server already
  // authorises this partner to see.
  //
  // Fired once per screen focus, keyed on the first settled response - NOT on
  // every refetch/invalidation (the old effect depended on `data`, whose
  // identity changes on each background refetch). A failed request does not
  // fire it: there is no real answer to report.
  const viewedRef = useRef(false);
  const dataRef = useRef(data);
  dataRef.current = data;
  const settled = Boolean(data);
  useFocusEffect(
    useCallback(() => {
      const current = dataRef.current;
      if (settled && current && !viewedRef.current) {
        viewedRef.current = true;
        track('partner_home_viewed', {
          has_partner: current.status !== 'no_partner',
          is_shared: current.status === 'success',
        });
        if (current.status === 'success' && current.data.themes[0]) {
          track('partner_support_action_viewed', { theme: current.data.themes[0] });
        }
      }
      // Leaving the screen re-arms it for the next focus.
      return () => { viewedRef.current = false; };
    }, [settled]),
  );

  // One event per state TRANSITION while the screen is focused (a retry that
  // recovers is a real transition; a background refetch that changes nothing
  // is not). Names the state only - never any content.
  const analyticsState: PartnerTodayAnalyticsState | null = (() => {
    if (viewState === 'loading') { return null; }
    if (viewState === 'error') { return 'error'; }
    if (!data) { return null; }
    if (data.status === 'no_partner') { return 'no_partner'; }
    if (data.status === 'not_shared') { return 'not_shared'; }
    return resolvePartnerTodayContent(data.data);
  })();
  const firedStateRef = useRef<PartnerTodayAnalyticsState | null>(null);
  useFocusEffect(
    useCallback(() => {
      if (analyticsState && firedStateRef.current !== analyticsState) {
        firedStateRef.current = analyticsState;
        track('partner_today_state', { state: analyticsState });
      }
      return () => { firedStateRef.current = null; };
    }, [analyticsState]),
  );

  const dateStr = faDate(new Date());

  const body = (() => {
    if (viewState === 'loading') {
      return <LoadingState />;
    }

    // A failed request is NOT "not connected": no connect CTA, no claim
    // about the link. Only retry.
    if (viewState === 'error' || !data) {
      return <ErrorState error={error} onRetry={() => { refetch().catch(() => undefined); }} />;
    }

    if (data.status === 'no_partner') {
      return (
        <StateMessage
          icon="collaborate"
          title="هنوز به کسی وصل نیستی"
          body="برای اینکه بتوانی همراهش باشی، اول باید ارتباط برقرار شود. از اینجا می‌توانی شروع کنی."
          action={{ label: 'برقراری ارتباط', onPress: goToPartnerManage }}
        />
      );
    }

    if (data.status === 'not_shared') {
      // No shared data ≠ no useful experience — the respected-choice
      // message stays, but it is no longer the ONLY thing here. A
      // partner can always do this, regardless of what she's shared.
      return (
        <>
          <StateMessage
            icon="secure"
            title="او فعلاً چیزی به اشتراک نگذاشته"
            body="این انتخاب اوست و کاملاً محترم است. هر وقت بخواهد، می‌تواند تغییرش دهد."
          />
          <View style={{ marginTop: spacing[5] }}>
            <SupportActionRow />
          </View>
        </>
      );
    }

    const payload = data.data;
    const contentState: PartnerTodayContentState = resolvePartnerTodayContent(payload);
    const primaryTheme = payload.themes[0] ?? 'unknown';
    const copy = THEME_COPY[primaryTheme] ?? THEME_COPY.unknown;
    const freshnessLine = wellbeingFreshnessLine(payload.freshness, payload.sharing.wellbeing);
    const extraThemes = secondaryThemes(payload.themes);
    const sharedLabels = sharedCategoryLabels(payload.sharing);
    // Quiet = nothing real to act on (neutral themes only).
    const isQuiet = payload.themes.every((t) => t === 'steady' || t === 'unknown');
    const responseLine = partnerResponseLine(payload.support_response);

    // Shared by every success state: Partner Mode's own daily check-in and the
    // plain statement of what this summary is not.
    const checkInBlock = payload.check_in ? (
      <View style={{ marginBottom: spacing[5] }}>
        <CheckInPrompt
          checkIn={payload.check_in}
          onAnswered={(value) => {
            if (payload.check_in?.kind === 'partner_support' && value === 'acted') {
              // Bookkeeping only: answering the check-in is not a gesture
              // aimed at her, so it can never become an owner receipt.
              logPartnerAction({ action: 'checked_in', origin: 'check_in' });
            }
          }}
        />
      </View>
    ) : null;
    const disclaimerBlock = (
      <>
        {sharedLabels.length > 0 ? (
          <Text
            style={{
              color: colors.textTertiary,
              fontSize: typography.caption,
              lineHeight: 19,
              textAlign: 'center',
              paddingHorizontal: spacing[2],
              marginBottom: spacing[2],
            }}
          >
            {`آنچه می‌بینی را خودش انتخاب کرده: ${sharedLabels.join(' · ')}`}
          </Text>
        ) : null}
        <Text
          style={{
            color: colors.textTertiary,
            fontSize: typography.caption,
            lineHeight: 19,
            textAlign: 'center',
            paddingHorizontal: spacing[2],
          }}
        >
          {payload.disclaimer_fa}
        </Text>
      </>
    );

    // First use / low data: a deliberate, calm state - NOT an error and not
    // "disconnected". Nothing is invented; the always-available support
    // actions stay, exactly as in the not_shared state.
    if (contentState === 'first_use' || contentState === 'low_data') {
      const stateCopy = contentState === 'first_use' ? FIRST_USE_COPY : LOW_DATA_COPY;
      return (
        <>
          <StateMessage icon="collaborate" title={stateCopy.title} body={stateCopy.body} />
          <View style={{ marginTop: spacing[5], marginBottom: spacing[5] }}>
            <SupportActionRow />
          </View>
          {checkInBlock}
          {disclaimerBlock}
        </>
      );
    }

    return (
      <>
        {contentState === 'stale' && freshnessLine ? (
          <View
            style={{
              marginBottom: spacing[4],
              paddingVertical: spacing[2],
              paddingHorizontal: spacing[3],
              borderRadius: borderRadius.md,
              backgroundColor: colors.surfaceSecondary,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <Icon name="clock-outline" size={16} color={colors.textSecondary} />
            <Text style={{ color: colors.textSecondary, fontSize: typography.caption, flex: 1 }}>
              {freshnessLine}
            </Text>
          </View>
        ) : null}
        {/* ── What may be going on ─────────────────────────────────── */}
        <SectionHeading title="امروز" />
        {contentState !== 'stale' && freshnessLine ? (
          <Text
            style={{
              color: colors.textTertiary,
              fontSize: typography.caption,
              marginTop: -spacing[2],
              marginBottom: spacing[3],
            }}
          >
            {freshnessLine}
          </Text>
        ) : null}
        <View style={{ marginBottom: spacing[5] }}>
          <Reveal>
            <Card>
              <View style={styles.themeRow}>
                <View
                  style={[
                    styles.themeIcon,
                    // Neutral, not primaryLighter: this plate holds
                    // full-colour artwork, and a green tint behind it made
                    // the icon's own colours read as a clash.
                    { backgroundColor: colors.surfaceSecondary, borderRadius: borderRadius.lg },
                  ]}
                >
                  <AppIcon source={icons[copy.icon]} size={28} />
                </View>
                <View style={{ flex: 1 }}>
                  <Text
                    style={{
                      color: colors.textPrimary,
                      fontSize: typography.body,
                      fontWeight: '700',
                    }}
                  >
                    {copy.title}
                  </Text>
                  <Text
                    style={{
                      color: colors.textSecondary,
                      fontSize: typography.bodySmall,
                      marginTop: 4,
                      lineHeight: 20,
                    }}
                  >
                    {copy.body}
                  </Text>
                </View>
              </View>

              {payload.cycle?.phase_label_fa || payload.cycle?.days_until_next_period != null ? (
                <View
                  style={[
                    styles.cycleStrip,
                    { borderTopColor: colors.borderSubtle },
                  ]}
                >
                  {payload.cycle?.phase_label_fa ? (
                    <Text style={{ color: colors.textTertiary, fontSize: typography.caption }}>
                      فاز: {payload.cycle.phase_label_fa}
                    </Text>
                  ) : null}
                  {payload.cycle?.days_until_next_period != null ? (
                    <Text style={{ color: colors.textTertiary, fontSize: typography.caption }}>
                      دوره بعد: حدود {toFa(payload.cycle.days_until_next_period)} روز دیگر
                    </Text>
                  ) : null}
                </View>
              ) : null}

              {extraThemes.length > 0 ? (
                <View style={[styles.cycleStrip, { borderTopColor: colors.borderSubtle, flexDirection: 'column' }]}>
                  {extraThemes.map((theme) => {
                    const extra = THEME_COPY[theme];
                    if (!extra) { return null; }
                    return (
                      <View key={theme} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                        <AppIcon source={icons[extra.icon]} size={18} />
                        <Text style={{ color: colors.textSecondary, fontSize: typography.caption, flex: 1 }}>
                          {extra.title}
                        </Text>
                      </View>
                    );
                  })}
                </View>
              ) : null}
            </Card>
          </Reveal>
        </View>

        {/* ── Always-available support action — the "own data loop":
            never conditional on what she's shared, unlike everything
            below it. Highlighted suggestion only when a real theme
            exists — payload.suggested_action is already null otherwise,
            per the backend's own "no context = no fake suggestion" rule. */}
        <SupportActionRow suggestedAction={payload.suggested_action} />
        {/* P3: the owner's one-tap reaction, tiny and past tense. Not a log. */}
        {responseLine ? (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: -spacing[3], marginBottom: spacing[5] }}>
            <Icon name={responseLine.icon} size={16} color={colors.primary} />
            <Text style={{ color: colors.textSecondary, fontSize: typography.caption }}>{responseLine.text}</Text>
          </View>
        ) : null}

        {/* ── AI-synthesised reflection (premium) — when available, this
            already covers what the general-context/suggestion cards
            below would otherwise say, in one coherent, third-person
            piece. Renders nothing itself when unavailable (not
            premium, AI down, nothing grounded to say), in which case
            the deterministic cards below are the real content, not a
            degraded fallback. */}
        <PartnerReflectionCard />

        {/* ── About this phase — general knowledge, not a personal claim,
            same pattern as the owner's own Home. Shown whenever she's
            shared the phase, regardless of how much personal signal
            exists yet — this is exactly the content that fills the
            silence while a real deviation hasn't been established.
            Skipped while the AI reflection above already said this. */}
        {/* One educational block at a time. With a REAL signal on screen the
            action list below is the useful thing; the generic phase
            education only fills the quiet state. */}
        {!hasReflection && isQuiet && payload.general_context && payload.general_context.length > 0 && (
          <View style={{ marginBottom: spacing[5] }}>
            <Reveal delay={60}>
              <Card>
                <Text style={{ color: colors.textPrimary, fontSize: typography.bodySmall, fontWeight: '700' }}>
                  درباره‌ی این مرحله
                </Text>
                {payload.general_context.map((line, i) => (
                  <Text
                    key={i}
                    style={{ color: colors.textSecondary, fontSize: typography.caption, lineHeight: 19, marginTop: i === 0 ? 8 : 4 }}
                  >
                    {`· ${line}`}
                  </Text>
                ))}
              </Card>
            </Reveal>
          </View>
        )}

        {/* ── How to support — skipped while the AI reflection already
            covered this, same reasoning as the general-context card. ── */}
        {!hasReflection && !isQuiet && payload.suggestions.length > 0 && (
          <>
            <SectionHeading title="چطور می‌توانی همراهش باشی" />
            <View style={{ marginBottom: spacing[5] }}>
              <Reveal delay={100}>
                <Card>
                  <View style={{ gap: 12 }}>
                    {payload.suggestions.map((suggestion) => (
                      <View key={suggestion} style={styles.suggestionRow}>
                        <Icon
                          name="circle-small"
                          size={20}
                          color={colors.primary}
                          style={{ marginTop: 1 }}
                        />
                        <Text
                          style={{
                            color: colors.textSecondary,
                            fontSize: typography.bodySmall,
                            flex: 1,
                            lineHeight: 21,
                          }}
                        >
                          {suggestion}
                        </Text>
                      </View>
                    ))}
                  </View>
                </Card>
              </Reveal>
            </View>
          </>
        )}

        {/* ── Proactive check-in and the plain statement of what this is not. */}
        {checkInBlock}

        {disclaimerBlock}
      </>
    );
  })();

  return (
    <SafeAreaView
      style={[styles.root, { backgroundColor: colors.background }]}
      edges={['top', 'left', 'right']}
    >
      <ScrollView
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
        {/* Deliberately NOT the owner's gradient hero. The partner gets a
            different product, not a filtered copy of hers (see HomeStack), so
            this header stays on the canvas and reads quieter. What it shares
            with Home is the type system, not the surface. */}
        <View style={{ paddingTop: spacing[4], paddingBottom: spacing[5] }}>
          <View style={styles.headRow}>
            <View style={{ flex: 1 }}>
              <Text
                style={{
                  color: colors.textTertiary,
                  fontSize: textRoles.caption.fontSize,
                  lineHeight: textRoles.caption.lineHeight,
                }}
              >
                {dateStr}
              </Text>
            </View>
            {/* Quiet, on the canvas — the owner's bell sits translucent on a
                gradient hero, which this screen deliberately does not have.
                Same affordance, this screen's own surface treatment. */}
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
              {hasPartner && (
                <TouchableOpacity
                  onPress={goToMessages}
                  accessibilityRole="button"
                  accessibilityLabel={
                    unreadMessageCount > 0 ? `پیام شریک، ${unreadMessageCount} خوانده‌نشده` : 'پیام شریک'
                  }
                  style={[
                    styles.bell,
                    { backgroundColor: colors.surfaceSecondary, borderRadius: borderRadius.md },
                  ]}
                >
                  <Icon name={ACTION_ICONS.messages} size={20} color={colors.textSecondary} />
                  {unreadMessageCount > 0 && (
                    <View style={[styles.bellDot, { backgroundColor: colors.menstrual, borderColor: colors.background }]} />
                  )}
                </TouchableOpacity>
              )}
              <TouchableOpacity
                onPress={goToNotifications}
                accessibilityRole="button"
                accessibilityLabel={
                  unreadCount > 0 ? `اعلان‌ها، ${unreadCount} خوانده‌نشده` : 'اعلان‌ها'
                }
                style={[
                  styles.bell,
                  { backgroundColor: colors.surfaceSecondary, borderRadius: borderRadius.md },
                ]}
              >
                <Icon name="bell-outline" size={20} color={colors.textSecondary} />
                {unreadCount > 0 && (
                  <View style={[styles.bellDot, { backgroundColor: colors.menstrual, borderColor: colors.background }]} />
                )}
              </TouchableOpacity>
            </View>
          </View>
          <Text
            style={{
              color: colors.textPrimary,
              fontSize: textRoles.screenTitle.fontSize,
              fontWeight: textRoles.screenTitle.fontWeight,
              lineHeight: textRoles.screenTitle.lineHeight,
              marginTop: 4,
            }}
          >
            {partnerName ? `سلام، ${partnerName}` : 'سلام'}
          </Text>
          <Text
            style={{
              color: colors.textSecondary,
              fontSize: textRoles.bodyCompact.fontSize,
              lineHeight: textRoles.bodyCompact.lineHeight,
              marginTop: 4,
            }}
          >
            امروز چطور می‌توانی همراهش باشی
          </Text>
        </View>

        {viewState === 'stale' && (
          <TouchableOpacity
            onPress={() => { refetch().catch(() => undefined); }}
            accessibilityRole="button"
            accessibilityLabel="تلاش دوباره برای به‌روزرسانی"
            style={{
              marginBottom: spacing[4],
              paddingVertical: spacing[2],
              paddingHorizontal: spacing[3],
              borderRadius: borderRadius.md,
              backgroundColor: colors.surfaceSecondary,
              flexDirection: 'row',
              alignItems: 'center',
              gap: 8,
            }}
          >
            <Icon name="refresh" size={16} color={colors.textSecondary} />
            <Text style={{ color: colors.textSecondary, fontSize: typography.caption, flex: 1 }}>
              به‌روزرسانی انجام نشد؛ اطلاعات قبلی نمایش داده می‌شود. تلاش دوباره
            </Text>
          </TouchableOpacity>
        )}

        {/* Partner Ask Rithmo: available in EVERY state (even before linking or
            when sharing is off). The backend enforces partner role & consent
            (DEC-007) and never exposes raw owner data. */}
        <View
          style={[
            styles.askCardOuter,
            {
              backgroundColor: colors.surface,
              borderColor: colors.primaryLight,
              borderRadius: borderRadius.xl,
              padding: spacing[4],
              marginBottom: spacing[4],
            },
          ]}
        >
          <TouchableOpacity
            onPress={() => goToPartnerAsk()}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel="از ریتمو بپرس — راهنمای هوشمند همراهی و سلامت جنسی"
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
                درباره همراهی، چرخه، رابطه جنسی یا هر سؤالی که داری بپرس
              </Text>
            </View>
            <Icon name="chevron-left" size={20} color={colors.primary} />
          </TouchableOpacity>
          <View style={styles.askQuickRow}>
            {[
              { label: 'الان چطور کنارش باشم؟', q: 'الان چطور می‌توانم بهتر کنار شریکم باشم و از او حمایت کنم؟' },
              { label: 'رابطه جنسی و چرخه', q: 'درباره رابطه جنسی در طول چرخه و روزهای پریود چه چیزهایی را باید بدانم؟' },
              { label: 'کاهش میل و پی‌ام‌اس', q: 'چرا در بعضی روزهای چرخه میل جنسی تغییر می‌کند و چطور محترمانه برخورد کنم؟' },
            ].map((chip) => (
              <TouchableOpacity
                key={chip.label}
                onPress={() => goToPartnerAsk(chip.q)}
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

        {/* Partner Guide: useful with no link, no shared data and no new
            notification, so it is shown in EVERY state and never waits for
            the request above. Static content; it reads nothing about her. */}
        <PartnerGuideEntry />

        {/* The partner's OWN medicines and supplements (never hers): today's
            doses with one tap each, or a dismissible invitation. */}
        <TodayMedicationsCard partner style={{ marginTop: 0, marginBottom: spacing[4] }} />

        {body}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  themeRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 12 },
  themeIcon: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
    flexShrink: 0,
  },
  cycleStrip: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  suggestionRow: { flexDirection: 'row', alignItems: 'flex-start', gap: 4 },
  headRow: { flexDirection: 'row', alignItems: 'flex-start' },
  bell: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  bellDot: {
    position: 'absolute', top: 6, right: 6,
    width: 10, height: 10, borderRadius: 5, borderWidth: 2,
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
  askIconWrap: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
  },
  askQuickRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  askQuickChip: {
    paddingHorizontal: 12,
    paddingVertical: 7,
  },
});
