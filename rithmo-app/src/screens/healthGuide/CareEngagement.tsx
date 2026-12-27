/**
 * CareEngagement - interactive, goal-driven cards for the Care tab (both sides
 * of the relationship).
 *
 * Strictly honors healthGuideContract.test.ts:
 *  - zero analytics calls or imports
 *  - no emojis, no em/en dashes, no diagnostic/certainty claims
 *  - private records stay private; conversation starters open editable drafts
 *    in PartnerMessages only when linked and never auto-send.
 */
import React, { useEffect, useState } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { useNavigation } from '@react-navigation/native';
import { useTheme } from '@hooks/useTheme';
import { useRole } from '@hooks/useRole';
import { useProfile } from '@hooks/queries/useProfile';
import { useCareKnowledge } from '@hooks/queries/useHealthGuide';
import type { CareKnowledgeItem } from '@api/services/healthGuideService';
import { Badge, Card } from '@components/ui';
import { toFa } from '@utils/persian';
import { draftRoute } from '@screens/home/partnerGuideNav';
import { resolveChatTarget } from '@screens/home/supportActions';
import {
  CARE_FOCUS_OPTIONS,
  COUPLE_CARE_STARTERS,
  type CareFocus,
} from './healthGuideLogic';

const CARE_FOCUS_STORAGE_KEY = 'rithmo_care_focus_v1';

const CATEGORY_LABELS_FA: Record<string, string> = {
  sexual_health: 'سلامت جنسی',
  contraception: 'پیشگیری',
  fertility: 'باروری',
  pregnancy_prep: 'آمادگی بارداری',
};

export function useCareFocus(): [CareFocus, (next: CareFocus) => void] {
  const [focus, setFocusState] = useState<CareFocus>('contraception');

  useEffect(() => {
    let mounted = true;
    AsyncStorage.getItem(CARE_FOCUS_STORAGE_KEY)
      .then((val) => {
        if (
          mounted
          && (val === 'contraception' || val === 'intimacy' || val === 'checks' || val === 'planning')
        ) {
          setFocusState(val);
        }
      })
      .catch(() => undefined);
    return () => { mounted = false; };
  }, []);

  const setFocus = (next: CareFocus) => {
    setFocusState(next);
    AsyncStorage.setItem(CARE_FOCUS_STORAGE_KEY, next).catch(() => undefined);
  };

  return [focus, setFocus];
}

export function CareFocusAndAskCard() {
  const { colors, spacing, typography, borderRadius } = useTheme();
  const { isPartner } = useRole();
  const navigation = useNavigation<any>();
  const [focus, setFocus] = useCareFocus();

  const active = CARE_FOCUS_OPTIONS.find((opt) => opt.key === focus) ?? CARE_FOCUS_OPTIONS[0];
  const subtitle = isPartner ? active.subtitlePartner : active.subtitleOwner;
  const prompts = isPartner ? active.partnerPrompts : active.ownerPrompts;

  const openAsk = (initialQuestion?: string) => {
    if (isPartner) {
      navigation.navigate('HomeTab', {
        screen: 'PartnerAskRithmo',
        params: initialQuestion ? { initialQuestion } : undefined,
      });
    } else {
      navigation.navigate('InsightsTab', {
        screen: 'AskRithmo',
        params: initialQuestion ? { initialQuestion } : undefined,
      });
    }
  };

  return (
    <Card
      style={{
        padding: spacing[4],
        marginBottom: spacing[4],
        borderWidth: 1,
        borderColor: colors.primaryLight,
      }}
    >
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing[2] }}>
        <Icon name="target" size={20} color={colors.primary} />
        <Text style={{ flex: 1, color: colors.textPrimary, fontSize: typography.base, fontWeight: '700' }}>
          تمرکز مراقبت من
        </Text>
      </View>
      <Text style={{ color: colors.textSecondary, fontSize: typography.caption, lineHeight: 20, marginTop: spacing[1] }}>
        {subtitle}
      </Text>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: spacing[3] }}>
        {CARE_FOCUS_OPTIONS.map((opt) => {
          const selected = opt.key === focus;
          return (
            <TouchableOpacity
              key={opt.key}
              onPress={() => setFocus(opt.key)}
              activeOpacity={0.8}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              style={{
                paddingHorizontal: 12,
                paddingVertical: 7,
                borderRadius: borderRadius.pill,
                backgroundColor: selected ? colors.primary : colors.surfaceSecondary,
              }}
            >
              <Text
                style={{
                  color: selected ? colors.textOnPrimary : colors.textSecondary,
                  fontSize: typography.caption,
                  fontWeight: selected ? '700' : '600',
                }}
              >
                {opt.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      <View style={{ height: 1, backgroundColor: colors.border, marginVertical: spacing[3] }} />

      <TouchableOpacity
        onPress={() => openAsk()}
        activeOpacity={0.85}
        accessibilityRole="button"
        accessibilityLabel="از ریتمو درباره سلامت جنسی و مراقبت بپرس"
        style={{ flexDirection: 'row', alignItems: 'center', gap: spacing[2] }}
      >
        <Icon name="creation" size={18} color={colors.primaryDark} />
        <Text style={{ flex: 1, color: colors.textPrimary, fontSize: typography.bodySmall, fontWeight: '700' }}>
          از ریتمو بپرس
        </Text>
        <Icon name="chevron-left" size={18} color={colors.primary} />
      </TouchableOpacity>

      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: spacing[2] }}>
        {prompts.map((p) => (
          <TouchableOpacity
            key={p.label}
            onPress={() => openAsk(p.q)}
            activeOpacity={0.8}
            accessibilityRole="button"
            style={{
              paddingHorizontal: 11,
              paddingVertical: 6,
              borderRadius: borderRadius.pill,
              backgroundColor: colors.primaryLighter,
            }}
          >
            <Text style={{ color: colors.primaryDark, fontSize: typography.caption, fontWeight: '600' }}>
              {p.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </Card>
  );
}

function CareKnowledgeRow({ item, last }: { item: CareKnowledgeItem; last: boolean }) {
  const { colors, spacing, typography } = useTheme();
  const [expanded, setExpanded] = useState(false);

  return (
    <View
      style={{
        paddingVertical: spacing[3],
        borderBottomWidth: last ? 0 : 1,
        borderBottomColor: colors.border,
      }}
    >
      <TouchableOpacity
        onPress={() => setExpanded((v) => !v)}
        activeOpacity={0.8}
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        style={{ flexDirection: 'row', alignItems: 'center', gap: spacing[3] }}
      >
        <Icon name="book-open-variant" size={20} color={colors.primary} />
        <View style={{ flex: 1 }}>
          <Text style={{ color: colors.textPrimary, fontSize: typography.bodySmall, fontWeight: '700', lineHeight: 22 }}>
            {item.title_fa}
          </Text>
          <Text style={{ color: colors.textSecondary, fontSize: typography.caption, lineHeight: 19, marginTop: 2 }}>
            {item.short_summary_fa}
          </Text>
        </View>
        <Icon name={expanded ? 'chevron-up' : 'chevron-down'} size={20} color={colors.textTertiary} />
      </TouchableOpacity>

      {expanded ? (
        <View style={{ marginTop: spacing[3], paddingTop: spacing[2], borderTopWidth: 1, borderTopColor: colors.border }}>
          <Text style={{ color: colors.textPrimary, fontSize: typography.bodySmall, lineHeight: 24 }}>
            {item.body_fa}
          </Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginTop: spacing[3] }}>
            <Badge label={CATEGORY_LABELS_FA[item.category] ?? item.category} variant="info" />
            <Text style={{ color: colors.textTertiary, fontSize: typography.micro }}>
              {`منبع: ${item.source_name}`}
            </Text>
          </View>
          {item.disclaimer_fa ? (
            <Text style={{ color: colors.textTertiary, fontSize: typography.micro, lineHeight: 17, marginTop: spacing[2] }}>
              {item.disclaimer_fa}
            </Text>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}

export function ExpandableArticleList({
  items,
  initialCount = 3,
  renderItem,
}: {
  items: any[];
  initialCount?: number;
  renderItem: (item: any, index: number, visibleItems: any[]) => React.ReactNode;
}) {
  const { colors, spacing, typography } = useTheme();
  const [showAll, setShowAll] = useState(false);
  const visible = showAll || items.length <= initialCount ? items : items.slice(0, initialCount);

  return (
    <Card noPadding style={{ paddingHorizontal: spacing[4] }}>
      {visible.map((item, idx) => renderItem(item, idx, visible))}
      {items.length > initialCount ? (
        <TouchableOpacity
          onPress={() => setShowAll((v) => !v)}
          activeOpacity={0.75}
          accessibilityRole="button"
          style={{
            flexDirection: 'row',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 6,
            paddingVertical: spacing[3],
            borderTopWidth: 1,
            borderTopColor: colors.border,
          }}
        >
          <Text style={{ color: colors.primary, fontSize: typography.caption, fontWeight: '700' }}>
            {showAll ? 'نمایش کمتر' : `مشاهده همه (${toFa(items.length)} مورد)`}
          </Text>
          <Icon name={showAll ? 'chevron-up' : 'chevron-down'} size={18} color={colors.primary} />
        </TouchableOpacity>
      ) : null}
    </Card>
  );
}

export function CareKnowledgeSection({ compact = false }: { compact?: boolean }) {
  const { colors, spacing, typography } = useTheme();
  const { data: items } = useCareKnowledge();
  const [focus] = useCareFocus();
  const [showAll, setShowAll] = useState(false);

  if (!items || items.length === 0) { return null; }

  const active = CARE_FOCUS_OPTIONS.find((opt) => opt.key === focus) ?? CARE_FOCUS_OPTIONS[0];
  const preferred = new Set(active.knowledgeCategories);
  const sorted = [...items].sort((a, b) => {
    const ap = preferred.has(a.category) ? 0 : 1;
    const bp = preferred.has(b.category) ? 0 : 1;
    return ap - bp;
  });
  const cap = compact ? 3 : 5;
  const visible = showAll || sorted.length <= cap ? sorted : sorted.slice(0, cap);

  return (
    <View style={{ marginBottom: spacing[3] }}>
      <Text style={{ color: colors.textTertiary, fontSize: typography.caption, fontWeight: '700', marginBottom: spacing[1] }}>
        دانستنی‌های علمی سلامت جنسی و مراقبت
      </Text>
      <Card noPadding style={{ paddingHorizontal: spacing[4] }}>
        {visible.map((item, idx) => (
          <CareKnowledgeRow key={item.id} item={item} last={idx === visible.length - 1} />
        ))}
        {sorted.length > cap ? (
          <TouchableOpacity
            onPress={() => setShowAll((v) => !v)}
            activeOpacity={0.75}
            accessibilityRole="button"
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'center',
              gap: 6,
              paddingVertical: spacing[3],
              borderTopWidth: 1,
              borderTopColor: colors.border,
            }}
          >
            <Text style={{ color: colors.primary, fontSize: typography.caption, fontWeight: '700' }}>
              {showAll ? 'نمایش کمتر' : `مشاهده همه (${toFa(sorted.length)} مورد)`}
            </Text>
            <Icon name={showAll ? 'chevron-up' : 'chevron-down'} size={18} color={colors.primary} />
          </TouchableOpacity>
        ) : null}
      </Card>
    </View>
  );
}

export function CoupleTalkCard() {
  const { colors, spacing, typography, borderRadius } = useTheme();
  const navigation = useNavigation<any>();
  const { data: profile } = useProfile();
  const [expanded, setExpanded] = useState(false);
  const chatTarget = resolveChatTarget(profile?.partners as any);

  const openDraft = (text: string) => {
    if (!chatTarget) { return; }
    const [tab, params] = draftRoute(chatTarget, text);
    navigation.navigate(tab as never, params as never);
  };

  return (
    <Card style={{ padding: spacing[4], marginTop: spacing[3] }}>
      <TouchableOpacity
        onPress={() => setExpanded((v) => !v)}
        activeOpacity={0.8}
        accessibilityRole="button"
        accessibilityState={{ expanded }}
        style={{ flexDirection: 'row', alignItems: 'center', gap: spacing[2] }}
      >
        <Icon name="heart-outline" size={20} color={colors.primary} />
        <View style={{ flex: 1 }}>
          <Text style={{ color: colors.textPrimary, fontSize: typography.bodySmall, fontWeight: '700' }}>
            گفت‌وگوی راحت با شریک
          </Text>
          <Text style={{ color: colors.textTertiary, fontSize: typography.caption, marginTop: 2 }}>
            {`${toFa(COUPLE_CARE_STARTERS.length)} پیشنهاد شروع گفت‌وگو (بدون ارسال خودکار)`}
          </Text>
        </View>
        <Icon name={expanded ? 'chevron-up' : 'chevron-down'} size={20} color={colors.textTertiary} />
      </TouchableOpacity>

      {expanded ? (
        <View style={{ gap: spacing[2], marginTop: spacing[3] }}>
          {COUPLE_CARE_STARTERS.map((s) => (
            <View
              key={s.id}
              style={{
                padding: spacing[3],
                borderRadius: borderRadius.md,
                backgroundColor: colors.surfaceSecondary,
              }}
            >
              <Text style={{ color: colors.textPrimary, fontSize: typography.caption, fontWeight: '700' }}>
                {s.title}
              </Text>
              <Text style={{ color: colors.textSecondary, fontSize: typography.caption, lineHeight: 20, marginTop: 4 }}>
                {`«${s.message}»`}
              </Text>
              {chatTarget ? (
                <TouchableOpacity
                  onPress={() => openDraft(s.message)}
                  activeOpacity={0.8}
                  accessibilityRole="button"
                  accessibilityLabel={`باز کردن پیش‌نویس پیام: ${s.title}`}
                  style={{ alignSelf: 'flex-start', flexDirection: 'row', alignItems: 'center', gap: 6, marginTop: spacing[2] }}
                >
                  <Icon name="message-text-outline" size={16} color={colors.primary} />
                  <Text style={{ color: colors.primary, fontSize: typography.caption, fontWeight: '700' }}>
                    باز کردن در پیام‌ها
                  </Text>
                </TouchableOpacity>
              ) : null}
            </View>
          ))}
        </View>
      ) : null}
    </Card>
  );
}
