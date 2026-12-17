import { scrubSentryEvent } from "../observability/sentryPrivacy";

/** Import a fresh startup module without invoking the native SDK or changing other test environments. */
function loadMonitoring(dsn: string) {
  const original = process.env.EXPO_PUBLIC_SENTRY_DSN;
  const init = jest.fn();
  const loadSdk = jest.fn(() => ({ init }));
  jest.doMock("@sentry/react-native", loadSdk);
  try {
    process.env.EXPO_PUBLIC_SENTRY_DSN = dsn;
    jest.isolateModules(() => { require("./startupMonitoring"); });
  } finally {
    if (original === undefined) delete process.env.EXPO_PUBLIC_SENTRY_DSN;
    else process.env.EXPO_PUBLIC_SENTRY_DSN = original;
    jest.dontMock("@sentry/react-native");
  }
  return { init, loadSdk };
}

test("an unconfigured launch never evaluates the monitoring SDK", () => {
  expect(loadMonitoring(" ").loadSdk).not.toHaveBeenCalled();
});

test("configured monitoring starts synchronously with privacy scrubbing enabled", () => {
  const { init } = loadMonitoring("  configured  ");
  expect(init).toHaveBeenCalledTimes(1);
  const options = init.mock.calls[0][0];
  expect(options).toMatchObject({ dsn: "configured", sendDefaultPii: false, tracesSampleRate: 0.2 });
  const input = { message: "private", user: { id: "private" } };
  expect(options.beforeSend(input)).toEqual(scrubSentryEvent(input));
  expect(options.beforeSendTransaction(input)).toEqual(scrubSentryEvent(input));
});
