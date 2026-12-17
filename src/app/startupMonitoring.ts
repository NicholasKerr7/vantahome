import { scrubSentryEvent } from "../observability/sentryPrivacy";

// This module runs before navigation and home initialization so configured builds
// capture startup failures. Builds without a DSN never initialize the SDK modules.
const dsn = process.env.EXPO_PUBLIC_SENTRY_DSN?.trim();
export const startupMonitoring = dsn
  ? require("@sentry/react-native") as typeof import("@sentry/react-native")
  : null;

startupMonitoring?.init({
  dsn,
  environment: process.env.EXPO_PUBLIC_SENTRY_ENV?.trim() || "production",
  sendDefaultPii: false,
  beforeSend: scrubSentryEvent,
  beforeSendTransaction: scrubSentryEvent,
  tracesSampleRate: 0.2,
});
