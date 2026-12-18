import { afterEach, describe, expect, it } from 'vitest';
import { AUTHORED_DEVICES, getRoom } from './data';
import { createDefaultDevicePlacement, replaceRuntimeDevices, type RuntimePlacedDevice } from './devicePlacement';
import { advanceEnergySimulation, createEnergyRuntime } from './energySimulation';
import { GAS_DEVICE_IDS } from './gasSimulation';
import { BEDROOM_TREATMENT_IDS } from './bedroomTreatments';
import { ADDED_CAMERA_IDS } from './estateCameras';
import { ROOM_DOORS } from './roomDoors';
import { createDefaultSimulationSnapshot, parseSimulationSnapshotMessage, parseStoredSimulationSnapshotMessage, SIMULATION_CHANNEL, type SimulationSnapshotMessage } from './simulationBridgeProtocol';

const lowerFixtures = AUTHORED_DEVICES.filter(({ roomId }) => getRoom(roomId).floor === 'lower');

/** Reconstruct Preview 140, before the garden suite had its own smart devices. */
function preview140() {
  const state = createDefaultSimulationSnapshot();
  for (const device of lowerFixtures) delete state.deviceStates[device.id];
  return state;
}

/** Reconstruct the last release before the expanded outdoor camera array. */
function preview138() {
  const state = preview140();
  for (const id of ADDED_CAMERA_IDS) delete state.deviceStates[id];
  return state;
}

it('retains Preview 140 control preferences and grants when adding lower floor defaults to a stored snapshot', () => {
  const state = preview140();
  expect(Object.keys(state.deviceStates)).toHaveLength(142);
  expect(lowerFixtures).toHaveLength(32);
  state.deviceStates['garden-camera'] = { on: false, level: 60, settings: { nightVision: true } };
  const access = { fullHome: false, roomIds: ['grounds'], deviceIds: ['garden-camera'], controllableDeviceIds: [] };
  const saved = { channel: SIMULATION_CHANNEL, version: 1, type: 'snapshot', state, access };
  expect(parseSimulationSnapshotMessage(saved)).toBeNull();
  const restored = parseStoredSimulationSnapshotMessage(saved)!;
  expect(restored.access).toEqual(access);
  expect(restored.state.deviceStates).toMatchObject(state.deviceStates);
  for (const device of lowerFixtures) {
    expect(restored.state.deviceStates[device.id]).toEqual({ on: device.defaultOn, level: device.defaultLevel });
  }
  expect(parseSimulationSnapshotMessage(restored)).toEqual(restored);
  delete restored.state.deviceStates['lower-lounge-door'];
  expect(parseStoredSimulationSnapshotMessage(restored)).toBeNull();
});

it('adds both films to pre-film saves without resetting room settings or accepting partial saves', () => {
  const state = createDefaultSimulationSnapshot();
  state.deviceStates['lower-lounge-door'] = { on: true, level: 48 };
  const saved = { channel: SIMULATION_CHANNEL, version: 1, type: 'snapshot', state };
  delete state.deviceStates['lower-lounge-glass'];
  expect(parseStoredSimulationSnapshotMessage(saved)).toBeNull();
  delete state.deviceStates['lower-bedroom-glass'];
  expect(parseSimulationSnapshotMessage(saved)).toBeNull();
  const restored = parseStoredSimulationSnapshotMessage(saved)!;
  expect(restored.state.deviceStates).toMatchObject(state.deviceStates);
  expect(restored.state.deviceStates['lower-lounge-glass'].on).toBe(true);
  expect(restored.state.deviceStates['lower-bedroom-glass'].on).toBe(true);
  restored.state.deviceStates['lower-bedroom-glass'].on = false;
  expect(parseStoredSimulationSnapshotMessage(restored)).toEqual(restored);
});

it('adds camera states to stored homes without granting access or rearming existing cameras', () => {
  const state = preview138();
  state.deviceStates['drive-camera'] = { on: false, level: 40, settings: { nightVision: false } };
  const access = { fullHome: false, roomIds: ['grounds'], deviceIds: ['drive-camera'], controllableDeviceIds: [] };
  const saved = { channel: SIMULATION_CHANNEL, version: 1, type: 'snapshot', state, access };
  expect(Object.keys(state.deviceStates)).toHaveLength(136);
  expect(parseSimulationSnapshotMessage(saved)).toBeNull();
  const restored = parseStoredSimulationSnapshotMessage(saved)!;
  expect(restored.access).toEqual(access);
  expect(restored.state.deviceStates).toMatchObject(state.deviceStates);
  for (const id of ADDED_CAMERA_IDS) expect(restored.state.deviceStates[id]).toEqual({ on: true, level: 60 });
  expect(parseSimulationSnapshotMessage(restored)).toEqual(restored);
  delete state.deviceStates['entry-camera'];
  expect(parseStoredSimulationSnapshotMessage(saved)).toBeNull();
});

/** Reproduce a real pre-117 persisted catalog instead of starting with today's added doors. */
function previousSnapshot(): SimulationSnapshotMessage {
  const state = preview138();
  delete state.deviceStates['side-gate'];
  for (const id of BEDROOM_TREATMENT_IDS) delete state.deviceStates[id];
  for (const door of ROOM_DOORS) delete state.deviceStates[door.id];
  state.deviceStates['living-light'] = { on: true, level: 27, settings: { color: '#B69CFF', lightColorMode: 'color', scheduleHour: 19 } };
  state.deviceStates['master-blinds'] = { on: true, level: 37, settings: { scheduleEnabled: true } };
  state.deviceStates['family-tv'] = { on: true, level: 43, settings: { source: 'YouTube', playbackState: 'paused' } };
  state.lightingMode = 'night'; state.night = true; state.motionDisabled = true;
  state.energy = advanceEnergySimulation(createEnergyRuntime(state.deviceStates), state.deviceStates, true, 2);
  return { channel: SIMULATION_CHANNEL, version: 1, type: 'snapshot', state };
}

afterEach(() => replaceRuntimeDevices([]));

it('upgrades a 135-device stored home with a closed side gate, preserving all positions and grants', () => {
  const state = preview138();
  delete state.deviceStates['side-gate'];
  state.deviceStates['entry-gate'] = { on: true, level: 100 };
  state.deviceStates['master-curtains'] = { on: true, level: 45 };
  const saved: SimulationSnapshotMessage = {
    channel: SIMULATION_CHANNEL, version: 1, type: 'snapshot', state,
    access: { fullHome: false, roomIds: ['grounds'], deviceIds: ['entry-gate'], controllableDeviceIds: ['entry-gate'] },
  };
  expect(Object.keys(state.deviceStates)).toHaveLength(135);
  expect(parseSimulationSnapshotMessage(saved)).toBeNull();
  const restored = parseStoredSimulationSnapshotMessage(saved)!;
  expect(restored.state.deviceStates).toMatchObject({ ...state.deviceStates, 'side-gate': { on: false, level: 0 } });
  expect(restored.access).toEqual(saved.access);
  restored.state.deviceStates['side-gate'] = { on: true, level: 40 };
  expect(parseStoredSimulationSnapshotMessage(JSON.stringify(restored))).toEqual(restored);
});

describe('pre-117 stored room-door catalog migration', () => {
  it('restores the genuine 92-device cache without resetting existing settings, preferences or energy', () => {
    const previous = previousSnapshot();
    expect(Object.keys(previous.state.deviceStates)).toHaveLength(92);
    const original = JSON.stringify(previous);
    const restored = parseStoredSimulationSnapshotMessage(original);
    expect(restored).not.toBeNull();
    expect(Object.keys(restored!.state.deviceStates)).toHaveLength(AUTHORED_DEVICES.length);
    for (const [id, state] of Object.entries(previous.state.deviceStates)) expect(restored!.state.deviceStates[id]).toEqual(state);
    for (const door of ROOM_DOORS) expect(restored!.state.deviceStates[door.id]).toEqual({ on: false, level: 0 });
    expect({ ...restored!.state, deviceStates: previous.state.deviceStates }).toEqual(previous.state);
    expect(JSON.stringify(previous)).toBe(original);
    expect(parseSimulationSnapshotMessage(restored)).toEqual(restored);
  });

  it('also restores the pre-gas 90-device catalog without broadening the migration allowlist', () => {
    const previous = previousSnapshot();
    for (const id of Object.values(GAS_DEVICE_IDS)) delete previous.state.deviceStates[id];
    expect(Object.keys(previous.state.deviceStates)).toHaveLength(90);
    const restored = parseStoredSimulationSnapshotMessage(previous);
    expect(restored).not.toBeNull();
    for (const id of Object.values(GAS_DEVICE_IDS)) expect(restored!.state.deviceStates[id].on).toBe(true);
    expect(restored!.state.deviceStates['master-blinds']).toEqual(previous.state.deviceStates['master-blinds']);
  });

  it('preserves saved placement metadata and controls even before the active placement catalog loads', () => {
    const previous = previousSnapshot();
    const fixture: RuntimePlacedDevice = { id: 'placed-00000000-0000-4000-8000-000000000001', name: 'Reading light',
      placement: createDefaultDevicePlacement('master-bedside-left', 'living')! };
    previous.placements = [fixture];
    previous.state.deviceStates[fixture.id] = { on: true, level: 34, settings: { brightness: 34 } };
    const restored = parseStoredSimulationSnapshotMessage(previous);
    expect(restored?.placements).toEqual([fixture]);
    expect(restored?.state.deviceStates[fixture.id]).toEqual(previous.state.deviceStates[fixture.id]);
    delete previous.state.deviceStates[fixture.id];
    expect(parseStoredSimulationSnapshotMessage(previous)).toBeNull();
  });

  it('never adds room or device grants while upgrading a scoped cache', () => {
    const previous = previousSnapshot();
    previous.access = { fullHome: false, roomIds: ['living'], deviceIds: ['living-light'], controllableDeviceIds: ['living-light'] };
    expect(parseStoredSimulationSnapshotMessage(previous)?.access).toEqual(previous.access);
  });

  it('retains any already-saved door position rather than replacing it with the closed default', () => {
    const previous = previousSnapshot();
    previous.state.deviceStates['bedroom-1-door'] = { on: true, level: 45 };
    expect(parseStoredSimulationSnapshotMessage(previous)?.state.deviceStates['bedroom-1-door']).toEqual({ on: true, level: 45 });
  });

  it('rejects missing original fixtures, unknown devices and malformed values without resetting them', () => {
    const missing = previousSnapshot(); delete missing.state.deviceStates['living-light'];
    const unknown = previousSnapshot(); unknown.state.deviceStates['unknown-door'] = { on: false, level: 0 };
    const malformed = previousSnapshot(); malformed.state.deviceStates['master-blinds'] = { on: false, level: 37 };
    for (const previous of [missing, unknown, malformed]) expect(parseStoredSimulationSnapshotMessage(previous)).toBeNull();
  });

  it('does not accept incomplete live host snapshots after enabling stored-cache migration', () => {
    const previous = previousSnapshot();
    expect(parseSimulationSnapshotMessage(previous)).toBeNull();
    expect(parseSimulationSnapshotMessage(JSON.stringify(previous))).toBeNull();
    expect(parseStoredSimulationSnapshotMessage(previous)).not.toBeNull();
  });
});

describe('bedroom windows and curtain upgrade', () => {
  it('restores a 119-device home, retaining the original blind, door and energy state', () => {
    const state = preview138();
    delete state.deviceStates['side-gate'];
    for (const id of BEDROOM_TREATMENT_IDS) delete state.deviceStates[id];
    state.deviceStates['master-blinds'] = { on: true, level: 37, settings: { scheduleEnabled: true } };
    state.deviceStates['bedroom-1-door'] = { on: true, level: 65 };
    expect(Object.keys(state.deviceStates)).toHaveLength(119);
    const saved = JSON.stringify({ channel: SIMULATION_CHANNEL, version: 1, type: 'snapshot', state });
    expect(parseSimulationSnapshotMessage(saved)).toBeNull();
    const restored = parseStoredSimulationSnapshotMessage(saved)!.state;
    const { deviceStates, ...settings } = restored;
    expect({ ...settings, deviceStates: state.deviceStates }).toEqual(state);
    expect(deviceStates).toMatchObject(state.deviceStates);
    for (const id of BEDROOM_TREATMENT_IDS) {
      const open = id.endsWith('-curtains');
      expect(deviceStates[id]).toMatchObject({ on: open, level: open ? 100 : 0 });
    }
    deviceStates['master-curtains'] = { on: true, level: 45 };
    deviceStates['master-window'] = { on: true, level: 80 };
    const updated = JSON.stringify({ ...JSON.parse(saved), state: restored });
    expect(parseStoredSimulationSnapshotMessage(updated)?.state).toEqual(restored);
    expect(parseSimulationSnapshotMessage(updated)?.state).toEqual(restored);
  });
});
