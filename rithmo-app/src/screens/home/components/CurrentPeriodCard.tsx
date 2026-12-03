/**
 * CurrentPeriodCard — "what is recorded, and fix it right here".
 *
 * Always shows the LATEST recorded period on Home, so the last period is
 * never hard to find. Emphasis follows its age: in progress (with "ended
 * today" in one tap), just ended (within RECENT_DAYS), or older (calm, same
 * "edit dates" action). Dates are edited in a small sheet, not a separate
 * form. Renders nothing only when no period has been recorded.
 */
import React, { memo, useEffect, useMemo, useState } from 'react';
import { Modal, StyleSheet, Text, TouchableOpacity, TouchableWithoutFeedback, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import { useTheme } from '@hooks/useTheme';
import { Button, Icon } from '@components/ui';
import { PeriodQuickEditSheet } from '@components/cycle/PeriodQuickEditSheet';
import { usePatchPeriod, usePeriods } from '@hooks/queries/usePeriods';
import { useToast } from '../../../context/ToastContext';
import { todayISO } from '@utils/dateUtils';
import { faDateShort, toFa } from '@utils/persian';
import {
  describePeriodSpan,
  mapPeriodError,
  periodEndPromptKey,
  pickCurrentPeriod,
  shouldPromptPeriodEnd,
} from '@utils/periodCalendar';

interface Props {
  /** Render only while a period is in progress (Home); otherwise the latest
   *  period is always shown. */
  onlyOngoing?: boolean;
}

/**
 * Home: while a period is open on or after its usual last day (or was
 * forgotten), the card opens a pop-up by itself the first time the app is
 * opened that day, so the user is asked without looking for it. Any answer,
 * including "still going", keeps it closed until the next day.
 */
export const CurrentPeriodCard = memo(function CurrentPeriodCard({ onlyOngoing = false }: Props) {
  const { colors, spacing, typography, borderRadius } = useTheme();
  const navigation = useNavigation<any>();
  const toast = useToast();
  const { data: periods } = usePeriods();
  const patch = usePatchPeriod();
  const [editing, setEditing] = useState(false);
  const [prompting, setPrompting] = useState(false);
  const insets = useSafeAreaInsets();

  const today = todayISO();
  const current = useMemo(() => pickCurrentPeriod(periods as any[] | undefined, today), [periods, today]);

  const currentId = current?.id ?? null;
  const due = !!current && current.state === 'ongoing' && (current.askEnd || current.overdue);
  useEffect(() => {
    if (!due || currentId === null) {return;}
    let alive = true;
    AsyncStorage.getItem(periodEndPromptKey(currentId))
      .catch(() => null)
      .then((answeredOn) => {
        if (alive && shouldPromptPeriodEnd(current, answeredOn ?? null, today)) {setPrompting(true);}
      });
    return () => { alive = false; };
    // `current` is derived from these; re-check only when they change.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [due, currentId, today]);

  if (!current) {return null;}
  if (onlyOngoing && current.state !== 'ongoing') {return null;}

  const answerPrompt = () => {
    setPrompting(false);
    AsyncStorage.setItem(periodEndPromptKey(current.id), today).catch(() => undefined);
  };

  const ongoing = current.state === 'ongoing';

  const endToday = () => {
    patch.mutate(
      { id: current.id, data: { end_date: today } },
      {
        onSuccess: () =>
          toast.success('پایان دوره ثبت شد', 'اگر تاریخش درست نیست، «ویرایش تاریخ‌ها» را بزن.'),
        onError: (err: any) => toast.error('ثبت نشد', mapPeriodError(err).message),
      },
    );
  };

  // A period still open past its usual length + grace days was almost certainly
  // never ended: "day 74" would be false, and "ended today" would save a
  // weeks-long period, so ask for the real end date instead.
  const overdue = ongoing && current.overdue;
  const title = overdue
    ? 'پایان دوره‌ات ثبت نشده'
    : ongoing
    ? `دوره‌ی جاری · روز ${toFa(current.dayNumber)}`
    : current.state === 'recent'
    ? 'آخرین دوره‌ات تازه تمام شده'
    : 'آخرین دوره‌ی ثبت‌شده';
  const ago = overdue
    ? 'کِی تمام شد؟ تاریخ پایان را ثبت کن تا پیش‌بینی‌ها درست بمانند.'
    : current.askEnd
    ? `دوره‌هایت معمولاً ${toFa(current.usualLength)} روز است. اگر تمام شده، «امروز تمام شد» را بزن.`
    : current.state === 'past'
    ? `${toFa(current.daysSinceEnd)} روز پیش تمام شد`
    : null;
  const estimatedNote = current.endEstimated
    ? 'پایان این دوره را ریتمو بر اساس طول معمول دوره‌هایت ثبت کرد؛ اگر درست نیست، اصلاحش کن.'
    : null;

  return (
    <View
      style={[
        styles.card,
        {
          backgroundColor: colors.surface,
          borderColor: colors.border,
          borderRadius: borderRadius.xl,
          padding: spacing[4],
          marginTop: spacing[3],
        },
      ]}
    >
      {/* The period itself is the link: tapping the recorded dates opens the
          date editor, so correcting them is where the user already looks. */}
      <TouchableOpacity
        onPress={() => setEditing(true)}
        activeOpacity={0.7}
        accessibilityRole="button"
        accessibilityLabel={`${title}. ${describePeriodSpan({ start: current.start_date, end: current.end_date })}. برای ویرایش تاریخ‌ها لمس کن`}
        style={styles.headerRow}
      >
        {/* Same solid red as a recorded day on the calendar */}
        <View style={[styles.swatch, { backgroundColor: colors.menstrual }]} />
        <View style={{ flex: 1 }}>
          <Text style={[styles.title, { color: colors.textPrimary, fontSize: typography.base }]}>{title}</Text>
          <Text style={{ color: colors.textSecondary, fontSize: typography.sm, marginTop: 2 }}>
            {describePeriodSpan({ start: current.start_date, end: current.end_date })}
          </Text>
          {ago ? (
            <Text style={{ color: colors.textTertiary, fontSize: typography.xs, marginTop: 2 }}>{ago}</Text>
          ) : null}
          {estimatedNote ? (
            <Text style={{ color: colors.textTertiary, fontSize: typography.xs, marginTop: 2 }}>{estimatedNote}</Text>
          ) : null}
        </View>
        <View style={[styles.editHint, { backgroundColor: colors.surfaceSecondary }]}>
          <Icon name="pencil-outline" size={18} color={colors.primary} />
        </View>
      </TouchableOpacity>

      <View style={[styles.actions, { marginTop: spacing[3] }]}>
        {ongoing && !overdue ? (
          <View style={{ flex: 1 }}>
            <Button
              label="امروز تمام شد"
              onPress={endToday}
              loading={patch.isPending}
              disabled={patch.isPending}
              size="md"
              fullWidth
            />
          </View>
        ) : null}
        <View style={{ flex: 1 }}>
          <Button
            label={overdue ? 'ثبت تاریخ پایان' : 'ویرایش تاریخ‌ها'}
            onPress={() => setEditing(true)}
            variant={ongoing && !overdue ? 'secondary' : 'primary'}
            size="md"
            fullWidth
          />
        </View>
      </View>

      <Modal visible={prompting} transparent animationType="fade" onRequestClose={answerPrompt}>
        <TouchableWithoutFeedback onPress={answerPrompt} accessible={false}>
          <View style={[styles.backdrop, { backgroundColor: 'rgba(0,0,0,0.45)' }]} />
        </TouchableWithoutFeedback>
        <View
          style={[
            styles.sheet,
            {
              backgroundColor: colors.surface,
              borderTopLeftRadius: borderRadius.xl,
              borderTopRightRadius: borderRadius.xl,
              padding: spacing[5],
              paddingBottom: spacing[5] + insets.bottom,
            },
          ]}
          accessibilityViewIsModal
        >
          <View style={[styles.swatchLg, { backgroundColor: colors.menstrual }]} />
          <Text
            style={[styles.title, { color: colors.textPrimary, fontSize: typography.lg, marginTop: spacing[3] }]}
            accessibilityRole="header"
          >
            {overdue ? 'پایان دوره‌ات ثبت نشده' : 'دوره‌ات تمام شده؟'}
          </Text>
          <Text style={{ color: colors.textSecondary, fontSize: typography.sm, marginTop: spacing[2], lineHeight: 22 }}>
            {overdue
              ? `دوره‌ای که ${faDateShort(current.start_date)} شروع شد هنوز باز است. روزی را که تمام شد انتخاب کن تا پیش‌بینی‌ها درست بمانند.`
              : `امروز روز ${toFa(current.dayNumber)} دوره‌ات است و دوره‌هایت معمولاً ${toFa(current.usualLength)} روز طول می‌کشد.`}
          </Text>
          <View style={{ marginTop: spacing[4], gap: spacing[2] }}>
            {overdue ? (
              <Button
                label="انتخاب روز پایان"
                onPress={() => { answerPrompt(); setEditing(true); }}
                size="md"
                fullWidth
              />
            ) : (
              <>
                <Button
                  label="بله، امروز تمام شد"
                  onPress={() => { answerPrompt(); endToday(); }}
                  loading={patch.isPending}
                  disabled={patch.isPending}
                  size="md"
                  fullWidth
                />
                <Button
                  label="زودتر تمام شد، روزش را انتخاب می‌کنم"
                  onPress={() => { answerPrompt(); setEditing(true); }}
                  variant="secondary"
                  size="md"
                  fullWidth
                />
              </>
            )}
            <Button
              label={overdue ? 'بعداً' : 'نه، هنوز ادامه دارد'}
              onPress={answerPrompt}
              variant="ghost"
              size="md"
              fullWidth
            />
          </View>
        </View>
      </Modal>

      <PeriodQuickEditSheet
        visible={editing}
        period={current}
        onClose={() => setEditing(false)}
        onOpenFullEdit={(periodId) =>
          navigation.navigate('CycleTab', { screen: 'EditPeriod', params: { periodId } })
        }
      />
    </View>
  );
});

const styles = StyleSheet.create({
  card: { borderWidth: 1 },
  headerRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  swatch: { width: 16, height: 16, borderRadius: 8 },
  editHint: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  title: { fontWeight: '700' },
  actions: { flexDirection: 'row', gap: 12 },
  backdrop: { ...StyleSheet.absoluteFillObject },
  sheet: { position: 'absolute', left: 0, right: 0, bottom: 0 },
  swatchLg: { width: 24, height: 24, borderRadius: 12 },
});
