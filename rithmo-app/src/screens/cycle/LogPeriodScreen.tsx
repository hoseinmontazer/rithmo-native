import React, { useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  TextInput,
  Modal,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useNavigation, useRoute } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '@hooks/useTheme';
import { screen } from '@theme/spacing';
import { JalaliDatePicker } from '@components/cycle/JalaliDatePicker';
import { Button, Icon } from '@components/ui';
import {
  endRangeForOpenPeriod,
  mapPeriodError,
  overlapConflictFrom,
  suggestedEndForOverlap,
  usualLengthOf,
  MAX_PERIOD_DAYS,
} from '@utils/periodCalendar';
import type { CycleStackParamList } from '@navigation/types';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useCreatePeriod, usePatchPeriod, usePeriods } from '@hooks/queries/usePeriods';
import { usePregnancyStatus } from '@hooks/queries/usePregnancy';
import { useToast } from '../../context/ToastContext';
import { addDays, daysBetween, formatDateISO, todayISO } from '@utils/dateUtils';
import { faDate, faDateShort, toFa } from '@utils/persian';

interface ActivePeriodError {
  error: string;
  active_period_id: number;
  start_date: string;
}

type Props = NativeStackScreenProps<CycleStackParamList, 'LogPeriod'>;

const COMMON_SYMPTOMS = [
  'cramps',
  'headache',
  'fatigue',
  'bloating',
  'mood swings',
  'backache',
  'nausea',
  'insomnia',
];

const COMMON_MEDS = [
  'ibuprofen',
  'paracetamol',
  'heating pad',
  'aspirin',
  'naproxen',
];

const SYMPTOM_LABELS: Record<string, string> = {
  cramps: 'گرفتگی',
  headache: 'سردرد',
  fatigue: 'خستگی',
  bloating: 'نفخ',
  'mood swings': 'نوسان خلق',
  backache: 'درد کمر',
  nausea: 'تهوع',
  insomnia: 'بی‌خوابی',
};

const MED_LABELS: Record<string, string> = {
  ibuprofen: 'ایبوپروفن',
  paracetamol: 'استامینوفن',
  'heating pad': 'کیسه آب گرم',
  aspirin: 'آسپرین',
  naproxen: 'ناپروکسن',
};

// ── Custom Date Picker Sheet ──────────────────────────────────────────────────
function CustomDatePickerSheet({
  visible,
  selected,
  onClose,
  onSelect,
}: {
  visible: boolean;
  selected: Date;
  onClose: () => void;
  onSelect: (d: Date) => void;
}) {
  const { colors, spacing, typography, borderRadius } = useTheme();
  const today = new Date();

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.modalBackdrop}>
        <TouchableOpacity style={StyleSheet.absoluteFillObject} activeOpacity={1} onPress={onClose} />
        <View style={[styles.modalSheet, { backgroundColor: colors.surface, borderRadius: borderRadius.xl }]}>
          {/* Handle */}
          <View style={styles.modalHandleWrapper}>
            <View style={[styles.modalHandle, { backgroundColor: colors.border }]} />
          </View>

          {/* Title */}
          <View style={[styles.modalHeaderRow, { borderBottomColor: colors.border, padding: spacing[4] }]}>
            <Text style={[styles.modalTitle, { color: colors.textPrimary, fontSize: typography.base }]}>
              انتخاب تاریخ شروع
            </Text>
            <TouchableOpacity onPress={onClose} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} accessibilityRole="button" accessibilityLabel="بستن">
              <Icon name="close" size={20} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          {/* Month grid: any past day, picked directly */}
          <View style={{ padding: spacing[4] }}>
            <JalaliDatePicker
              value={formatDateISO(selected)}
              max={formatDateISO(today)}
              onSelect={(iso) => {
                onSelect(new Date(iso + 'T00:00:00'));
                onClose();
              }}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

// Dots drawn for the length summary; more days show as "+n".
const MAX_DOTS = 12;
// Longer than this is not a plausible period (the backend's own filter).
const MAX_PLAUSIBLE_DAYS = MAX_PERIOD_DAYS;

// ── End Active Period Sheet ──────────────────────────────────────────────────
// Shown when a new period is logged while an earlier one is still open. The
// end it offers is that period's usual end (never "today" by default: a period
// the user forgot to end would otherwise be saved weeks long), any day up to
// the day before the new start can be picked, and nothing that would overlap
// the new period is offered.
function EndPeriodSheet({
  visible,
  mode,
  activePeriodStartDate,
  currentEnd,
  predictedEnd,
  usualLength,
  newStartDate,
  onClose,
  onConfirm,
  onEndOnly,
}: {
  visible: boolean;
  /** active: the earlier period has no end yet. overlap: it is recorded as
   *  ending on or after the new start, so it has to be shortened. */
  mode: 'active' | 'overlap';
  activePeriodStartDate: string;
  /** Its recorded end (overlap mode only). */
  currentEnd: string | null;
  predictedEnd: string | null;
  /** The user's usual period length in days, offered as a one-tap choice. */
  usualLength: number;
  newStartDate: string;
  onClose: () => void;
  onConfirm: (endDate: string) => void;
  onEndOnly: (endDate: string) => void;
}) {
  const { colors, spacing, typography, borderRadius } = useTheme();
  const today = todayISO();
  const range = activePeriodStartDate
    ? endRangeForOpenPeriod({ start: activePeriodStartDate, predictedEnd, nextStart: newStartDate, today })
    : null;

  const [endDate, setEndDate] = useState(range?.suggested ?? today);
  const [showPicker, setShowPicker] = useState(false);

  React.useEffect(() => {
    if (visible) {
      setEndDate(range?.suggested ?? today);
      setShowPicker(false);
    }
    // Reset only when the sheet opens for a period.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, activePeriodStartDate, newStartDate]);

  const fmt = (iso: string) =>
    faDate(new Date(iso + 'T00:00:00'), { year: false });
  const startLabel = activePeriodStartDate ? faDateShort(activePeriodStartDate) : '';
  const lengthDays = range ? daysBetween(range.min, endDate) + 1 : 0;
  // The length recorded now (overlap mode), to show what the fix changes.
  const recordedLength =
    mode === 'overlap' && currentEnd && activePeriodStartDate
      ? daysBetween(activePeriodStartDate, currentEnd) + 1
      : null;
  const maxLength = range ? daysBetween(range.min, range.max) + 1 : 0;
  const canShorter = !!range && lengthDays > 1;
  const canLonger = !!range && lengthDays < maxLength;
  const usualFits = !!range && usualLength >= 1 && usualLength <= maxLength;
  const setLength = (days: number) => {
    if (!range) {return;}
    const clamped = Math.max(1, Math.min(days, maxLength));
    setEndDate(addDays(range.min, clamped - 1));
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.modalBackdrop}>
        <TouchableOpacity style={StyleSheet.absoluteFillObject} activeOpacity={1} onPress={onClose} />
        <View style={[styles.endPeriodSheet, { backgroundColor: colors.surface, borderRadius: borderRadius.xl }]}>
          {/* Header */}
          <View style={[styles.endPeriodHeader, { padding: spacing[4], borderBottomColor: colors.border }]}>
            <View>
              <Text style={[styles.modalTitle, { color: colors.textPrimary, fontSize: typography.base }]}>
                {mode === 'overlap' ? 'دوره‌ی قبلی با این تاریخ تداخل دارد' : 'پایان دوره‌ی قبلی ثبت نشده'}
              </Text>
              <Text style={[styles.modalSubtitle, { color: colors.textSecondary, fontSize: typography.xs, marginTop: 2 }]}>
                {mode === 'overlap' && currentEnd
                  ? `ثبت‌شده: از ${startLabel} تا ${faDateShort(currentEnd)}`
                  : `شروع: ${startLabel}`}
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }} accessibilityRole="button" accessibilityLabel="بستن">
              <Icon name="close" size={20} color={colors.textSecondary} />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.endPeriodScroll}>
            <View style={{ padding: spacing[4] }}>
            {/* Context Note */}
            <View style={[styles.endPeriodNote, { backgroundColor: colors.surfaceSecondary, borderRadius: borderRadius.md, padding: spacing[3], marginBottom: spacing[4] }]}>
              <Icon name="information-outline" size={16} color={colors.primary} />
              <Text style={[styles.endPeriodNoteText, { color: colors.textSecondary, fontSize: typography.xs }]}>
                {range && mode === 'overlap'
                  ? 'پایان دوره‌ی قبلی بعد از شروع دوره‌ی جدید ثبت شده. روزی را که واقعاً تمام شد انتخاب کن تا هر دو دوره درست ثبت شوند.'
                  : range
                  ? 'دوره‌ی قبلی‌ات کِی تمام شد؟ تاریخ پیشنهادی بر اساس طول معمول دوره‌هایت است؛ اگر درست نیست، روز دیگری انتخاب کن.'
                  : 'شروع دوره‌ی جدید باید بعد از شروع دوره‌ی قبلی باشد. تاریخ شروع را عوض کن یا دوره‌ی قبلی را ادامه بده.'}
              </Text>
            </View>

            {/* How long it was: dates, length and the user's usual, at a glance */}
            {range && (
              <View style={{ marginBottom: spacing[4] }}>
                <View style={[styles.summaryCard, { backgroundColor: colors.surfaceSecondary, borderRadius: borderRadius.lg, padding: spacing[3] }]}>
                  <View style={styles.summaryRow}>
                    <View style={styles.summaryCol}>
                      <Text style={{ color: colors.textTertiary, fontSize: typography.xs }}>شروع</Text>
                      <Text style={{ color: colors.textPrimary, fontSize: typography.sm, fontWeight: '700' }}>{fmt(range.min)}</Text>
                    </View>
                    <Icon name="arrow-left" size={16} color={colors.textTertiary} />
                    <View style={styles.summaryCol}>
                      <Text style={{ color: colors.textTertiary, fontSize: typography.xs }}>پایان</Text>
                      <Text style={{ color: colors.textPrimary, fontSize: typography.sm, fontWeight: '700' }}>{fmt(endDate)}</Text>
                    </View>
                    <View style={[styles.lengthBadge, { backgroundColor: colors.menstrual + '18', borderRadius: borderRadius.md }]}>
                      <Text style={{ color: colors.menstrual, fontSize: typography.lg, fontWeight: '800' }}>{toFa(lengthDays)}</Text>
                      <Text style={{ color: colors.menstrual, fontSize: typography.xs }}>روز</Text>
                    </View>
                  </View>

                  {/* One dot per day of bleeding */}
                  <View style={[styles.dotsRow, { marginTop: spacing[3] }]} accessible={false}>
                    {Array.from({ length: Math.min(lengthDays, MAX_DOTS) }).map((_, i) => (
                      <View key={i} style={[styles.dayDot, { backgroundColor: colors.menstrual }]} />
                    ))}
                    {lengthDays > MAX_DOTS && (
                      <Text style={{ color: colors.textTertiary, fontSize: typography.xs }}>{`+${toFa(lengthDays - MAX_DOTS)}`}</Text>
                    )}
                  </View>

                  {recordedLength !== null && recordedLength !== lengthDays && (
                    <Text style={{ color: colors.textSecondary, fontSize: typography.xs, marginTop: spacing[2] }}>
                      {`الان ${toFa(recordedLength)} روز ثبت شده؛ بعد از اصلاح ${toFa(lengthDays)} روز می‌شود.`}
                    </Text>
                  )}
                </View>

                {/* Length stepper: people remember "about six days" more easily than a date */}
                <Text style={[styles.fieldSectionLabel, { color: colors.textTertiary, fontSize: typography.xs, marginTop: spacing[4], marginBottom: spacing[2] }]}>
                  چند روز طول کشید؟
                </Text>
                <View style={styles.stepperRow}>
                  <TouchableOpacity
                    onPress={() => setLength(lengthDays - 1)}
                    disabled={!canShorter}
                    accessibilityRole="button"
                    accessibilityLabel="یک روز کمتر"
                    style={[styles.stepBtn, { borderColor: colors.border, borderRadius: borderRadius.md, opacity: canShorter ? 1 : 0.35 }]}
                  >
                    <Icon name="minus" size={20} color={colors.textPrimary} />
                  </TouchableOpacity>
                  <Text
                    style={[styles.stepValue, { color: colors.textPrimary, fontSize: typography.xl }]}
                    accessibilityLiveRegion="polite"
                  >
                    {`${toFa(lengthDays)} روز`}
                  </Text>
                  <TouchableOpacity
                    onPress={() => setLength(lengthDays + 1)}
                    disabled={!canLonger}
                    accessibilityRole="button"
                    accessibilityLabel="یک روز بیشتر"
                    style={[styles.stepBtn, { borderColor: colors.border, borderRadius: borderRadius.md, opacity: canLonger ? 1 : 0.35 }]}
                  >
                    <Icon name="plus" size={20} color={colors.textPrimary} />
                  </TouchableOpacity>
                </View>

                {/* Shortcuts */}
                <View style={[styles.quickDatesRow, { marginTop: spacing[3] }]}>
                  {usualFits && (
                    <TouchableOpacity
                      onPress={() => {
                        setLength(usualLength);
                        setShowPicker(false);
                      }}
                      accessibilityRole="button"
                      accessibilityState={{ selected: lengthDays === usualLength }}
                      style={[
                        styles.datePillBtn,
                        {
                          backgroundColor: lengthDays === usualLength ? colors.menstrual + '18' : colors.surfaceSecondary,
                          borderColor: lengthDays === usualLength ? colors.menstrual : colors.border,
                          borderRadius: borderRadius.md,
                          padding: spacing[2],
                        },
                      ]}
                    >
                      <Text style={[styles.datePillText, { color: lengthDays === usualLength ? colors.menstrual : colors.textPrimary, fontSize: typography.xs, fontWeight: '600' }]}>
                        {`طول معمول تو (${toFa(usualLength)} روز)`}
                      </Text>
                    </TouchableOpacity>
                  )}
                  <TouchableOpacity
                    onPress={() => setShowPicker((v) => !v)}
                    accessibilityRole="button"
                    style={[
                      styles.datePillBtn,
                      { backgroundColor: colors.surfaceSecondary, borderColor: colors.border, borderRadius: borderRadius.md, padding: spacing[2] },
                    ]}
                  >
                    <Text style={[styles.datePillText, { color: colors.primary, fontSize: typography.xs, fontWeight: '600' }]}>
                      {showPicker ? 'بستن تقویم' : 'انتخاب روز پایان از تقویم'}
                    </Text>
                  </TouchableOpacity>
                </View>
                {showPicker && (
                  <View style={{ marginTop: spacing[2] }}>
                    <JalaliDatePicker
                      value={endDate}
                      min={range.min}
                      max={range.max}
                      onSelect={(iso) => {
                        setEndDate(iso);
                        setShowPicker(false);
                      }}
                    />
                  </View>
                )}

                {/* An honest nudge when the length looks like a mistake */}
                {lengthDays > MAX_PLAUSIBLE_DAYS ? (
                  <View style={[styles.endPeriodNote, { backgroundColor: colors.warningBg, borderRadius: borderRadius.md, padding: spacing[3], marginTop: spacing[3] }]}>
                    <Icon name="alert-circle-outline" size={16} color={colors.warning} />
                    <Text style={[styles.endPeriodNoteText, { color: colors.warning, fontSize: typography.xs }]}>
                      {`دوره‌ی ${toFa(lengthDays)} روزه معمول نیست. اگر دقیق یادت نیست، «طول معمول تو» را بزن؛ بعداً هم می‌توانی اصلاحش کنی.`}
                    </Text>
                  </View>
                ) : (
                  <Text style={{ color: colors.textTertiary, fontSize: typography.xs, marginTop: spacing[3] }}>
                    دقیق یادت نیست؟ نزدیک‌ترین تخمین هم کافی است؛ بعداً از تقویم قابل اصلاح است.
                  </Text>
                )}
              </View>
            )}

            {/* Actions */}
            <View style={{ gap: spacing[2] }}>
              <Button
                label={
                  range
                    ? mode === 'overlap'
                      ? 'اصلاح دوره‌ی قبلی و ثبت دوره‌ی جدید'
                      : 'پایان و شروع دوره‌ی جدید'
                    : 'ادامه‌ی دوره‌ی فعال'
                }
                onPress={() => {
                  if (range) {
                    onConfirm(endDate);
                  } else {
                    onClose();
                  }
                }}
                size="md"
                fullWidth
              />

              {range && mode === 'active' && (
                <Button
                  label="فقط پایان دوره‌ی قبل"
                  onPress={() => onEndOnly(endDate)}
                  variant="outline"
                  size="md"
                  fullWidth
                />
              )}
            </View>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

// ── Main Screen ───────────────────────────────────────────────────────────────
export default function LogPeriodScreen() {
  const navigation = useNavigation<Props['navigation']>();
  const route = useRoute<Props['route']>();
  const { colors, spacing, typography, borderRadius } = useTheme();

  // A date handed over from the calendar ("log a period starting this day").
  // Never in the future: an actual period cannot start tomorrow.
  const [startDate, setStartDate] = useState(() => {
    const iso = route.params?.startDate;
    if (iso) {
      const d = new Date(iso + 'T00:00:00');
      if (!Number.isNaN(d.getTime()) && d <= new Date()) return d;
    }
    return new Date();
  });
  const [showCustomPicker, setShowCustomPicker] = useState(false);
  const [symptoms, setSymptoms] = useState<string[]>([]);
  const [medication, setMedication] = useState<string[]>([]);
  const [symptomsText, setSymptomsText] = useState('');
  const [medicationText, setMedicationText] = useState('');

  // Active period conflict state
  const [endPeriodSheet, setEndPeriodSheet] = useState<{
    visible: boolean;
    mode: 'active' | 'overlap';
    activePeriodId: number;
    activePeriodStartDate: string;
    /** overlap mode: the earlier period's recorded end and suggested new end. */
    currentEnd: string | null;
    suggestedEnd: string | null;
  }>({
    visible: false,
    mode: 'active',
    activePeriodId: 0,
    activePeriodStartDate: '',
    currentEnd: null,
    suggestedEnd: null,
  });

  const createMutation = useCreatePeriod();
  const patchMutation = usePatchPeriod();
  const { data: periodsList } = usePeriods();
  // The backend's predicted end of the open period: the sheet's suggestion.
  const activePredictedEnd: string | null =
    ((periodsList as any[] | undefined) ?? []).find((p: any) => p.id === endPeriodSheet.activePeriodId)
      ?.predicted_end_date ?? null;
  const toast = useToast();

  const toggleChip = (list: string[], setList: (v: string[]) => void, val: string) => {
    setList(list.includes(val) ? list.filter(x => x !== val) : [...list, val]);
  };

  const buildField = (chips: string[], text: string) => {
    const extra = text.trim() ? text.split(',').map(s => s.trim()).filter(Boolean) : [];
    const all = [...new Set([...chips, ...extra])];
    return all.length ? all.join(',') : undefined;
  };

  const handleSubmit = () => {
    createMutation.mutate(
      {
        start_date: formatDateISO(startDate),
        symptoms: buildField(symptoms, symptomsText),
        medication: buildField(medication, medicationText),
      },
      {
        onSuccess: () => {
          toast.success('ثبت دوره', 'ثبت چرخه‌ات انجام شد.');
          navigation.goBack();
        },
        onError: (error: any) => {
          const data = error?.response?.data as ActivePeriodError | undefined;
          // An earlier period recorded as ending on or after the new start
          // (typically one ended "today" by mistake): offer to shorten it
          // right here instead of leaving the user to find and fix it.
          const overlap = data?.active_period_id ? null : overlapConflictFrom(data);
          const newStart = formatDateISO(startDate);
          if (data?.active_period_id) {
            setEndPeriodSheet({
              visible: true,
              mode: 'active',
              activePeriodId: data.active_period_id,
              activePeriodStartDate: data.start_date,
              currentEnd: null,
              suggestedEnd: null,
            });
          } else if (overlap && overlap.start < newStart) {
            setEndPeriodSheet({
              visible: true,
              mode: 'overlap',
              activePeriodId: overlap.periodId,
              activePeriodStartDate: overlap.start,
              currentEnd: overlap.end,
              suggestedEnd: suggestedEndForOverlap(overlap, periodsList as any[] | undefined),
            });
          } else {
            toast.error('ثبت نشد', mapPeriodError(error).message);
          }
        },
      },
    );
  };

  const handleEndAndStartNew = (endDate: string) => {
    setEndPeriodSheet(s => ({ ...s, visible: false }));
    patchMutation.mutate(
      { id: endPeriodSheet.activePeriodId, data: { end_date: endDate } },
      {
        onSuccess: () => {
          createMutation.mutate(
            {
              start_date: formatDateISO(startDate),
              symptoms: buildField(symptoms, symptomsText),
              medication: buildField(medication, medicationText),
            },
            {
              onSuccess: () => {
                toast.success(
                  'ثبت دوره',
                  endPeriodSheet.mode === 'overlap'
                    ? 'دوره‌ی قبل اصلاح شد و دوره‌ی جدید ثبت شد.'
                    : 'دوره‌ی قبل پایان یافت و دوره‌ی جدید ثبت شد.',
                );
                navigation.goBack();
              },
              // The previous period is already closed at this point: say so,
              // so nobody wonders why it ended, and tell them what to do next.
              onError: (err: any) =>
                toast.error(
                  'دوره‌ی جدید ثبت نشد',
                  `دوره‌ی قبل پایان یافت اما دوره‌ی جدید ثبت نشد. ${mapPeriodError(err).message}`,
                ),
            },
          );
        },
        onError: (err: any) => {
          toast.error('پایان دوره ثبت نشد', mapPeriodError(err).message);
        },
      },
    );
  };

  const handleEndOnly = (endDate: string) => {
    setEndPeriodSheet(s => ({ ...s, visible: false }));
    patchMutation.mutate(
      { id: endPeriodSheet.activePeriodId, data: { end_date: endDate } },
      {
        onSuccess: () => {
          toast.success('پایان دوره', 'دوره‌ی فعال با موفقیت بسته شد.');
          navigation.goBack();
        },
        onError: (err: any) => {
          toast.error('پایان دوره ثبت نشد', mapPeriodError(err).message);
        },
      },
    );
  };

  const today = new Date();
  const yesterday = new Date();
  yesterday.setDate(today.getDate() - 1);
  const twoDaysAgo = new Date();
  twoDaysAgo.setDate(today.getDate() - 2);

  const isToday = startDate.toDateString() === today.toDateString();
  const isYesterday = startDate.toDateString() === yesterday.toDateString();
  const isTwoDaysAgo = startDate.toDateString() === twoDaysAgo.toDateString();
  const isCustom = !isToday && !isYesterday && !isTwoDaysAgo;

  const busy = createMutation.isPending || patchMutation.isPending;
  const { data: pregnancyStatus } = usePregnancyStatus();
  const pregnant = Boolean(pregnancyStatus?.has_active_pregnancy);

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: colors.background }]} edges={['bottom']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={{
          paddingHorizontal: screen.gutter,
          paddingTop: screen.top,
          paddingBottom: screen.bottom,
        }}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* Header Introduction */}
          <View style={{ marginBottom: spacing[4] }}>
            <Text style={[styles.headerSubtitle, { color: colors.textSecondary, fontSize: typography.sm }]}>
              {pregnant
                ? 'حالت بارداری روشن است. این ثبت فقط به تاریخچه‌ات اضافه می‌شود و پیش‌بینی چرخه را دوباره فعال نمی‌کند. برای ثبت یک علامت، می‌توانی از «ثبت سریع» هم استفاده کنی.'
                : 'تاریخ شروع دوره‌ی قاعدگیت را ثبت کن.'}
            </Text>
          </View>

          {/* ── 1. Start Date Selector ─────────────────────────────── */}
          <View style={{ marginBottom: spacing[5] }}>
            <Text style={[styles.fieldSectionLabel, { color: colors.textTertiary, fontSize: typography.xs, marginBottom: spacing[2] }]}>
              تاریخ شروع
            </Text>

            {/* Quick Relative Pills */}
            <View style={styles.quickDatesRow}>
              <TouchableOpacity
                onPress={() => setStartDate(today)}
                style={[
                  styles.quickDateTab,
                  {
                    backgroundColor: isToday ? colors.menstrual + '18' : colors.surfaceSecondary,
                    borderColor: isToday ? colors.menstrual : colors.border,
                    borderRadius: borderRadius.md,
                    padding: spacing[3],
                  },
                ]}
              >
                <Text style={[styles.quickDateLabel, { color: isToday ? colors.menstrual : colors.textPrimary, fontSize: typography.sm, fontWeight: isToday ? '700' : '500' }]}>
                  امروز
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => setStartDate(yesterday)}
                style={[
                  styles.quickDateTab,
                  {
                    backgroundColor: isYesterday ? colors.menstrual + '18' : colors.surfaceSecondary,
                    borderColor: isYesterday ? colors.menstrual : colors.border,
                    borderRadius: borderRadius.md,
                    padding: spacing[3],
                  },
                ]}
              >
                <Text style={[styles.quickDateLabel, { color: isYesterday ? colors.menstrual : colors.textPrimary, fontSize: typography.sm, fontWeight: isYesterday ? '700' : '500' }]}>
                  دیروز
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={() => setStartDate(twoDaysAgo)}
                style={[
                  styles.quickDateTab,
                  {
                    backgroundColor: isTwoDaysAgo ? colors.menstrual + '18' : colors.surfaceSecondary,
                    borderColor: isTwoDaysAgo ? colors.menstrual : colors.border,
                    borderRadius: borderRadius.md,
                    padding: spacing[3],
                  },
                ]}
              >
                <Text style={[styles.quickDateLabel, { color: isTwoDaysAgo ? colors.menstrual : colors.textPrimary, fontSize: typography.sm, fontWeight: isTwoDaysAgo ? '700' : '500' }]}>
                  ۲ روز پیش
                </Text>
              </TouchableOpacity>
            </View>

            {/* Custom Date Trigger Row */}
            <TouchableOpacity
              onPress={() => setShowCustomPicker(true)}
              activeOpacity={0.8}
              style={[
                styles.customDateTrigger,
                {
                  backgroundColor: isCustom ? colors.menstrual + '12' : colors.surfaceSecondary,
                  borderColor: isCustom ? colors.menstrual : colors.border,
                  borderRadius: borderRadius.md,
                  padding: spacing[3],
                  marginTop: spacing[2],
                },
              ]}
            >
              <View style={styles.customDateLeft}>
                <Icon name="calendar-range" size={18} color={isCustom ? colors.menstrual : colors.textSecondary} />
                <Text style={[styles.customDateLabel, { color: isCustom ? colors.menstrual : colors.textPrimary, fontSize: typography.sm, fontWeight: isCustom ? '700' : '500' }]}>
                  {isCustom
                    ? faDate(startDate, { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })
                    : 'انتخاب تاریخ دیگر…'}
                </Text>
              </View>
              <Icon name="chevron-right" size={18} color={colors.textTertiary} />
            </TouchableOpacity>

            <CustomDatePickerSheet
              visible={showCustomPicker}
              selected={startDate}
              onClose={() => setShowCustomPicker(false)}
              onSelect={setStartDate}
            />
          </View>

          {/* ── 2. Symptoms Selection ─────────────────────────────── */}
          <View style={{ marginBottom: spacing[5] }}>
            <View style={styles.sectionHeaderRow}>
              <Text style={[styles.fieldSectionLabel, { color: colors.textTertiary, fontSize: typography.xs }]}>
                علائم
              </Text>
              <Text style={[styles.optionalTag, { color: colors.textTertiary, fontSize: typography.xs }]}>
                اختیاری
              </Text>
            </View>

            <View style={styles.chipsWrap}>
              {COMMON_SYMPTOMS.map(s => {
                const active = symptoms.includes(s);
                return (
                  <TouchableOpacity
                    key={s}
                    onPress={() => toggleChip(symptoms, setSymptoms, s)}
                    activeOpacity={0.75}
                    style={[
                      styles.chipItem,
                      {
                        backgroundColor: active ? colors.menstrual + '18' : colors.surfaceSecondary,
                        borderColor: active ? colors.menstrual : colors.border,
                        borderRadius: borderRadius.pill,
                        paddingHorizontal: spacing[3],
                        paddingVertical: spacing[2],
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        {
                          color: active ? colors.menstrual : colors.textSecondary,
                          fontSize: typography.xs,
                          fontWeight: active ? '700' : '500',
                          textTransform: 'capitalize',
                        },
                      ]}
                    >
                      {SYMPTOM_LABELS[s] ?? s}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <TextInput
              style={[
                styles.textInputArea,
                {
                  backgroundColor: colors.surfaceSecondary,
                  borderColor: colors.border,
                  borderRadius: borderRadius.md,
                  color: colors.textPrimary,
                  fontSize: typography.sm,
                  padding: spacing[3],
                  marginTop: spacing[2],
                },
              ]}
              placeholder="سایر علائم (مثلا خستگی، تهوع)…"
              placeholderTextColor={colors.textTertiary}
              value={symptomsText}
              onChangeText={setSymptomsText}
              multiline
              numberOfLines={2}
            />
          </View>

          {/* ── 3. Medication Selection ───────────────────────────── */}
          <View style={{ marginBottom: spacing[6] }}>
            <View style={styles.sectionHeaderRow}>
              <Text style={[styles.fieldSectionLabel, { color: colors.textTertiary, fontSize: typography.xs }]}>
                دارو
              </Text>
              <Text style={[styles.optionalTag, { color: colors.textTertiary, fontSize: typography.xs }]}>
                اختیاری
              </Text>
            </View>

            <View style={styles.chipsWrap}>
              {COMMON_MEDS.map(m => {
                const active = medication.includes(m);
                return (
                  <TouchableOpacity
                    key={m}
                    onPress={() => toggleChip(medication, setMedication, m)}
                    activeOpacity={0.75}
                    style={[
                      styles.chipItem,
                      {
                        backgroundColor: active ? colors.primary + '18' : colors.surfaceSecondary,
                        borderColor: active ? colors.primary : colors.border,
                        borderRadius: borderRadius.pill,
                        paddingHorizontal: spacing[3],
                        paddingVertical: spacing[2],
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.chipText,
                        {
                          color: active ? colors.primary : colors.textSecondary,
                          fontSize: typography.xs,
                          fontWeight: active ? '700' : '500',
                          textTransform: 'capitalize',
                        },
                      ]}
                    >
                      {MED_LABELS[m] ?? m}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            <TextInput
              style={[
                styles.textInputArea,
                {
                  backgroundColor: colors.surfaceSecondary,
                  borderColor: colors.border,
                  borderRadius: borderRadius.md,
                  color: colors.textPrimary,
                  fontSize: typography.sm,
                  padding: spacing[3],
                  marginTop: spacing[2],
                },
              ]}
              placeholder="سایر داروهای مصرف‌شده…"
              placeholderTextColor={colors.textTertiary}
              value={medicationText}
              onChangeText={setMedicationText}
              multiline
              numberOfLines={2}
            />
          </View>

          {/* ── Submit & Cancel Actions ───────────────────────────── */}
          <View style={{ gap: spacing[2] }}>
            <Button
              label={busy ? 'در حال ذخیره…' : 'ذخیره‌ی ثبت دوره'}
              onPress={handleSubmit}
              disabled={busy}
              loading={busy}
              size="lg"
              fullWidth
            />
            <Button
              label="انصراف"
              onPress={() => navigation.goBack()}
              variant="ghost"
              size="md"
              fullWidth
            />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>

      {/* End Period Sheet */}
      <EndPeriodSheet
        visible={endPeriodSheet.visible}
        mode={endPeriodSheet.mode}
        activePeriodStartDate={endPeriodSheet.activePeriodStartDate}
        currentEnd={endPeriodSheet.currentEnd}
        onClose={() => setEndPeriodSheet(s => ({ ...s, visible: false }))}
        predictedEnd={endPeriodSheet.mode === 'overlap' ? endPeriodSheet.suggestedEnd : activePredictedEnd}
        usualLength={usualLengthOf(periodsList as any[] | undefined)}
        newStartDate={formatDateISO(startDate)}
        onConfirm={handleEndAndStartNew}
        onEndOnly={handleEndOnly}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  endPeriodScroll: { maxHeight: 600 },
  summaryCard: {},
  summaryRow: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  summaryCol: { flex: 1, gap: 2 },
  lengthBadge: { alignItems: 'center', justifyContent: 'center', paddingHorizontal: 12, paddingVertical: 6, minWidth: 56 },
  dotsRow: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  dayDot: { width: 12, height: 12, borderRadius: 6 },
  stepperRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  stepBtn: { width: 48, height: 48, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  stepValue: { fontWeight: '800', textAlign: 'center', flex: 1 },
  root: { flex: 1 },
  headerTitle: {
    fontWeight: '700',
  },
  headerSubtitle: {
    lineHeight: 18,
  },
  fieldSectionLabel: {
    fontWeight: '700',
    letterSpacing: 0.6,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  optionalTag: {
    fontWeight: '500',
  },
  quickDatesRow: {
    flexDirection: 'row',
    gap: 8,
  },
  quickDateTab: {
    flex: 1,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  quickDateLabel: {},
  customDateTrigger: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
  },
  customDateLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  customDateLabel: {},
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  chipItem: {
    borderWidth: 1,
  },
  chipText: {},
  textInputArea: {
    borderWidth: 1,
    minHeight: 64,
    textAlignVertical: 'top',
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.5)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    maxHeight: '75%',
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
  },
  modalHandleWrapper: {
    alignItems: 'center',
    paddingTop: 10,
    paddingBottom: 4,
  },
  modalHandle: {
    width: 36,
    height: 4,
    borderRadius: 2,
  },
  modalHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  modalTitle: {
    fontWeight: '700',
  },
  modalSubtitle: {
    fontWeight: '500',
  },
  dateListScroll: {
    maxHeight: 320,
  },
  dateOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  dateOptionText: {},
  todayTagText: {
    fontWeight: '600',
    marginTop: 1,
  },
  endPeriodSheet: {
    borderBottomLeftRadius: 0,
    borderBottomRightRadius: 0,
  },
  endPeriodHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  endPeriodNote: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
  },
  endPeriodNoteText: {
    flex: 1,
    lineHeight: 16,
  },
  datePillBtn: {
    flex: 1,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  datePillText: {
    textAlign: 'center',
  },
});
