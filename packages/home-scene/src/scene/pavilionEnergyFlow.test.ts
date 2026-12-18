import { afterEach, describe, expect, it } from 'vitest';
import { DEVICES, ROOMS, getDevice, installRuntimeDeviceDefinitions } from '../data';
import { createEnergyRuntime, readEnergyAllocation, readEnergyFlow } from '../energySimulation';
import { FULL_SCENE_ACCESS, type SceneAccess } from '../sceneAccess';
import type { SimulationSnapshot } from '../simulationBridgeProtocol';
import { PAVILION_OUTPUT_CHANNELS, pavilionCircuitPower } from './pavilionCableGeometry';
import { derivePavilionEnergyFlow, type PavilionEnergyFlow } from './pavilionEnergyFlow';

/** A complete idle property makes each added demand and source transfer explicit. */
function snapshot(night = false): SimulationSnapshot {
  const deviceStates = {
    ...Object.fromEntries(DEVICES.map((device) => [device.id, { on: false, level: device.defaultLevel }])),
    'utility-energy': { on: true, level: 55, settings: { gridAvailable: true } },
    'utility-battery': { on: true, level: 78, settings: { storageMode: 'backup', reservePercent: 25 } },
    'utility-solar': { on: true, level: 70 },
    'utility-generator': { on: false, level: 65, settings: { generatorMode: 'auto' } },
  };
  return { deviceStates, lightingMode: night ? 'night' : 'day', night, motionDisabled: false, energy: createEnergyRuntime(deviceStates), energyMode: 'local' };
}

/** Presentation grants are explicit even for owner-added devices. */
function access(): SceneAccess {
  return { ...FULL_SCENE_ACCESS, deviceIds: DEVICES.map(({ id }) => id) };
}

/** Ensure branch demand and source directions exactly conserve the existing simulated balance. */
function expectConserved(presentation: PavilionEnergyFlow): void {
  expect(PAVILION_OUTPUT_CHANNELS.reduce((sum, { id }) => sum + pavilionCircuitPower(presentation, id).kw, 0)).toBeCloseTo(presentation.homeKw, 10);
  expect(presentation.rooms.reduce((sum, room) => sum + room.kw, 0)).toBeCloseTo(presentation.homeKw, 10);
  expect(presentation.rooms.reduce((sum, room) => sum + room.requestedKw, 0)).toBeCloseTo(presentation.requestedKw, 10);
  expect(presentation.homeKw + presentation.unservedKw).toBeCloseTo(presentation.requestedKw, 10);
  expect(presentation.sources.reduce((sum, route) => sum + (route.direction === 'from-bus' ? -route.kw : route.kw), 0)).toBeCloseTo(presentation.homeKw, 10);
}

afterEach(() => installRuntimeDeviceDefinitions([]));

describe('pavilion simulated allocation', () => {
  it('routes daylight production to real room demand and reverses only the storage cable when charging', () => {
    const state = snapshot();
    state.deviceStates['utility-water-heater'].on = true;
    state.deviceStates['kitchen-fridge'].on = true;
    const original = JSON.stringify(state);
    const result = derivePavilionEnergyFlow({ snapshot: state, access: access() })!;
    expect(result.sources).toEqual([
      { id: 'solar', kw: 8, active: true, direction: 'to-bus' },
      { id: 'battery', kw: 4.82, active: true, direction: 'from-bus' },
      { id: 'grid', kw: 0, active: false, direction: 'idle' },
      { id: 'generator', kw: 0, active: false, direction: 'idle' },
    ]);
    expect(result.rooms).toEqual(ROOMS.flatMap((room) => room.id === getDevice('kitchen-fridge')!.roomId
      ? [{ roomId: room.id, kw: 0.18, requestedKw: 0.18, waitingCount: 0, deviceCount: 1 }]
      : room.id === getDevice('utility-water-heater')!.roomId
        ? [{ roomId: room.id, kw: 3, requestedKw: 3, waitingCount: 0, deviceCount: 1 }] : []));
    expectConserved(result);
    expect(JSON.stringify(state)).toBe(original);
  });

  it('shows discharge at night, then grid import when storage reaches its configured reserve', () => {
    const state = snapshot(true);
    state.deviceStates['kitchen-fridge'].on = true;
    state.deviceStates['utility-battery'].settings!.storageMode = 'self-use';
    const result = derivePavilionEnergyFlow({ snapshot: state, access: access() })!;
    expect(result.sources.find(({ id }) => id === 'battery')).toMatchObject({ kw: 0.18, direction: 'to-bus', active: true });
    expect(result.sources.find(({ id }) => id === 'solar')).toMatchObject({ kw: 0, direction: 'idle', active: false });
    expectConserved(result);
    state.energy!.batteryKwh = 6;
    const reserve = derivePavilionEnergyFlow({ snapshot: state, access: access() })!;
    expect(reserve.sources.find(({ id }) => id === 'grid')).toMatchObject({ kw: 0.18, direction: 'to-bus', active: true });
    expect(reserve.sources.find(({ id }) => id === 'battery')).toMatchObject({ kw: 0, direction: 'idle', active: false });
    expectConserved(reserve);
  });

  it.each(['starting', 'warming', 'running', 'cooling'] as const)('does not animate an isolated generator in its %s phase', (phase) => {
    const state = snapshot(true);
    state.energy!.generatorPhase = phase;
    state.deviceStates['utility-generator'].on = true;
    state.deviceStates['kitchen-fridge'].on = true;
    const result = derivePavilionEnergyFlow({ snapshot: state, access: access() })!;
    expect(result.sources.find(({ id }) => id === 'generator')).toEqual({ id: 'generator', kw: 0, active: false, direction: 'idle' });
    expectConserved(result);
  });

  it('supplies generator backup during an outage and distinguishes unserved protected previews from electrical supply', () => {
    const state = snapshot(true);
    state.deviceStates['utility-energy'].settings!.gridAvailable = false;
    state.deviceStates['utility-battery'].on = false;
    state.deviceStates['kitchen-fridge'].on = true;
    const smoke = DEVICES.find((device) => device.kind === 'smoke')!;
    state.deviceStates[smoke.id].on = true;
    const withoutSupply = derivePavilionEnergyFlow({ snapshot: state, access: access() })!;
    expect(withoutSupply.homeKw).toBe(0);
    expect(withoutSupply.rooms.reduce((sum, room) => sum + room.waitingCount, 0)).toBe(2);
    expect(readEnergyFlow(state.energy!, state.deviceStates, true).deferredDeviceIds).not.toContain(smoke.id);
    expect(readEnergyAllocation(state.energy!, state.deviceStates, true).loads.find(({ deviceId }) => deviceId === smoke.id)).toMatchObject({ requestedKw: 0.002, suppliedKw: 0 });
    expectConserved(withoutSupply);
    state.energy!.generatorPhase = 'running';
    const supplied = derivePavilionEnergyFlow({ snapshot: state, access: access() })!;
    expect(supplied.sources.find(({ id }) => id === 'generator')!.kw).toBeCloseTo(0.182);
    expect(supplied.rooms.every((room) => room.waitingCount === 0)).toBe(true);
    expectConserved(supplied);
  });

  it('keeps restoration-waiting rooms unpowered until their actual priority stage is eligible', () => {
    const state = snapshot(true);
    state.energy!.gridRecoverySeconds = 16;
    state.energy!.gridRestorePendingIds = ['utility-water-heater'];
    state.deviceStates['utility-water-heater'].on = true;
    const waiting = derivePavilionEnergyFlow({ snapshot: state, access: access() })!;
    expect(waiting.rooms).toEqual([{ roomId: getDevice('utility-water-heater')!.roomId, kw: 0, requestedKw: 3, waitingCount: 1, deviceCount: 1 }]);
    expectConserved(waiting);
    state.energy!.gridRecoverySeconds = 35;
    const restored = derivePavilionEnergyFlow({ snapshot: state, access: access() })!;
    expect(restored.rooms[0]).toMatchObject({ kw: 3, waitingCount: 0 });
    expectConserved(restored);
  });

  it('does not infer room consumption from independent solar poles, openings or absent demand', () => {
    const state = snapshot(true);
    for (const device of DEVICES.filter((device) => device.model === 'solar-streetlight' || ['gate', 'door', 'window', 'blinds'].includes(device.kind))) {
      state.deviceStates[device.id] = { on: true, level: 100 };
    }
    const result = derivePavilionEnergyFlow({ snapshot: state, access: access() })!;
    expect(result.rooms).toEqual([]);
    expect(result.sources.every((route) => !route.active)).toBe(true);
    expectConserved(result);
  });

  it('counts each clear PDLC bank once on its own room and hides incomplete allocations', () => {
    const state = snapshot();
    state.deviceStates['lower-bedroom-glass'].on = true;
    state.deviceStates['lower-lounge-glass'].on = true;
    const both = derivePavilionEnergyFlow({ snapshot: state, access: access() })!;
    expect(both.rooms).toHaveLength(2);
    expect(pavilionCircuitPower(both, 'lower').kw).toBeCloseTo(0.1);
    expectConserved(both);

    state.deviceStates['lower-lounge-glass'].on = false;
    const single = derivePavilionEnergyFlow({ snapshot: state, access: access() })!;
    expect(single.rooms).toEqual([{ roomId: 'lower-bedroom', kw: 0.05, requestedKw: 0.05, waitingCount: 0, deviceCount: 1 }]);
    expectConserved(single);
    const scope = access();
    const restricted = { ...scope, deviceIds: scope.deviceIds.filter(id => id !== 'lower-bedroom-glass') };
    expect(derivePavilionEnergyFlow({ snapshot: state, access: restricted })).toBeNull();
  });

  it('isolates the six garden rooms on one lower output and darkens it on an unserved outage', () => {
    const state = snapshot(true);
    const lowerRooms = ROOMS.filter(({ floor }) => floor === 'lower');
    expect(lowerRooms).toHaveLength(6);
    for (const { id } of lowerRooms) state.deviceStates[id + '-light'] = { on: true, level: 100 };
    const supplied = derivePavilionEnergyFlow({ snapshot: state, access: access() })!;
    expect(supplied.rooms.map(({ roomId }) => roomId)).toEqual(lowerRooms.map(({ id }) => id));
    expect(pavilionCircuitPower(supplied, 'lower').kw).toBeCloseTo(0.21);
    expect(pavilionCircuitPower(supplied, 'ground').kw).toBe(0);
    expect(pavilionCircuitPower(supplied, 'services').kw).toBe(0);
    expectConserved(supplied);

    state.deviceStates['utility-energy'].settings!.gridAvailable = false;
    state.deviceStates['utility-battery'].on = false;
    const waiting = derivePavilionEnergyFlow({ snapshot: state, access: access() })!;
    expect(waiting.unservedKw).toBeCloseTo(0.21);
    expect(pavilionCircuitPower(waiting, 'lower')).toEqual({ kw: 0, direction: 0 });
    expectConserved(waiting);
  });

  it('includes owner-added devices in their current room without requiring a second demand model', () => {
    const template = getDevice('kitchen-fridge')!;
    const placed = { ...template, id: 'placed-fridge', roomId: 'family', templateDeviceId: template.id };
    installRuntimeDeviceDefinitions([placed]);
    const state = snapshot(true);
    state.deviceStates[placed.id].on = true;
    const result = derivePavilionEnergyFlow({ snapshot: state, access: access() })!;
    expect(result.rooms).toEqual([{ roomId: 'family', kw: 0.18, requestedKw: 0.18, waitingCount: 0, deviceCount: 1 }]);
    expectConserved(result);
  });
});

describe('pavilion authority boundary', () => {
  it('requires authorized complete canonical state, never layout sharing or a proposal', () => {
    const state = snapshot();
    expect(derivePavilionEnergyFlow({ access: access() })).toBeNull();
    expect(derivePavilionEnergyFlow({ snapshot: state })).toBeNull();
    expect(derivePavilionEnergyFlow({ snapshot: state, access: { ...access(), fullHome: false, propertyOverview: true, interiorLayout: true } })).toBeNull();
    expect(derivePavilionEnergyFlow({ snapshot: state, access: { ...access(), deviceIds: access().deviceIds.filter((id) => id !== 'utility-energy') } })).toBeNull();
    expect(derivePavilionEnergyFlow({ snapshot: state, access: { ...access(), deviceIds: access().deviceIds.filter((id) => id !== 'kitchen-fridge') } })).toBeNull();
    expect(derivePavilionEnergyFlow({ snapshot: state, access: access(), previewActive: true })).toBeNull();
    delete state.deviceStates['kitchen-fridge'];
    expect(derivePavilionEnergyFlow({ snapshot: state, access: access() })).toBeNull();
  });

  it.each(['shared-paused', 'location-paused'] as const)('removes stale power when authority is %s', (energyMode) => {
    const state = snapshot();
    expect(derivePavilionEnergyFlow({ snapshot: { ...state, energyMode }, access: access() })).toBeNull();
  });

  it('does not animate disabled, absent or legacy independent power samples', () => {
    const state = snapshot();
    expect(derivePavilionEnergyFlow({ snapshot: { ...state, energy: undefined }, access: access() })).toBeNull();
    expect(derivePavilionEnergyFlow({ snapshot: { ...state, energy: null }, access: access() })).toBeNull();
    state.energy!.enabled = false;
    expect(derivePavilionEnergyFlow({ snapshot: state, access: access() })).toBeNull();
  });
});
