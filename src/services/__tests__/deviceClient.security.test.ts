import {
  CommandAuthorizationError,
  CommandExpiredError,
  deviceClient,
  type SecuredDeviceCommand,
} from "../deviceClient";
import { useHomeStore } from "../../store/useHomeStore";

describe("device command security", () => {
  test("authored interior simulation doors never reach a physical transport or retry queue", async () => {
    const devices = useHomeStore.getState().devices;
    const transport = jest.fn();
    const clear = deviceClient.setCommandTransport(transport);
    useHomeStore.setState({ devices: [...devices, { id: 'virtual-bedroom-door', kind: 'door', name: 'Bedroom door',
      roomId: 'r1', isOn: false, simulationOnly: true, modelDeviceId: 'bedroom-1-door' }] });
    try {
      await expect(deviceClient.sendCommand({ op: 'set-properties', deviceId: 'virtual-bedroom-door', changes: { openPercent: 100 } }))
        .rejects.toMatchObject({ reason: 'simulation_only_device' });
      expect(transport).not.toHaveBeenCalled();
      expect(deviceClient.getRetryStatus().pending).toBe(0);
    } finally {
      clear();
      useHomeStore.setState({ devices });
    }
  });

  test("privacy film remains simulation-only even if a cached device lacks the flag", async () => {
    const devices = useHomeStore.getState().devices;
    const transport = jest.fn();
    const clear = deviceClient.setCommandTransport(transport);
    const deviceId = "lower-bedroom-glass";
    useHomeStore.setState({ devices: [...devices, { id: deviceId, kind: "privacy-glass",
      name: "Privacy glass", roomId: "lower-bedroom", isOn: false }] });
    try {
      await expect(deviceClient.sendCommand({ op: "toggle", deviceId, on: true }))
        .rejects.toMatchObject({ reason: "simulation_only_device" });
      expect(transport).not.toHaveBeenCalled();
      expect(deviceClient.getRetryStatus().pending).toBe(0);
    } finally {
      clear();
      useHomeStore.setState({ devices });
    }
  });

  test("virtual cloud devices cannot reach a transport or retry queue", async () => {
    const devices = useHomeStore.getState().devices;
    const transport = jest.fn();
    const clear = deviceClient.setCommandTransport(transport);
    useHomeStore.setState({ devices: devices.map((device) => device.id === 'd2' ? { ...device, simulationOnly: true } : device) });
    try {
      await expect(deviceClient.sendCommand({ op: 'toggle', deviceId: 'd2', on: true }))
        .rejects.toMatchObject({ reason: 'simulation_only_device' });
      expect(transport).not.toHaveBeenCalled();
      expect(deviceClient.getRetryStatus().pending).toBe(0);
    } finally {
      clear();
      useHomeStore.setState({ devices });
    }
  });

  afterEach(() => {
    deviceClient.resetSession();
    useHomeStore.getState().setActiveMember("m1");
    useHomeStore.getState().setRoomMembership("m4", ["r2"]);
    useHomeStore.setState({ memberPermissionOverrides: [] });
  });

  test("an account change invalidates a command waiting for its transport", async () => {
    let resolve!: () => void;
    let started!: () => void;
    const ready = new Promise<void>((done) => { started = done; });
    deviceClient.setCommandTransport(async () => {
      started();
      await new Promise<void>((done) => { resolve = done; });
    });
    const command = deviceClient.sendCommand({ op: "toggle", deviceId: "d2", on: false });
    await ready;
    deviceClient.resetSession();
    resolve();
    await expect(command).rejects.toMatchObject({ reason: "session_changed" });
    expect(deviceClient.getRetryStatus()).toEqual({ pending: 0 });
  });

  test("reset removes queued commands instead of retrying under another account", async () => {
    deviceClient.setCommandTransport(async () => { throw new Error("offline"); });
    const command = await deviceClient.sendCommand({ op: "toggle", deviceId: "d2", on: false });
    expect(command.queued).toBe(true);
    expect(deviceClient.getRetryStatus().pending).toBe(1);
    deviceClient.resetSession();
    expect(deviceClient.getRetryStatus()).toEqual({ pending: 0 });
  });

  test("adds expiry, nonce, and idempotency metadata before transport", async () => {
    let transported: SecuredDeviceCommand | undefined;
    const clear = deviceClient.setCommandTransport((command) => {
      transported = command;
    });

    try {
      const result = await deviceClient.sendCommand({
        op: "toggle",
        deviceId: "d2",
        on: false,
      });
      expect(result.queued).toBe(false);
      expect(transported).toEqual(
        expect.objectContaining({
          commandId: result.commandId,
          nonce: expect.any(String),
          idempotencyKey: result.commandId,
          createdAt: expect.any(Number),
          expiresAt: expect.any(Number),
        }),
      );
      expect(transported!.expiresAt - transported!.createdAt).toBeLessThanOrEqual(
        60_000,
      );
    } finally {
      clear();
    }
  });

  test("rejects expired commands before transport", async () => {
    const now = Date.now();
    await expect(
      deviceClient.sendCommand({
        op: "toggle",
        deviceId: "d2",
        createdAt: now - 20_000,
        expiresAt: now - 1,
      }),
    ).rejects.toBeInstanceOf(CommandExpiredError);
  });

  test("rejects immutable fields at the command boundary", async () => {
    await expect(
      deviceClient.sendCommand({
        op: "set-properties",
        deviceId: "d2",
        changes: { roomId: "r6" } as never,
      }),
    ).rejects.toBeInstanceOf(CommandAuthorizationError);
  });

  test("room access does not let a tenant open a gate", async () => {
    useHomeStore.getState().setRoomMembership("m4", ["r1", "r2"]);
    useHomeStore.getState().setActiveMember("m4");
    await expect(
      deviceClient.sendCommand({
        op: "set-properties",
        deviceId: "d26",
        changes: { openPercent: 100, isOn: true },
      }),
    ).rejects.toMatchObject({ reason: "action_permission_denied" });
  });

  test("an explicit denial blocks a normally authorized owner delegate", async () => {
    useHomeStore.getState().setActiveMember("m2");
    useHomeStore.getState().setMemberPermissionOverride(
      "m2",
      "garage.open",
      false,
    );
    await expect(
      deviceClient.sendCommand({
        op: "set-properties",
        deviceId: "d26",
        changes: { openPercent: 100, isOn: true },
      }),
    ).rejects.toMatchObject({ reason: "action_permission_denied" });
  });
});
