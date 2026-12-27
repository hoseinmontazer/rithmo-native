/**
 * AddMedicationSheet — add a medication or supplement in two short steps.
 *
 * 1. What: type a name or tap a suggestion (dose optional).
 * 2. When: how often, and the reminder times (prefilled, -/+ 30 minutes).
 *    A reminder at those times is on by default; "as needed" has none.
 *
 * No catalog lookup: the name is what the user calls it. Also edits an
 * existing medication (name, dose, how often, times) when `editing` is given.
 */
import React, { useEffect, useMemo, useState } from 'react';
import {
  Dimensions,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useTheme } from '@hooks/useTheme';
import { Button, Icon } from '@components/ui';
import { useCreateUserMedication, usePatchUserMedication } from '@hooks/queries/useMedications';
import { useToast } from '../../context/ToastContext';
import {
  FREQUENCY_OPTIONS,
  faTime,
  nameSuggestions,
  shiftTime,
  utcOffsetMinutes,
} from '@utils/medications';
import type { UserMedication } from '@types/medication.types';

interface Props {
  visible: boolean;
  onClose: () => void;
  pregnant?: boolean;
  /** Partner account: their own medicines, partner name suggestions. */
  partner?: boolean;
  /** Names the user already has, left out of the suggestions. */
  existingNames?: string[];
  /** Edit this medication instead of adding a new one. */
  editing?: UserMedication | null;
}

type Step = 'what' | 'when';

/**
 * Bottom inset that keeps the sheet above the Android keyboard. A Modal is its
 * own window and adjustResize does not always reach it, so the keyboard would
 * cover the inputs. The window shrinkage already applied (if any) is
 * subtracted, so the sheet is never lifted twice.
 */
function useAndroidKeyboardInset(): { inset: number; height: number; onLayout: (h: number) => void } {
  const [kb, setKb] = useState(0);
  const [base, setBase] = useState(0);
  const [current, setCurrent] = useState(0);
  useEffect(() => {
    if (Platform.OS !== 'android') { return undefined; }
    const show = Keyboard.addListener('keyboardDidShow', (e) => setKb(e.endCoordinates.height));
    const hide = Keyboard.addListener('keyboardDidHide', () => setKb(0));
    return () => { show.remove(); hide.remove(); };
  }, []);
  const onLayout = (h: number) => {
    setCurrent(h);
    // Full height = the tallest seen (layout may land before keyboardDidShow).
    setBase((b) => Math.max(b, h));
  };
  const shrunk = base > 0 && current > 0 ? Math.max(0, base - current) : 0;
  return { inset: kb > 0 ? Math.max(0, kb - shrunk) : 0, height: current, onLayout };
}

export function AddMedicationSheet({ visible, onClose, pregnant = false, partner = false, existingNames = [], editing }: Props) {
  const { colors, spacing, typography, borderRadius } = useTheme();
  const insets = useSafeAreaInsets();
  const keyboard = useAndroidKeyboardInset();
  // The modal window extends under a 3-button navigation bar while safe-area
  // insets report 0 inside it, which hid the footer button (as in
  // ConfirmSheet). Reserve that gap; with the keyboard up, the keyboard inset
  // already covers it.
  const navBarGap =
    Platform.OS === 'android'
      ? Math.max(0, Dimensions.get('screen').height - Dimensions.get('window').height)
      : 0;
  const bottomGap = keyboard.inset > 0 ? keyboard.inset : Math.max(navBarGap, insets.bottom);
  const toast = useToast();
  const create = useCreateUserMedication();
  const patch = usePatchUserMedication();

  const [step, setStep] = useState<Step>('what');
  const [name, setName] = useState('');
  const [dosage, setDosage] = useState('');
  const [frequency, setFrequency] = useState('daily');
  const [times, setTimes] = useState<string[]>(['09:00']);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!visible) { return; }
    setStep('what');
    setError('');
    if (editing) {
      setName(editing.medication_name || editing.custom_name);
      setDosage(editing.dosage ?? '');
      const known = FREQUENCY_OPTIONS.some((f) => f.key === editing.frequency);
      setFrequency(known ? editing.frequency : 'daily');
      setTimes(editing.reminder_times?.length ? editing.reminder_times : known
        ? FREQUENCY_OPTIONS.find((f) => f.key === editing.frequency)!.defaultTimes
        : ['09:00']);
    } else {
      setName('');
      setDosage('');
      setFrequency('daily');
      setTimes(['09:00']);
    }
  }, [visible, editing]);

  const suggestions = useMemo(() => nameSuggestions(pregnant, existingNames, partner), [pregnant, existingNames, partner]);
  const saving = create.isPending || patch.isPending;

  const pickFrequency = (key: string) => {
    setFrequency(key);
    setTimes(FREQUENCY_OPTIONS.find((f) => f.key === key)?.defaultTimes ?? []);
  };

  const next = () => {
    if (!name.trim()) { setError('اسم دارو یا مکمل را بنویس.'); return; }
    setError('');
    setStep('when');
  };

  const save = async () => {
    const body = {
      custom_name: name.trim(),
      dosage: dosage.trim(),
      frequency,
      reminder_times: frequency === 'as_needed' ? [] : times,
      utc_offset_minutes: utcOffsetMinutes(),
    };
    try {
      if (editing) {
        await patch.mutateAsync({ id: editing.id, data: body });
        toast.success('ذخیره شد');
      } else {
        await create.mutateAsync(body);
        toast.success(
          `${name.trim()} اضافه شد`,
          body.reminder_times.length ? 'سر وقت یادت می‌اندازیم.' : undefined,
        );
      }
      onClose();
    } catch (err: any) {
      const data = err?.response?.data ?? {};
      const msg = data.medication
        ? 'این دارو را قبلاً اضافه کرده‌ای.'
        : data.dosage
          ? 'مقدار مصرف باید با عدد شروع شود، مثلاً «۱ عدد».'
          : 'ذخیره نشد. دوباره امتحان کن.';
      setError(msg);
      if (data.dosage) { setStep('what'); }
    }
  };

  const chip = (label: string, selected: boolean, onPress: () => void, key?: string) => (
    <TouchableOpacity
      key={key ?? label}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={[
        styles.chip,
        {
          borderColor: selected ? colors.primary : colors.border,
          backgroundColor: selected ? colors.primaryLight : 'transparent',
          paddingHorizontal: spacing[3],
        },
      ]}
    >
      <Text style={{ color: colors.textPrimary, fontSize: typography.caption }}>{label}</Text>
    </TouchableOpacity>
  );

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <TouchableWithoutFeedback onPress={onClose} accessible={false}>
        <View style={[StyleSheet.absoluteFillObject, { backgroundColor: 'rgba(0,0,0,0.45)' }]} />
      </TouchableWithoutFeedback>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={[styles.sheetWrap, { paddingBottom: bottomGap }]}
        onLayout={(e) => keyboard.onLayout(e.nativeEvent.layout.height)}
      >
        <View
          style={{
            backgroundColor: colors.surface,
            borderTopLeftRadius: borderRadius.xl,
            borderTopRightRadius: borderRadius.xl,
            padding: spacing[5],
            paddingBottom: spacing[5],
            // The space actually left above the keyboard, so the footer
            // buttons below the scroll area are never pushed off screen.
            maxHeight: keyboard.height > 0
              ? Math.max(240, (keyboard.height - bottomGap) * 0.9)
              : '90%',
          }}
          accessibilityViewIsModal
        >
          <ScrollView keyboardShouldPersistTaps="handled" style={{ flexShrink: 1 }}>
            <Text style={{ color: colors.textTertiary, fontSize: typography.micro }}>
              {step === 'what' ? 'قدم ۱ از ۲' : 'قدم ۲ از ۲'}
            </Text>
            <Text
              style={{ color: colors.textPrimary, fontSize: typography.lg, fontWeight: '700', marginTop: spacing[1] }}
              accessibilityRole="header"
            >
              {step === 'what'
                ? (editing ? 'ویرایش دارو' : 'چه دارو یا مکملی؟')
                : 'چند بار و چه ساعتی؟'}
            </Text>

            {step === 'what' ? (
              <>
                <TextInput
                  value={name}
                  onChangeText={(v) => { setName(v); setError(''); }}
                  placeholder="مثلاً آهن یا ویتامین D"
                  placeholderTextColor={colors.textTertiary}
                  autoFocus={!editing}
                  maxLength={200}
                  style={[styles.input, {
                    color: colors.textPrimary, borderColor: colors.border,
                    fontSize: typography.body, marginTop: spacing[4], padding: spacing[3],
                  }]}
                  accessibilityLabel="اسم دارو یا مکمل"
                  returnKeyType="next"
                  onSubmitEditing={next}
                />
                {!editing && suggestions.length > 0 ? (
                  <View style={[styles.wrap, { gap: spacing[2], marginTop: spacing[3] }]}>
                    {suggestions.map((s) => chip(s, name.trim() === s, () => { setName(s); setError(''); }))}
                  </View>
                ) : null}
                <TextInput
                  value={dosage}
                  onChangeText={setDosage}
                  placeholder="مقدار هر بار (اختیاری)، مثلاً ۱ عدد"
                  placeholderTextColor={colors.textTertiary}
                  maxLength={100}
                  style={[styles.input, {
                    color: colors.textPrimary, borderColor: colors.border,
                    fontSize: typography.bodySmall, marginTop: spacing[4], padding: spacing[3],
                  }]}
                  accessibilityLabel="مقدار هر بار، اختیاری"
                />
              </>
            ) : (
              <>
                <View style={[styles.wrap, { gap: spacing[2], marginTop: spacing[4] }]}>
                  {FREQUENCY_OPTIONS.map((f) => chip(f.label, frequency === f.key, () => pickFrequency(f.key), f.key))}
                </View>

                {frequency !== 'as_needed' ? (
                  <View style={{ marginTop: spacing[4], gap: spacing[2] }}>
                    <Text style={{ color: colors.textSecondary, fontSize: typography.caption }}>
                      سر این ساعت‌ها یادت می‌اندازیم:
                    </Text>
                    {times.map((t, i) => (
                      <View key={`${i}`} style={[styles.timeRow, { borderColor: colors.border, padding: spacing[2] }]}>
                        <Icon name="bell-outline" size={18} color={colors.textSecondary} />
                        <TouchableOpacity
                          onPress={() => setTimes((all) => all.map((x, j) => (j === i ? shiftTime(x, -30) : x)))}
                          accessibilityRole="button"
                          accessibilityLabel="نیم ساعت زودتر"
                          hitSlop={8}
                          style={styles.stepBtn}
                        >
                          <Icon name="minus" size={18} color={colors.primary} />
                        </TouchableOpacity>
                        <Text
                          style={{ color: colors.textPrimary, fontSize: typography.body, fontWeight: '600', minWidth: 64, textAlign: 'center' }}
                          accessibilityLabel={`ساعت ${faTime(t)}`}
                        >
                          {faTime(t)}
                        </Text>
                        <TouchableOpacity
                          onPress={() => setTimes((all) => all.map((x, j) => (j === i ? shiftTime(x, 30) : x)))}
                          accessibilityRole="button"
                          accessibilityLabel="نیم ساعت دیرتر"
                          hitSlop={8}
                          style={styles.stepBtn}
                        >
                          <Icon name="plus" size={18} color={colors.primary} />
                        </TouchableOpacity>
                      </View>
                    ))}
                  </View>
                ) : (
                  <Text style={{ color: colors.textSecondary, fontSize: typography.caption, marginTop: spacing[4], lineHeight: 22 }}>
                    یادآوری نمی‌فرستیم؛ هر بار که مصرف کردی، در صفحه‌ی اصلی «+ یک بار» را بزن.
                  </Text>
                )}
              </>
            )}

            {error ? (
              <Text style={{ color: colors.error, fontSize: typography.caption, marginTop: spacing[3] }} accessibilityLiveRegion="polite">
                {error}
              </Text>
            ) : null}

          </ScrollView>

          {/* Footer outside the scroll area: always visible, keyboard or not. */}
          <View style={{ marginTop: spacing[4], gap: spacing[2] }}>
            {step === 'what' ? (
              <Button label="ادامه" onPress={next} size="md" fullWidth />
            ) : (
              <>
                <Button
                  label={editing ? 'ذخیره' : 'افزودن'}
                  onPress={save}
                  loading={saving}
                  disabled={saving}
                  size="md"
                  fullWidth
                />
                <Button label="برگشت" variant="ghost" onPress={() => setStep('what')} size="md" fullWidth />
              </>
            )}
          </View>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  sheetWrap: { flex: 1, justifyContent: 'flex-end' },
  input: { borderWidth: 1, borderRadius: 12, textAlign: 'right' },
  wrap: { flexDirection: 'row', flexWrap: 'wrap' },
  chip: { borderWidth: 1, borderRadius: 999, paddingVertical: 6 },
  timeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', borderWidth: 1, borderRadius: 12 },
  stepBtn: { padding: 6 },
});
