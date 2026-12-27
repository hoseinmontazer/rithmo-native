/**
 * MedicationsScreen — "داروهای من".
 *
 * Top: today's doses as a checklist (tap = taken, "جا انداختم" = skipped) and
 * how this week went. Below: every medication with how often and when it is
 * reminded, to edit, pause/resume or delete. Adding is the two-step
 * AddMedicationSheet (a typed name is enough; no catalog). For every owner:
 * pregnant, menopausal, irregular or not tracking a period at all.
 * A medication reminder push opens this screen.
 */
import React, { useCallback, useMemo, useState } from 'react';
import { Alert, RefreshControl, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useTheme } from '@hooks/useTheme';
import { screen } from '@theme/spacing';
import { Button, Card, Icon, LoadingState } from '@components/ui';
import { DoseList } from '@components/medications/DoseList';
import { AddMedicationSheet } from '@components/medications/AddMedicationSheet';
import {
  useDeleteUserMedication,
  useMarkDose,
  useMedicationsToday,
  usePatchUserMedication,
  useUserMedications,
} from '@hooks/queries/useMedications';
import { usePregnancyStatus } from '@hooks/queries/usePregnancy';
import { useRole } from '@hooks/useRole';
import { todayISO } from '@utils/dateUtils';
import { faTime, frequencyLabel, weekLine } from '@utils/medications';
import { toFa } from '@utils/persian';
import type { AsNeededMedication, DoseStatus, MedicationDose, UserMedication } from '@types/medication.types';

export default function MedicationsScreen() {
  const { colors, spacing, typography } = useTheme();
  const date = todayISO();
  const { data: today, refetch: refetchToday } = useMedicationsToday(date);
  const { data: medications, isLoading, refetch: refetchMeds } = useUserMedications();
  const { data: pregnancy } = usePregnancyStatus();
  // Partners keep their own medicines here too (reached from their Home).
  const { isPartner } = useRole();
  const mark = useMarkDose();
  const patch = usePatchUserMedication();
  const remove = useDeleteUserMedication();

  const [sheetOpen, setSheetOpen] = useState(false);
  const [editing, setEditing] = useState<UserMedication | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const active = useMemo(() => (medications ?? []).filter((m) => m.is_active), [medications]);
  const paused = useMemo(() => (medications ?? []).filter((m) => !m.is_active), [medications]);
  const names = useMemo(() => (medications ?? []).map((m) => m.medication_name || m.custom_name), [medications]);

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await Promise.allSettled([refetchMeds(), refetchToday()]);
    setRefreshing(false);
  }, [refetchMeds, refetchToday]);

  const onMark = (dose: MedicationDose, status: DoseStatus) =>
    mark.mutate({ medication_id: dose.medication_id, date, time: dose.time, status });
  const onTakeAsNeeded = (med: AsNeededMedication) =>
    mark.mutate({ medication_id: med.medication_id, date, time: null, status: 'taken' });

  const openAdd = () => { setEditing(null); setSheetOpen(true); };
  const openEdit = (med: UserMedication) => { setEditing(med); setSheetOpen(true); };

  const confirmDelete = (med: UserMedication) => {
    const name = med.medication_name || med.custom_name;
    Alert.alert('حذف دارو', `«${name}» و یادآورهایش حذف شود؟`, [
      { text: 'انصراف', style: 'cancel' },
      {
        text: 'حذف',
        style: 'destructive',
        onPress: () => remove.mutate(med.id),
      },
    ]);
  };

  if (isLoading && !medications) {
    return <LoadingState message="در حال بارگذاری..." />;
  }

  const week = weekLine(today?.week);
  const hasToday = (today?.doses.length ?? 0) + (today?.as_needed.length ?? 0) > 0;

  const medCard = (med: UserMedication) => {
    const name = med.medication_name || med.custom_name;
    const times = med.reminder_times ?? [];
    const when = med.frequency === 'as_needed' || times.length === 0
      ? frequencyLabel(med.frequency)
      : `${frequencyLabel(med.frequency)} · ${times.map(faTime).join('، ')}`;
    return (
      <Card key={med.id} elevated={false} rounded="xl" style={{ padding: spacing[4], marginBottom: spacing[2] }}>
        <View style={[styles.row, { gap: spacing[3] }]}>
          <View style={[styles.iconDot, { backgroundColor: med.is_active ? colors.primaryLight : colors.surfaceSecondary }]}>
            <Icon name="pill" size={18} color={med.is_active ? colors.primary : colors.textTertiary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.textPrimary, fontSize: typography.bodySmall, fontWeight: '700' }} numberOfLines={1}>
              {name}
              {med.dosage ? <Text style={{ color: colors.textSecondary, fontWeight: '400' }}>{`  ${med.dosage}`}</Text> : null}
            </Text>
            <Text style={{ color: colors.textTertiary, fontSize: typography.caption, marginTop: 2 }}>
              {med.is_active ? when : 'متوقف شده'}
            </Text>
          </View>
        </View>
        <View style={[styles.row, { gap: spacing[4], marginTop: spacing[3] }]}>
          {med.is_active ? (
            <TouchableOpacity onPress={() => openEdit(med)} accessibilityRole="button" accessibilityLabel={`ویرایش ${name}`} hitSlop={8}>
              <Text style={{ color: colors.primary, fontSize: typography.caption, fontWeight: '600' }}>ویرایش</Text>
            </TouchableOpacity>
          ) : null}
          <TouchableOpacity
            onPress={() => patch.mutate({ id: med.id, data: { is_active: !med.is_active } })}
            accessibilityRole="button"
            accessibilityLabel={med.is_active ? `توقف ${name}` : `ادامه‌ی ${name}`}
            hitSlop={8}
          >
            <Text style={{ color: colors.textSecondary, fontSize: typography.caption, fontWeight: '600' }}>
              {med.is_active ? 'دیگر مصرف نمی‌کنم' : 'دوباره شروع کردم'}
            </Text>
          </TouchableOpacity>
          <TouchableOpacity onPress={() => confirmDelete(med)} accessibilityRole="button" accessibilityLabel={`حذف ${name}`} hitSlop={8}>
            <Text style={{ color: colors.error, fontSize: typography.caption, fontWeight: '600' }}>حذف</Text>
          </TouchableOpacity>
        </View>
      </Card>
    );
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView
        contentContainerStyle={{
          paddingHorizontal: screen.gutter,
          paddingTop: screen.top,
          paddingBottom: screen.bottom,
        }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
      >
        {/* ── Today ─────────────────────────────────────────────────── */}
        <Text style={[styles.heading, { color: colors.textPrimary, fontSize: typography.body }]} accessibilityRole="header">
          امروز
        </Text>
        <Card elevated={false} rounded="xl" style={{ padding: spacing[4], marginTop: spacing[2] }}>
          {hasToday && today ? (
            <DoseList doses={today.doses} asNeeded={today.as_needed} onMark={onMark} onTakeAsNeeded={onTakeAsNeeded} />
          ) : (
            <Text style={{ color: colors.textSecondary, fontSize: typography.caption, lineHeight: 22 }}>
              {active.length === 0
                ? 'هنوز دارو یا مکملی اضافه نکرده‌ای. هر چه اضافه کنی، این‌جا و در صفحه‌ی اصلی با یک تیک ثبت می‌شود.'
                : 'برای امروز نوبتی برنامه‌ریزی نشده.'}
            </Text>
          )}
          {week ? (
            <Text style={{ color: colors.textTertiary, fontSize: typography.caption, marginTop: spacing[3] }}>{week}</Text>
          ) : null}
        </Card>

        <Button
          label="افزودن دارو یا مکمل"
          onPress={openAdd}
          size="md"
          fullWidth
          icon={<Icon name="plus" size={16} color={colors.textOnPrimary} />}
          style={{ marginTop: spacing[4] }}
        />

        {/* ── All medications ───────────────────────────────────────── */}
        {active.length > 0 ? (
          <>
            <Text style={[styles.heading, { color: colors.textPrimary, fontSize: typography.body, marginTop: spacing[6] }]} accessibilityRole="header">
              {`داروهای من (${toFa(active.length)})`}
            </Text>
            <View style={{ marginTop: spacing[2] }}>{active.map(medCard)}</View>
          </>
        ) : null}
        {paused.length > 0 ? (
          <>
            <Text style={[styles.heading, { color: colors.textSecondary, fontSize: typography.bodySmall, marginTop: spacing[5] }]}>
              متوقف‌شده
            </Text>
            <View style={{ marginTop: spacing[2] }}>{paused.map(medCard)}</View>
          </>
        ) : null}

        <Text style={{ color: colors.textTertiary, fontSize: typography.micro, marginTop: spacing[6], lineHeight: 18 }}>
          ریتمو مقدار یا نوع دارو را تجویز نمی‌کند. برای شروع، تغییر یا قطع هر دارو با پزشک خودت مشورت کن.
        </Text>
      </ScrollView>

      <AddMedicationSheet
        visible={sheetOpen}
        onClose={() => { setSheetOpen(false); setEditing(null); }}
        pregnant={!isPartner && Boolean(pregnancy?.has_active_pregnancy)}
        partner={isPartner}
        existingNames={names}
        editing={editing}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  heading: { fontWeight: '700' },
  row: { flexDirection: 'row', alignItems: 'center' },
  iconDot: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
});
