jest.mock("../supabaseClient", () => ({ supabase: null }));
jest.mock("../deviceClient", () => ({ deviceClient: { subscribeState: () => jest.fn() } }));
jest.mock("../../config/runtimeMode", () => ({
  runtimePolicy: { allowDirectMqtt: false, allowMockTelemetry: false },
  isAllowedDirectWebSocketUrl: () => false,
}));
jest.mock("../../store/useHomeStore", () => ({
  useHomeStore: { getState: () => ({ setRealtime: jest.fn() }), subscribe: () => jest.fn() },
}));

test("only a policy-approved direct MQTT session evaluates the broker module and owns its cleanup", () => {
  jest.useFakeTimers();
  const stop = jest.fn();
  const startMqttBridge = jest.fn(() => stop);
  const load = jest.fn(() => ({ startMqttBridge }));
  jest.doMock("../mqttBridge", load);
  try {
    const { startDeviceRealtime } = require("../realtime") as typeof import("../realtime");
    const options = { useMqtt: true, mqttUrl: "wss://localhost" };
    startDeviceRealtime(options)();
    expect(load).not.toHaveBeenCalled();

    // Change only this test's runtime policy fixture before requesting a new session.
    require("../../config/runtimeMode").runtimePolicy.allowDirectMqtt = true;
    startDeviceRealtime({ useMqtt: false })();
    expect(load).not.toHaveBeenCalled();
    const disconnect = startDeviceRealtime(options);
    expect(load).toHaveBeenCalledTimes(1);
    expect(startMqttBridge).toHaveBeenCalledWith(expect.objectContaining({ url: options.mqttUrl }));
    disconnect();
    expect(stop).toHaveBeenCalledTimes(1);
    expect(jest.getTimerCount()).toBe(0);
  } finally {
    jest.dontMock("../mqttBridge");
    jest.useRealTimers();
  }
});
