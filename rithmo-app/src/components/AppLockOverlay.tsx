/**
 * AppLockOverlay — clean Persian 4-digit PIN screen for privacy lock.
 *
 * Supports two modes:
 *   - 'unlock': blocks the app until the user enters the saved 4-digit PIN.
 *   - 'setup':  prompts for a new 4-digit PIN and confirms it before saving.
 */
import React, { useCallback, useState } from 'react';
import { Modal, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { useTheme } from '@hooks/useTheme';
import { toFa } from '@utils/persian';
import { appLock } from '@utils/appLock';

interface Props {
  visible: boolean;
  mode: 'unlock' | 'setup';
  onSuccess: () => void;
  onCancel?: () => void;
}

const DIGITS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '', '0', 'del'] as const;

export function AppLockOverlay({ visible, mode, onSuccess, onCancel }: Props) {
  const { colors, spacing, typography, borderRadius } = useTheme();
  const [pin, setPin] = useState('');
  const [firstPin, setFirstPin] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const resetAll = useCallback(() => {
    setPin('');
    setFirstPin(null);
    setError(null);
  }, []);

  const handleComplete = useCallback(async (entered: string) => {
    if (mode === 'unlock') {
      const ok = await appLock.verifyPin(entered);
      if (ok) {
        resetAll();
        onSuccess();
      } else {
        setError('رمز واردشده درست نیست. دوباره تلاش کن.');
        setPin('');
      }
      return;
    }

    // Setup flow: enter once, then confirm
    if (firstPin === null) {
      setFirstPin(entered);
      setPin('');
      setError(null);
      return;
    }

    if (entered !== firstPin) {
      setError('رمزها یکسان نیستند. دوباره از ابتدا وارد کن.');
      setFirstPin(null);
      setPin('');
      return;
    }

    try {
      const saved = await appLock.setPin(entered);
      if (saved) {
        resetAll();
        onSuccess();
      } else {
        setError('ذخیره‌ی رمز انجام نشد. دوباره تلاش کن.');
        setFirstPin(null);
        setPin('');
      }
    } catch {
      setError('ذخیره‌ی رمز انجام نشد. دوباره تلاش کن.');
      setFirstPin(null);
      setPin('');
    }
  }, [mode, firstPin, onSuccess, resetAll]);

  const handleDigit = useCallback((key: string) => {
    if (!key) { return; }
    if (key === 'del') {
      setPin((prev) => prev.slice(0, -1));
      setError(null);
      return;
    }
    setError(null);
    setPin((prev) => {
      if (prev.length >= 4) { return prev; }
      const next = prev + key;
      if (next.length === 4) {
        setTimeout(() => { handleComplete(next); }, 80);
      }
      return next;
    });
  }, [handleComplete]);

  const title = mode === 'unlock'
    ? 'قفل ریتمو'
    : firstPin === null
      ? 'انتخاب رمز ۴ رقمی'
      : 'تکرار رمز ۴ رقمی';

  const subtitle = mode === 'unlock'
    ? 'برای باز کردن برنامه، رمز ۴ رقمی خودت را وارد کن.'
    : firstPin === null
      ? 'یک رمز ۴ رقمی برای حفظ حریم خصوصی انتخاب کن.'
      : 'همان رمز ۴ رقمی را دوباره وارد کن.';

  return (
    <Modal visible={visible} animationType="fade" transparent={false} statusBarTranslucent>
      <SafeAreaView style={[styles.root, { backgroundColor: colors.background }]}>
        <View style={[styles.header, { paddingHorizontal: spacing[6] }]}>
          <View style={[styles.lockCircle, { backgroundColor: colors.primaryLighter, borderRadius: borderRadius.pill }]}>
            <Icon name="lock-outline" size={28} color={colors.primary} />
          </View>
          <Text style={{ color: colors.textPrimary, fontSize: typography['2xl'], fontWeight: '800', marginTop: spacing[4] }}>
            {title}
          </Text>
          <Text style={{ color: colors.textSecondary, fontSize: typography.sm, textAlign: 'center', marginTop: spacing[2], lineHeight: 20 }}>
            {subtitle}
          </Text>

          {/* 4 PIN dots */}
          <View style={[styles.dotsRow, { marginTop: spacing[6] }]}>
            {[0, 1, 2, 3].map((idx) => {
              const filled = idx < pin.length;
              return (
                <View
                  key={idx}
                  style={[
                    styles.dot,
                    {
                      borderColor: filled ? colors.primary : colors.border,
                      backgroundColor: filled ? colors.primary : 'transparent',
                    },
                  ]}
                />
              );
            })}
          </View>

          {error ? (
            <Text style={{ color: colors.clay, fontSize: typography.sm, textAlign: 'center', marginTop: spacing[4] }}>
              {error}
            </Text>
          ) : (
            <View style={{ height: 22, marginTop: spacing[4] }} />
          )}
        </View>

        {/* Numeric keypad (kept LTR so 1-2-3 sits naturally left-to-right) */}
        <View style={[styles.keypad, { paddingHorizontal: spacing[8] }]}>
          {DIGITS.map((k, idx) => {
            if (k === '') {
              return <View key={`empty-${idx}`} style={styles.keyCell} />;
            }
            return (
              <TouchableOpacity
                key={k}
                onPress={() => handleDigit(k)}
                activeOpacity={0.7}
                accessibilityRole="button"
                accessibilityLabel={k === 'del' ? 'پاک کردن' : `عدد ${toFa(k)}`}
                style={[
                  styles.keyCell,
                  styles.keyBtn,
                  { backgroundColor: colors.surface, borderColor: colors.border },
                ]}
              >
                {k === 'del' ? (
                  <Icon name="backspace-outline" size={22} color={colors.textPrimary} />
                ) : (
                  <Text style={{ color: colors.textPrimary, fontSize: typography['2xl'], fontWeight: '700' }}>
                    {toFa(k)}
                  </Text>
                )}
              </TouchableOpacity>
            );
          })}
        </View>

        {mode === 'setup' && onCancel ? (
          <TouchableOpacity
            onPress={() => { resetAll(); onCancel(); }}
            accessibilityRole="button"
            style={styles.cancelBtn}
          >
            <Text style={{ color: colors.textSecondary, fontSize: typography.base, fontWeight: '600' }}>
              انصراف
            </Text>
          </TouchableOpacity>
        ) : null}
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, justifyContent: 'space-between', paddingVertical: 32 },
  header: { alignItems: 'center', marginTop: 24 },
  lockCircle: { width: 64, height: 64, alignItems: 'center', justifyContent: 'center' },
  dotsRow: { flexDirection: 'row', gap: 18 },
  dot: { width: 16, height: 16, borderRadius: 8, borderWidth: 2 },
  keypad: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 14,
    direction: 'ltr',
  },
  keyCell: { width: '30%', height: 64, alignItems: 'center', justifyContent: 'center' },
  keyBtn: { borderRadius: 20, borderWidth: 1 },
  cancelBtn: { alignSelf: 'center', minHeight: 44, justifyContent: 'center', paddingHorizontal: 24 },
});
