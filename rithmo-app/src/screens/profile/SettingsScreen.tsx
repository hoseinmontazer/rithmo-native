import React, { useCallback, useEffect, useState } from 'react';
import {
  View, Text, ScrollView, StyleSheet, TouchableOpacity, Switch, Linking, Alert,
} from 'react-native';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { useTheme } from '@hooks/useTheme';
import { screen } from '@theme/spacing';
import { useThemeStore } from '@store/themeStore';
import {
  useNotificationPreferences,
  useSaveNotificationPreferences,
} from '@hooks/queries/useNotifications';
import { Card, Divider, LoadingState, AppIcon } from '@components/ui';
import { AppLockOverlay } from '@components/AppLockOverlay';
import { appLock } from '@utils/appLock';
import { toFa } from '@utils/persian';
import { track } from '@analytics';
import { syncLocalReminders } from '@services/localReminders';
import { useToday } from '@hooks/queries/useIntelligence';
import { usePregnancyStatus } from '@hooks/queries/usePregnancy';
import icons from '../../assets/icons';
import type { NotificationPreferences } from '@types/notification.types';

// eslint-disable-next-line @typescript-eslint/no-var-requires
const APP_VERSION: string = (() => {
  try {
    return String(require('../../../package.json').version || '1.0.0');
  } catch {
    return '1.0.0';
  }
})();

type ThemeMode = 'light' | 'dark' | 'system';

// ── Pref row with PNG icon ────────────────────────────────────────────────────

function PrefRow({
  iconSource,
  label,
  prefKey,
  value,
  onToggle,
  last,
}: {
  iconSource: ReturnType<typeof require>;
  label: string;
  prefKey: keyof NotificationPreferences;
  value: boolean;
  onToggle: (key: keyof NotificationPreferences, v: boolean) => void;
  last?: boolean;
}) {
  const { colors, spacing, typography, borderRadius } = useTheme();
  return (
    <>
      <View style={[styles.prefRow, { paddingVertical: spacing[3] }]}>
        <View style={styles.prefLeft}>
          {/* Icon container — no border */}
          <View
            style={{
              width: 36,
              height: 36,
              borderRadius: borderRadius.md,
              backgroundColor: colors.primaryLighter,
              alignItems: 'center',
              justifyContent: 'center',
              marginRight: spacing[3],
            }}
          >
            <AppIcon source={iconSource} size={20} />
          </View>
          <Text style={{ color: colors.textPrimary, fontSize: typography.sm }}>{label}</Text>
        </View>
        <Switch
          value={value}
          onValueChange={(v) => onToggle(prefKey, v)}
          trackColor={{ false: colors.border, true: colors.primary }}
          thumbColor={colors.surface}
          accessibilityLabel={label}
        />
      </View>
      {!last && <Divider />}
    </>
  );
}

// ── Main screen ───────────────────────────────────────────────────────────────

export default function SettingsScreen() {
  const { colors, spacing, typography, borderRadius } = useTheme();
  const { mode, setMode } = useThemeStore();
  const { data: prefs, isLoading } = useNotificationPreferences();
  const { mutate: savePrefs } = useSaveNotificationPreferences();
  const { data: today } = useToday(true);
  const { data: pregnancy } = usePregnancyStatus();
  const [pinEnabled, setPinEnabled] = useState(false);
  const [pinSetupOpen, setPinSetupOpen] = useState(false);

  useEffect(() => {
    appLock.isEnabled().then(setPinEnabled).catch(() => { /* non-fatal */ });
  }, []);

  const togglePref = useCallback(
    (key: keyof NotificationPreferences, value: boolean) => {
      savePrefs({ [key]: value });
      if (key === 'push_period_reminder' || key === 'push_wellness_reminder') {
        const nextPeriod = key === 'push_period_reminder' ? value : (prefs?.push_period_reminder ?? true);
        const nextDaily = key === 'push_wellness_reminder' ? value : (prefs?.push_wellness_reminder ?? false);
        syncLocalReminders({
          predictedNextPeriodISO: today?.state?.cycle?.predicted_next_period ?? null,
          isPregnant: Boolean(pregnancy?.has_active_pregnancy),
          periodReminderEnabled: nextPeriod,
          dailyCheckInReminderEnabled: nextDaily,
        }).catch(() => { /* best-effort */ });
      }
    },
    [savePrefs, prefs, today, pregnancy?.has_active_pregnancy],
  );

  const handleTogglePin = useCallback(async (next: boolean) => {
    if (next) {
      setPinSetupOpen(true);
      return;
    }
    Alert.alert('غیرفعال‌کردن قفل برنامه', 'آیا مطمئنی می‌خواهی رمز ۴ رقمی برنامه را برداری؟', [
      { text: 'انصراف', style: 'cancel' },
      {
        text: 'برداشتن رمز',
        style: 'destructive',
        onPress: async () => {
          await appLock.clearPin();
          setPinEnabled(false);
          track('app_lock_toggled', { enabled: false });
        },
      },
    ]);
  }, []);

  const THEME_OPTIONS: { label: string; value: ThemeMode; emoji: string }[] = [
    { label: 'روشن',   value: 'light',  emoji: '☀️' },
    { label: 'تاریک',  value: 'dark',   emoji: '🌙' },
    { label: 'سیستم', value: 'system', emoji: '📱' },
  ];

  if (isLoading) {return <LoadingState fullScreen />;}

  return (
    <ScrollView
      style={[styles.flex, { backgroundColor: colors.background }]}
      contentContainerStyle={{
          paddingHorizontal: screen.gutter,
          paddingTop: screen.top,
          paddingBottom: screen.bottom,
        }}
      showsVerticalScrollIndicator={false}
    >
      {/* ── Appearance ───────────────────────────────────────────────── */}
      <Card style={{ marginBottom: spacing[4] }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing[2], marginBottom: spacing[3] }}>
          <AppIcon source={icons.settings} size={20} />
          <Text style={[styles.sectionTitle, { color: colors.textPrimary, fontSize: typography.base, fontWeight: '600' }]}>
            ظاهر
          </Text>
        </View>
        <View style={styles.themeRow}>
          {THEME_OPTIONS.map((opt) => (
            <TouchableOpacity
              key={opt.value}
              onPress={() => setMode(opt.value)}
              accessibilityRole="radio"
              accessibilityState={{ selected: mode === opt.value }}
              style={[
                styles.themeOption,
                {
                  borderRadius: borderRadius.md,
                  padding: spacing[3],
                  borderWidth: 1.5,
                  borderColor: mode === opt.value ? colors.primary : colors.border,
                  backgroundColor: mode === opt.value ? colors.primaryLight : colors.surface,
                  flex: 1,
                  marginHorizontal: spacing[1],
                  alignItems: 'center',
                },
              ]}
            >
              <Text style={{ fontSize: typography.large }}>{opt.emoji}</Text>
              <Text style={{
                color: mode === opt.value ? colors.primary : colors.textSecondary,
                fontSize: typography.xs,
                fontWeight: '600',
                marginTop: spacing[1],
              }}>
                {opt.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      </Card>

      {/* ── Privacy / App Lock ───────────────────────────────────────── */}
      <Card style={{ marginBottom: spacing[4] }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing[2], marginBottom: spacing[3] }}>
          <Icon name="shield-lock-outline" size={20} color={colors.primary} />
          <Text style={[styles.sectionTitle, { color: colors.textPrimary, fontSize: typography.base, fontWeight: '600' }]}>
            حریم خصوصی و قفل برنامه
          </Text>
        </View>
        <View style={[styles.prefRow, { paddingVertical: spacing[2] }]}>
          <View style={{ flex: 1, marginEnd: spacing[3] }}>
            <Text style={{ color: colors.textPrimary, fontSize: typography.sm, fontWeight: '600' }}>
              قفل رمز ۴ رقمی
            </Text>
            <Text style={{ color: colors.textTertiary, fontSize: typography.xs, marginTop: 2, lineHeight: 18 }}>
              هنگام باز کردن ریتمو، برای محافظت از اطلاعاتت رمز ۴ رقمی می‌پرسد.
            </Text>
          </View>
          <Switch
            value={pinEnabled}
            onValueChange={handleTogglePin}
            trackColor={{ false: colors.border, true: colors.primary }}
            thumbColor={colors.surface}
            accessibilityLabel="قفل رمز ۴ رقمی برنامه"
          />
        </View>
      </Card>

      {/* ── Notifications & Reminders ─────────────────────────────────── */}
      <Card style={{ marginBottom: spacing[4] }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: spacing[2], marginBottom: spacing[3] }}>
          <AppIcon source={icons.pushNotification} size={20} />
          <Text style={[styles.sectionTitle, { color: colors.textPrimary, fontSize: typography.base, fontWeight: '600' }]}>
            اعلان‌ها و یادآورها
          </Text>
        </View>
        <PrefRow
          iconSource={icons.menstruation}
          label="یادآوری دوره"
          prefKey="push_period_reminder"
          value={prefs?.push_period_reminder ?? true}
          onToggle={togglePref}
        />
        <PrefRow
          iconSource={icons.fertilization}
          label="اعلان تخمک‌گذاری"
          prefKey="push_ovulation"
          value={prefs?.push_ovulation ?? true}
          onToggle={togglePref}
        />
        <PrefRow
          iconSource={icons.chat}
          label="پیام‌های شریک"
          prefKey="push_partner_message"
          value={prefs?.push_partner_message ?? true}
          onToggle={togglePref}
        />
        <PrefRow
          iconSource={icons.wellness}
          label="یادآوری چک‌این روزانه"
          prefKey="push_wellness_reminder"
          value={prefs?.push_wellness_reminder ?? false}
          onToggle={togglePref}
        />
        <PrefRow
          iconSource={icons.wellness}
          label="اعلان تغییرات سلامت"
          prefKey="push_health_change"
          value={prefs?.push_health_change ?? false}
          onToggle={togglePref}
          last
        />
      </Card>

      {/* ── About ────────────────────────────────────────────────────── */}
      <Card style={{ marginBottom: spacing[4] }}>
        <Text style={[styles.sectionTitle, { color: colors.textPrimary, fontSize: typography.base, fontWeight: '600', marginBottom: spacing[3] }]}>
          درباره
        </Text>
        <InfoRow label="نسخه" value={toFa(APP_VERSION)} colors={colors} typography={typography} />
        <Divider style={{ marginVertical: spacing[2] }} />
        <InfoRow label="سرور"  value="api.rithmo.ir" colors={colors} typography={typography} />
        <Divider style={{ marginVertical: spacing[2] }} />
        <InfoRow label="نوع بیلد" value="تولید"       colors={colors} typography={typography} />
        <Divider style={{ marginVertical: spacing[2] }} />
        {/* Icons8's free licence requires a live link to icons8.com from
            inside the app. This row is that link — it is an obligation, not
            decoration, so it must not be removed while the illustrated icons
            or the older colour PNG set ship. See
            `assets/icons/ICONS8-LICENCE.txt`, which also records the store
            listing credit that the codebase cannot enforce. */}
        <CreditRow
          label="آیکون‌ها"
          value="Icons8"
          url="https://icons8.com"
          colors={colors}
          typography={typography}
        />
      </Card>

      <AppLockOverlay
        visible={pinSetupOpen}
        mode="setup"
        onCancel={() => setPinSetupOpen(false)}
        onSuccess={() => {
          setPinSetupOpen(false);
          setPinEnabled(true);
          track('app_lock_toggled', { enabled: true });
        }}
      />

      <View style={{ height: spacing[8] }} />
    </ScrollView>
  );
}

/** An InfoRow whose value opens an external page. */
function CreditRow({ label, value, url, colors, typography }: {
  label: string; value: string; url: string; colors: any; typography: any;
}) {
  return (
    <TouchableOpacity
      onPress={() => { Linking.openURL(url).catch(() => { /* no browser */ }); }}
      accessibilityRole="link"
      accessibilityLabel={`${label}: ${value}`}
      style={{ flexDirection: 'row', justifyContent: 'space-between' }}
    >
      <Text style={{ color: colors.textSecondary, fontSize: typography.sm }}>{label}</Text>
      <Text
        style={{
          color: colors.primary,
          fontSize: typography.sm,
          fontWeight: '600',
          textDecorationLine: 'underline',
        }}
      >
        {value}
      </Text>
    </TouchableOpacity>
  );
}

function InfoRow({ label, value, colors, typography }: {
  label: string; value: string; colors: any; typography: any;
}) {
  return (
    <View style={{ flexDirection: 'row', justifyContent: 'space-between' }}>
      <Text style={{ color: colors.textSecondary, fontSize: typography.sm }}>{label}</Text>
      <Text style={{ color: colors.textPrimary, fontSize: typography.sm, fontWeight: '500' }}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  flex:         { flex: 1 },
  sectionTitle: {},
  themeRow:     { flexDirection: 'row', marginHorizontal: -4 },
  themeOption:  {},
  prefRow:      { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  prefLeft:     { flexDirection: 'row', alignItems: 'center', flex: 1 },
});
