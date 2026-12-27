/**
 * TodayMedicationsCard — today's medications and supplements on Home.
 *
 * With medications: today's doses as a checklist (one tap = taken), how many
 * are left, and a link to all of them. Without: one quiet invitation to add a
 * supplement or medicine and get reminded; it can be dismissed for good
 * (AsyncStorage), and adding one later from the Medications screen brings the
 * card back by itself. Works the same for every owner: pregnant, not tracking
 * a period, irregular or menopausal. A partner gets the same card for their
 * own medicines (never hers). A medication reminder push opens the screen.
 */
import React, { memo, useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View, type StyleProp, type ViewStyle } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useNavigation } from '@react-navigation/native';
import { useTheme } from '@hooks/useTheme';
import { Card, Icon } from '@components/ui';
import { DoseList } from '@components/medications/DoseList';
import { AddMedicationSheet } from '@components/medications/AddMedicationSheet';
import { useMarkDose, useMedicationsToday } from '@hooks/queries/useMedications';
import { todayISO } from '@utils/dateUtils';
import { todayLine } from '@utils/medications';
import type { AsNeededMedication, DoseStatus, MedicationDose } from '@types/medication.types';

export const MEDICATION_INVITE_DISMISSED_KEY = 'medications_home_invite_dismissed';

interface Props {
  pregnant?: boolean;
  /** Partner account: their own medicines, partner copy and suggestions. */
  partner?: boolean;
  /** Outer spacing; defaults to a top margin for the owner's Home. */
  style?: StyleProp<ViewStyle>;
}

export const TodayMedicationsCard = memo(function TodayMedicationsCard({ pregnant = false, partner = false, style }: Props) {
  const { colors, spacing, typography } = useTheme();
  const navigation = useNavigation();
  const date = todayISO();
  const { data } = useMedicationsToday(date);
  const mark = useMarkDose();
  const [adding, setAdding] = useState(false);
  const [inviteDismissed, setInviteDismissed] = useState<boolean | null>(null);

  useEffect(() => {
    AsyncStorage.getItem(MEDICATION_INVITE_DISMISSED_KEY)
      .then((v) => setInviteDismissed(v === '1'))
      .catch(() => setInviteDismissed(false));
  }, []);

  if (!data) { return null; }

  const openAll = () =>
    (navigation as unknown as { navigate: (n: string, p?: object) => void })
      .navigate('HomeTab', { screen: 'Medications' });

  const onMark = (dose: MedicationDose, status: DoseStatus) =>
    mark.mutate({ medication_id: dose.medication_id, date, time: dose.time, status });
  const onTakeAsNeeded = (med: AsNeededMedication) =>
    mark.mutate({ medication_id: med.medication_id, date, time: null, status: 'taken' });

  const sheet = (
    <AddMedicationSheet visible={adding} onClose={() => setAdding(false)} pregnant={pregnant} partner={partner} />
  );

  // ── No medications yet: a dismissible invitation ──────────────────────────
  if (!data.has_medications) {
    if (inviteDismissed !== false) { return sheet; }
    const dismiss = () => {
      setInviteDismissed(true);
      AsyncStorage.setItem(MEDICATION_INVITE_DISMISSED_KEY, '1').catch(() => {});
    };
    return (
      <>
        <Card elevated={false} rounded="xl" style={[{ marginTop: spacing[3], padding: spacing[4] }, style]}>
          <View style={[styles.head, { gap: spacing[3] }]}>
            <View style={[styles.iconDot, { backgroundColor: colors.primaryLight }]}>
              <Icon name="pill" size={18} color={colors.primary} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={{ color: colors.textPrimary, fontSize: typography.bodySmall, fontWeight: '700' }}>
                {pregnant ? 'ویتامین‌های بارداری یادت نرود' : 'مکمل یا دارویی مصرف می‌کنی؟'}
              </Text>
              <Text style={{ color: colors.textSecondary, fontSize: typography.caption, marginTop: 2, lineHeight: 21 }}>
                {pregnant
                  ? 'اسید فولیک، آهن یا هر چه دکترت گفته را اضافه کن؛ سر وقت یادت می‌اندازیم.'
                  : partner
                    ? 'ویتامین، مکمل یا داروی خودت را اضافه کن؛ سر وقت یادت می‌اندازیم و با یک تیک ثبت می‌شود.'
                    : 'آهن، ویتامین D یا هر دارویی را اضافه کن؛ سر وقت یادت می‌اندازیم و با یک تیک ثبت می‌شود.'}
              </Text>
            </View>
            <TouchableOpacity onPress={dismiss} hitSlop={10} accessibilityRole="button" accessibilityLabel="بستن">
              <Icon name="close" size={18} color={colors.textTertiary} />
            </TouchableOpacity>
          </View>
          <TouchableOpacity
            onPress={() => setAdding(true)}
            accessibilityRole="button"
            style={[styles.cta, { borderColor: colors.primary, marginTop: spacing[3], paddingVertical: spacing[2] }]}
          >
            <Text style={{ color: colors.primary, fontSize: typography.bodySmall, fontWeight: '600' }}>
              افزودن دارو یا مکمل
            </Text>
          </TouchableOpacity>
        </Card>
        {sheet}
      </>
    );
  }

  // Medications exist but nothing is planned today (e.g. only weekly ones).
  if (data.doses.length === 0 && data.as_needed.length === 0) { return null; }

  const line = todayLine(data.doses);
  return (
    <Card elevated={false} rounded="xl" style={[{ marginTop: spacing[3], padding: spacing[4] }, style]}>
      <View style={[styles.head, { gap: spacing[2], marginBottom: spacing[3] }]}>
        <Icon name="pill" size={18} color={colors.primary} />
        <Text style={{ flex: 1, color: colors.textPrimary, fontSize: typography.bodySmall, fontWeight: '700' }}>
          داروهای امروز
        </Text>
        {line ? <Text style={{ color: colors.textTertiary, fontSize: typography.caption }}>{line}</Text> : null}
      </View>
      <DoseList
        doses={data.doses}
        asNeeded={data.as_needed}
        onMark={onMark}
        onTakeAsNeeded={onTakeAsNeeded}
        compact
      />
      <TouchableOpacity
        onPress={openAll}
        accessibilityRole="link"
        hitSlop={8}
        style={{ marginTop: spacing[3], alignSelf: 'flex-start' }}
      >
        <Text style={{ color: colors.primary, fontSize: typography.caption, fontWeight: '600' }}>همه‌ی داروها</Text>
      </TouchableOpacity>
    </Card>
  );
});

const styles = StyleSheet.create({
  head: { flexDirection: 'row', alignItems: 'center' },
  iconDot: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  cta: { borderWidth: 1, borderRadius: 999, alignItems: 'center' },
});
