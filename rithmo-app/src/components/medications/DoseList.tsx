/**
 * DoseList — today's medication doses as a checklist.
 *
 * One row per planned dose: tap the circle (or the row) to mark it taken,
 * tap again to undo. "جا انداختم" marks a dose skipped so it stops waiting.
 * "As needed" medications get a "+ یک بار" button that counts each time.
 * Used by the Home card and the Medications screen; it only renders, the
 * caller owns the mutation.
 */
import React, { memo } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useTheme } from '@hooks/useTheme';
import { Icon } from '@components/ui';
import { faTime } from '@utils/medications';
import { toFa } from '@utils/persian';
import type { AsNeededMedication, DoseStatus, MedicationDose } from '@types/medication.types';

interface Props {
  doses: MedicationDose[];
  asNeeded?: AsNeededMedication[];
  onMark: (dose: MedicationDose, status: DoseStatus) => void;
  onTakeAsNeeded?: (med: AsNeededMedication) => void;
  /** Hide the "skip" action (compact Home card). */
  compact?: boolean;
}

export const DoseList = memo(function DoseList({ doses, asNeeded = [], onMark, onTakeAsNeeded, compact }: Props) {
  const { colors, spacing, typography } = useTheme();

  return (
    <View style={{ gap: spacing[2] }}>
      {doses.map((dose, i) => {
        const taken = dose.status === 'taken';
        const skipped = dose.status === 'skipped';
        const when = dose.time ? `ساعت ${faTime(dose.time)}` : 'امروز';
        const label = `${dose.name}${dose.dosage ? `، ${dose.dosage}` : ''}، ${when}`;
        return (
          <View
            key={`${dose.medication_id}-${dose.time ?? 'u'}-${i}`}
            style={[styles.row, { gap: spacing[3] }]}
          >
            <TouchableOpacity
              onPress={() => onMark(dose, taken ? null : 'taken')}
              accessibilityRole="checkbox"
              accessibilityState={{ checked: taken }}
              accessibilityLabel={`${label}. ${taken ? 'خورده شد' : skipped ? 'جا افتاد' : 'هنوز ثبت نشده'}`}
              hitSlop={8}
              style={[styles.rowMain, { gap: spacing[3] }]}
            >
              <View
                style={[
                  styles.check,
                  {
                    borderColor: taken ? colors.success : colors.border,
                    backgroundColor: taken ? colors.success : 'transparent',
                  },
                ]}
              >
                {taken ? <Icon name="check" size={16} color={colors.textOnPrimary} /> : null}
              </View>
              <View style={{ flex: 1 }}>
                <Text
                  style={{
                    color: skipped ? colors.textTertiary : colors.textPrimary,
                    fontSize: typography.bodySmall,
                    fontWeight: '600',
                    textDecorationLine: skipped ? 'line-through' : 'none',
                  }}
                  numberOfLines={1}
                >
                  {dose.name}
                  {dose.dosage ? (
                    <Text style={{ color: colors.textSecondary, fontWeight: '400' }}>{`  ${dose.dosage}`}</Text>
                  ) : null}
                </Text>
                <Text style={{ color: colors.textTertiary, fontSize: typography.caption, marginTop: 2 }}>
                  {skipped ? `${when} · جا افتاد` : taken ? `${when} · خوردی` : when}
                </Text>
              </View>
            </TouchableOpacity>
            {!compact && dose.status === null ? (
              <TouchableOpacity
                onPress={() => onMark(dose, 'skipped')}
                accessibilityRole="button"
                accessibilityLabel={`${dose.name} را امروز جا انداختم`}
                hitSlop={8}
              >
                <Text style={{ color: colors.textTertiary, fontSize: typography.caption }}>جا انداختم</Text>
              </TouchableOpacity>
            ) : null}
            {skipped ? (
              <TouchableOpacity
                onPress={() => onMark(dose, null)}
                accessibilityRole="button"
                accessibilityLabel={`برگرداندن ${dose.name}`}
                hitSlop={8}
              >
                <Text style={{ color: colors.primary, fontSize: typography.caption }}>برگرداندن</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        );
      })}

      {asNeeded.map((med) => (
        <View key={`n-${med.medication_id}`} style={[styles.row, { gap: spacing[3] }]}>
          <View style={[styles.check, { borderColor: colors.border, borderStyle: 'dashed' }]}>
            <Icon name="pill" size={14} color={colors.textTertiary} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={{ color: colors.textPrimary, fontSize: typography.bodySmall, fontWeight: '600' }} numberOfLines={1}>
              {med.name}
            </Text>
            <Text style={{ color: colors.textTertiary, fontSize: typography.caption, marginTop: 2 }}>
              {med.taken_today > 0 ? `هر وقت لازم شد · امروز ${toFa(med.taken_today)} بار` : 'هر وقت لازم شد'}
            </Text>
          </View>
          {onTakeAsNeeded ? (
            <TouchableOpacity
              onPress={() => onTakeAsNeeded(med)}
              accessibilityRole="button"
              accessibilityLabel={`ثبت یک بار مصرف ${med.name}`}
              hitSlop={8}
              style={[styles.pill, { borderColor: colors.primary, paddingHorizontal: spacing[3] }]}
            >
              <Text style={{ color: colors.primary, fontSize: typography.caption, fontWeight: '600' }}>+ یک بار</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      ))}
    </View>
  );
});

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center' },
  rowMain: { flex: 1, flexDirection: 'row', alignItems: 'center' },
  check: {
    width: 26, height: 26, borderRadius: 13, borderWidth: 2,
    alignItems: 'center', justifyContent: 'center',
  },
  pill: { borderWidth: 1, borderRadius: 999, paddingVertical: 4 },
});
