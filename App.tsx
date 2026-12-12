import "react-native-gesture-handler";
import { AppFeedbackHost } from "./src/components/AppFeedback";
import { EnergySupplyReviewHost } from './src/components/EnergySupplyReviewHost';
import { captureMembershipRead, isMembershipReadCurrent } from "./src/services/membershipRevision";
import React, { useEffect } from "react";
import { AppState, StyleSheet } from "react-native";
import { StatusBar } from "expo-status-bar";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";
import AppNavigator from "./src/app/AppNavigator";
import { theme } from "./src/theme/theme";
import { startAmbientData } from "./src/services/ambient";
import { startDeviceRealtime } from "./src/services/realtime";
import {
  invalidateHomeMembership,
  useHomeStore,
} from "./src/store/useHomeStore";
import { startFlowRuntime } from "./src/services/flowRuntime";
import { ensureNotificationsReady } from "./src/services/notifications";
import {
  applyMembershipSnapshot,
  syncMembershipFromSupabase,
} from "./src/services/membership";
import { deviceClient } from "./src/services/deviceClient";
import { supabase } from "./src/services/supabaseClient";
import { runtimePolicy } from "./src/config/runtimeMode";
import * as Sentry from "@sentry/react-native";
import { scrubSentryEvent } from "./src/observability/sentryPrivacy";
import { applyDeviceOrientationPolicy } from "./src/services/orientation";
import { useGuestAccessExpiry } from "./src/security/useGuestAccessExpiry";
import { hasCurrentMembershipAccess } from "./src/security/guestAccess";

const sentryDsn = process.env.EXPO_PUBLIC_SENTRY_DSN?.trim();
const sentryEnabled = Boolean(sentryDsn);
if (sentryEnabled) {
  Sentry.init({
    dsn: sentryDsn,
    environment: process.env.EXPO_PUBLIC_SENTRY_ENV?.trim() || "production",
    sendDefaultPii: false,
    beforeSend: scrubSentryEvent,
    beforeSendTransaction: scrubSentryEvent,
    tracesSampleRate: 0.2,
  });
}

function App() {
  useGuestAccessExpiry();
  const notificationsEnabled = useHomeStore((s) => s.preferences.notifications);
  const authTaskBlockingHome = useHomeStore((s) => s.authTaskBlockingHome);
  const homeAvailable =
    (useHomeStore((s) => s.membershipReady) ||
    (!supabase && runtimePolicy.allowUnauthenticatedDemo)) && !authTaskBlockingHome;
  useEffect(() => {
    let stop: (() => void) | undefined;
    let scope = "";
    let disposed = false;
    let currentAppState = AppState.currentState;
    let refreshVersion = 0;
    const reconcile = () => {
      const state = useHomeStore.getState();
      const demo = !supabase && runtimePolicy.allowUnauthenticatedDemo;
      const allowed =
        currentAppState === "active" && !state.authTaskBlockingHome && (demo || state.membershipReady)
        && hasCurrentMembershipAccess(state.household.find((member) => member.id === state.activeMemberId));
      const nextScope = allowed
        ? JSON.stringify([
            state.authenticatedUserId,
            state.activeHomeId,
            state.sessionEpoch,
            state.activeMemberId,
            state.realtime.enabled,
            state.realtime.wsUrl,
            state.realtime.useMqtt,
            state.household.map(({ id, userId, role, accessExpiresAt }) => ({
              id,
              userId,
              role,
              accessExpiresAt,
            })),
            state.roomMembers,
            state.memberPermissionOverrides,
          ])
        : "";
      if (nextScope === scope) return;
      scope = nextScope;
      // Store subscriptions run synchronously: old retries and delayed flows
      // stop before another identity or newly revoked policy can be rendered.
      const previousStop = stop;
      stop = undefined;
      previousStop?.();
      deviceClient.resetSession();
      if (!allowed) return;
      const stopRealtime = startDeviceRealtime({
        enabled: state.realtime.enabled,
        wsUrl: state.realtime.wsUrl.trim() || null,
        useMqtt: state.realtime.useMqtt,
        userId: state.authenticatedUserId,
        homeId: state.activeHomeId,
      });
      const stopAmbient = startAmbientData();
      const stopFlows = startFlowRuntime();
      stop = () => {
        stopRealtime();
        stopAmbient();
        stopFlows();
      };
    };
    const refresh = async () => {
      const { authenticatedUserId: userId, sessionEpoch, authTaskBlockingHome } =
        useHomeStore.getState();
      if (!supabase || !userId || authTaskBlockingHome || currentAppState !== "active") return;
      const version = ++refreshVersion;
      const read = captureMembershipRead();
      try {
        const result = await syncMembershipFromSupabase(userId);
        if (
          disposed || !isMembershipReadCurrent(read) ||
          version !== refreshVersion ||
          currentAppState !== "active" ||
          useHomeStore.getState().authenticatedUserId !== userId ||
          useHomeStore.getState().sessionEpoch !== sessionEpoch
        )
          return;
        if (!result) invalidateHomeMembership('missing');
        else if (!applyMembershipSnapshot(result)) invalidateHomeMembership('failed');
      } catch {
        if (
          !disposed && isMembershipReadCurrent(read) &&
          version === refreshVersion &&
          useHomeStore.getState().authenticatedUserId === userId &&
          useHomeStore.getState().sessionEpoch === sessionEpoch
        ) {
          invalidateHomeMembership('failed');
        }
      }
    };
    const unsubscribe = useHomeStore.subscribe(reconcile);
    const subscription = AppState.addEventListener("change", (next) => {
      // Native biometric prompts briefly mark the app inactive while the
      // authorized confirmation is still running. Only actual backgrounding
      // invalidates that session's work.
      if (next === "inactive") return;
      const previous = currentAppState;
      currentAppState = next;
      ++refreshVersion;
      if (next !== "active" && supabase) invalidateHomeMembership('checking');
      reconcile();
      if (next === "active" && previous !== "active") void refresh();
    });
    const timer = setInterval(() => {
      void refresh();
    }, 60_000);
    reconcile();
    return () => {
      disposed = true;
      unsubscribe();
      subscription.remove();
      clearInterval(timer);
      stop?.();
      deviceClient.resetSession();
    };
  }, []);
  useEffect(() => {
    applyDeviceOrientationPolicy().catch(() => {});
  }, []);
  useEffect(() => {
    if (!notificationsEnabled || !homeAvailable) return;
    ensureNotificationsReady().catch(() => {});
  }, [notificationsEnabled, homeAvailable]);

  return (
    // Required by RNGH (and libraries built on it like @gorhom/bottom-sheet).
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <StatusBar style="light" />
        <AppFeedbackHost />
        <EnergySupplyReviewHost />
        <AppNavigator />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

export default sentryEnabled ? Sentry.wrap(App) : App;

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: theme.colors.bg0, justifyContent: 'center' },
});
