import { describe, expect, it, onTestFinished, vi } from 'vitest';
import { getDevice } from './data';
import { createDefaultDevicePlacement, replaceRuntimeDevices } from './devicePlacement';
import { createEnergyRuntime } from './energySimulation';
import { EMPTY_SCENE_ACCESS, FULL_SCENE_ACCESS } from './sceneAccess';
import { createSimulationBridgeClient } from './simulationBridgeClient';
import { createDefaultSimulationSnapshot, SIMULATION_CHANNEL, type SimulationRequest, type SimulationSnapshotMessage } from './simulationBridgeProtocol';
import { useHomeStore } from './state';

/** Send through the real parser and rebase queue before checking visible renderer updates. */
function connect() {
  const send = vi.fn<(message: SimulationRequest) => void>();
  const client = createSimulationBridgeClient({
    store: {
      subscribe: useHomeStore.subscribe,
      applySnapshot: (state, access) => useHomeStore.getState().applyAccessSnapshot(state, access ?? EMPTY_SCENE_ACCESS),
    },
    send, onHydrated: vi.fn(), onSyncError: vi.fn(),
  });
  const message: SimulationSnapshotMessage = {
    channel: SIMULATION_CHANNEL, version: 1, type: 'snapshot',
    access: FULL_SCENE_ACCESS, state: createDefaultSimulationSnapshot(),
  };
  const changed = vi.fn();
  const unsubscribe = useHomeStore.subscribe(changed);
  onTestFinished(() => {
    unsubscribe();
    client.dispose();
    replaceRuntimeDevices([]);
    useHomeStore.setState(useHomeStore.getInitialState(), true);
  });
  return { receive: client.receive, message, send, changed };
}

describe('authorized renderer snapshots', () => {
  it('keeps identical echoes silent and updates only changed devices, settings and supply', () => {
    const { receive, message, changed } = connect();
    const devices = message.state.deviceStates;
    message.state.energy = createEnergyRuntime(devices);
    message.state.powerPausedDeviceIds = ['living-light'];
    devices['living-light'].settings = { brightness: 30 };
    receive(message);
    const initial = useHomeStore.getState();
    receive(JSON.stringify(message));
    expect(changed).toHaveBeenCalledTimes(1);
    expect(useHomeStore.getState()).toBe(initial);

    devices['living-light'].settings.brightness = 40;
    receive(message);
    const edited = useHomeStore.getState();
    expect(edited.access).toBe(initial.access);
    expect(edited.deviceStates['master-light']).toBe(initial.deviceStates['master-light']);
    expect(edited.deviceStates['living-light'].settings?.brightness).toBe(40);
    expect(initial.deviceStates['living-light'].settings?.brightness).toBe(30);
    message.state.powerPausedDeviceIds = [];
    message.state.energy.elapsedSeconds += 1;
    receive(message);
    expect(useHomeStore.getState().deviceStates).toBe(edited.deviceStates);
    expect(useHomeStore.getState().energy).toEqual(message.state.energy);
    expect(useHomeStore.getState().powerPausedDeviceIds).toEqual([]);
  });

  it('applies an identical acknowledgement before accepting a different host result', () => {
    const { receive, message, send } = connect();
    receive(message);
    useHomeStore.getState().setMotionDisabled(true);
    const patch = send.mock.lastCall?.[0];
    if (patch?.type !== 'patch') throw new Error('Expected a pending motion change');
    const optimistic = useHomeStore.getState();
    receive(message);
    expect(useHomeStore.getState()).toBe(optimistic);
    receive({ ...message, state: { ...message.state, motionDisabled: true }, acknowledgedRequestId: patch.requestId });
    expect(useHomeStore.getState()).toBe(optimistic);
    receive(message);
    expect(useHomeStore.getState().motionDisabled).toBe(false);
    expect(send).toHaveBeenCalledTimes(2);
  });

  it('refreshes placement-only edits and revocations without retaining prior device readings', () => {
    const { receive, message } = connect();
    const id = 'placed-00000000-0000-4000-8000-000000000001';
    const placed = { id, name: 'Reading light', placement: createDefaultDevicePlacement('master-bedside-left', 'living')! };
    const grants = { ...FULL_SCENE_ACCESS, deviceIds: [...FULL_SCENE_ACCESS.deviceIds, id],
      controllableDeviceIds: [...FULL_SCENE_ACCESS.controllableDeviceIds, id], editableDeviceIds: [id], routineDeviceIds: [id] };
    const deviceStates = { ...message.state.deviceStates, [id]: { on: true, level: 34 } };
    const registered = { ...message, access: grants, state: { ...message.state, deviceStates }, placements: [placed] };
    receive(registered);
    const initial = useHomeStore.getState();
    receive(registered);
    expect(useHomeStore.getState()).toBe(initial);
    placed.name = 'New name';
    receive(registered);
    const renamed = useHomeStore.getState();
    expect(renamed.access).not.toBe(initial.access);
    expect(getDevice(id)?.name).toBe(placed.name);
    placed.placement = createDefaultDevicePlacement('master-bedside-left', 'master')!;
    receive(registered);
    const moved = useHomeStore.getState();
    expect(moved.access).not.toBe(renamed.access);
    expect(getDevice(id)?.roomId).toBe('master');
    expect(moved.deviceStates[id]).toEqual(registered.state.deviceStates[id]);
    receive({ ...registered, access: { ...grants, routineDeviceIds: [] } });
    expect(useHomeStore.getState().access.routineDeviceIds).toEqual([]);
    receive({ ...registered, access: { ...grants, routineDeviceIds: [], editableDeviceIds: [] } });
    expect(useHomeStore.getState().access.editableDeviceIds).toEqual([]);
    receive({ ...message, access: EMPTY_SCENE_ACCESS });
    expect(useHomeStore.getState().access).toEqual(EMPTY_SCENE_ACCESS);
    expect(useHomeStore.getState().deviceStates[id]).toBeUndefined();
    expect(useHomeStore.getState().placedDevices).toHaveLength(0);
  });

  it('refreshes visibility, independent of readings and control grants', () => {
    const { receive, message } = connect();
    const access = { ...EMPTY_SCENE_ACCESS, roomIds: ['living'], deviceIds: ['living-light'], propertyOverview: true };
    receive({ ...message, access });
    expect(useHomeStore.getState().roomId).toBe('grounds');
    receive({ ...message, access: { ...access, propertyOverview: false } });
    expect(useHomeStore.getState().roomId).toBe('living');
    receive({ ...message, access: { ...access, propertyOverview: false, interiorLayout: true } });
    expect(useHomeStore.getState().access.interiorLayout).toBe(true);
  });
});
