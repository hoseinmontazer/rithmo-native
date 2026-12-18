/**
 * RootNavigator
 *
 * Render order:
 *   1. SplashFallback   — while auth is initializing
 *   2. AuthNavigator    — if not authenticated
 *   3. OnboardingScreen — if authenticated but onboarding not complete
 *   4. MainNavigator    — main app
 */
import { describeActiveRoute } from '../analytics/sensitiveRoutes';
import React, { useEffect, useRef, useState } from 'react';
import { AppState, View, ActivityIndicator, Text } from 'react-native';
import { NavigationContainer } from '@react-navigation/native';
import { navigationRef, onNavigationContainerReady } from './navigationRef';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useAuthStore } from '@store/authStore';
import { AuthNavigator } from './AuthNavigator';
import { MainNavigator } from './MainNavigator';
import { useTheme } from '@hooks/useTheme';
import { useProfile } from '@hooks/queries/useProfile';
import OnboardingScreen from '@screens/onboarding/OnboardingScreen';
import { AppLockOverlay } from '@components/AppLockOverlay';
import { appLock } from '@utils/appLock';
import { flushAnalytics, setCurrentScreen, track } from '@analytics';
import { installAnalyticsDevSink } from '@analytics/devSink';

const ONBOARDING_KEY = 'onboarding_complete';
const RELOCK_GRACE_MS = 15_000;

function SplashFallback() {
  const { colors } = useTheme();
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.background }}>
      <ActivityIndicator size="large" color={colors.primary} />
      <Text style={{ marginTop: 16, color: colors.textPrimary }}>در حال بارگذاری...</Text>
    </View>
  );
}

export function RootNavigator() {
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const isInitializing  = useAuthStore((s) => s.isInitializing);
  const initialize      = useAuthStore((s) => s.initialize);
  const { colors, isDark } = useTheme();

  // Track whether onboarding has been completed (null = not yet checked)
  const [onboardingDone, setOnboardingDone] = useState<boolean | null>(null);
  const [locked, setLocked] = useState(false);
  const backgroundedAtRef = useRef<number | null>(null);

  // Enforce optional PIN lock on cold start and when returning from background.
  useEffect(() => {
    if (!isAuthenticated) {
      setLocked(false);
      return;
    }
    appLock.isEnabled().then((enabled) => {
      if (enabled) { setLocked(true); }
    }).catch(() => { /* non-fatal */ });
  }, [isAuthenticated]);

  useEffect(() => {
    const sub = AppState?.addEventListener?.('change', (state) => {
      if (state === 'background') {
        backgroundedAtRef.current = Date.now();
      } else if (state === 'active' && isAuthenticated) {
        const bgAt = backgroundedAtRef.current;
        backgroundedAtRef.current = null;
        if (bgAt !== null && Date.now() - bgAt >= RELOCK_GRACE_MS) {
          appLock.isEnabled().then((enabled) => {
            if (enabled) { setLocked(true); }
          }).catch(() => { /* non-fatal */ });
        }
      }
    });
    return () => { sub?.remove?.(); };
  }, [isAuthenticated]);

  // Analytics: install the dev sink and record the launch once.
  useEffect(() => {
    installAnalyticsDevSink();
    track('app_opened', { cold_start: true });
    // Best-effort flush on unmount so a short session still reports.
    return () => { flushAnalytics(); };
  }, []);

  // Initialize auth on mount
  useEffect(() => {
    initialize().catch((error) => {
      if (__DEV__) {
        console.error('Initialization error:', error);
      }
    });
  }, [initialize]);

  // Has this ACCOUNT completed onboarding — not just this install.
  //
  // This used to read AsyncStorage alone, so a reinstall or a new device
  // replayed onboarding for an account that had long since finished. That is
  // not merely annoying: onboarding PATCHes `user_role`, so replaying it on
  // a partner's account could overwrite their role with 'owner' and hand
  // them the owner application. The server value is authoritative; the local
  // flag remains as the fast path and as the offline fallback.
  const { data: profile, isSuccess: profileLoaded, isError: profileFailed } = useProfile();

  useEffect(() => {
    if (!isAuthenticated) {
      // Reset when user logs out so it re-checks on next login
      setOnboardingDone(null);
      return;
    }
    if (profile?.onboarding_completed) {
      setOnboardingDone(true);
      // Keep the local flag in step so the next launch skips the round-trip.
      AsyncStorage.setItem(ONBOARDING_KEY, '1').catch(() => { /* non-fatal */ });
      return;
    }
    // Decide only once the profile has DEFINITIVELY settled.
    if (!profileLoaded && !profileFailed) { return; }
    // When the server explicitly returned onboarding_completed === false,
    // trust the server so a brand-new account on a reused phone never skips
    // onboarding due to a previous user's local flag.
    if (profileLoaded && profile?.onboarding_completed === false) {
      setOnboardingDone(false);
      AsyncStorage.removeItem(ONBOARDING_KEY).catch(() => { /* non-fatal */ });
      return;
    }
    // Offline fallback only when the profile request failed.
    AsyncStorage.getItem(ONBOARDING_KEY)
      .then((val) => setOnboardingDone(val === '1'))
      .catch(() => setOnboardingDone(true)); // on storage error, skip onboarding
  }, [isAuthenticated, profile?.onboarding_completed, profileLoaded, profileFailed]);

  if (isInitializing) {
    return <SplashFallback />;
  }

  return (
    <NavigationContainer
      ref={navigationRef}
      // Today 2.1 Phase E — flushes a notification-tap navigation queued
      // before this container existed (cold start). See navigationRef.ts.
      onReady={onNavigationContainerReady}
      // One place records the active route, so no screen has to remember to
      // report itself and none of them can disagree about the route name.
      onStateChange={(state) => {
        try {
          const active = describeActiveRoute(state);
          if (active) {
            // Private screens are neither named nor counted (analytics/sensitiveRoutes.ts).
            setCurrentScreen(active.screen);
            if (active.trackRoute) { track('screen_viewed', { route: active.trackRoute }); }
          }
        } catch { /* navigation introspection must never break navigation */ }
      }}
      theme={{
        dark: isDark,
        colors: {
          primary:      colors.primary,
          background:   colors.background,
          card:         colors.surface,
          text:         colors.textPrimary,
          border:       colors.border,
          notification: colors.primary,
        },
      }}
    >
      {!isAuthenticated ? (
        <AuthNavigator />
      ) : onboardingDone === null ? (
        // Still checking AsyncStorage — show splash rather than flickering
        <SplashFallback />
      ) : !onboardingDone ? (
        <OnboardingScreen onComplete={() => setOnboardingDone(true)} />
      ) : (
        <MainNavigator />
      )}
      <AppLockOverlay
        visible={isAuthenticated && locked}
        mode="unlock"
        onSuccess={() => setLocked(false)}
      />
    </NavigationContainer>
  );
}
