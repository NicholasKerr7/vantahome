import { describe, expect, it } from 'vitest';
import { DEVICES } from './data';
import {
  advanceEnergySimulation, createEnergyRuntime, DEMO_ENERGY_CONFIG as CONFIG,
  parseEnergyRuntime, readEnergyFlow, type EnergyRuntime,
} from './energySimulation';
import type { DeviceStates } from './simulationTypes';

/** Isolate the plant and explicit appliance loads without reading persisted user state. */
function property(): DeviceStates {
  return {
    ...Object.fromEntries(DEVICES.map((device) => [device.id, { on: false, level: device.defaultLevel }])),
    'utility-energy': { on: true, level: 55, settings: { gridAvailable: false } },
    'utility-battery': { on: true, level: 78, settings: { storageMode: 'self-use', reservePercent: 25 } },
    'utility-solar': { on: true, level: 70 },
    'utility-generator': { on: false, level: 65, settings: { generatorMode: 'auto' } },
    'kitchen-fridge': { on: true, level: 50 },
  };
}

/** Advance only real foreground-sized calls, retaining every observable supply transition. */
function tick(runtime: EnergyRuntime, states: DeviceStates, seconds: number, night = true): EnergyRuntime {
  let next = runtime;
  for (let elapsed = 0; elapsed < seconds; elapsed += 1) next = advanceEnergySimulation(next, states, night, 1);
  return next;
}

/** Request 5.98 kW, exceeding battery output while remaining within generator capacity. */
function requestHeavyLoads(states: DeviceStates, on: boolean): void {
  states['laundry-dryer'].on = on;
  states['utility-water-heater'].on = on;
}

describe('generator source continuity', () => {
  it('keeps the sole generator online when a disabled battery still has high saved charge', () => {
    const states = property();
    states['utility-battery'].on = false;
    let runtime = tick(createEnergyRuntime(states), states, 13);
    for (let elapsed = 0; elapsed < 150; elapsed += 1) {
      expect(runtime.generatorPhase).toBe('running');
      expect(readEnergyFlow(runtime, states, true)).toMatchObject({ homeKw: 0.18, unservedKw: 0 });
      runtime = tick(runtime, states, 1);
    }
  });

  it.each(['self-use', 'backup', 'charge'])('starts for sustained excess demand even at 78%% charge in %s mode', (mode) => {
    const states = property();
    states['utility-battery'].settings!.storageMode = mode;
    requestHeavyLoads(states, true);
    let runtime = tick(createEnergyRuntime(states), states, 20);
    expect(runtime.generatorPhase).toBe('running');
    for (let elapsed = 0; elapsed < 60; elapsed += 1) {
      expect(readEnergyFlow(runtime, states, true).homeKw).toBeCloseTo(5.98);
      expect(readEnergyFlow(runtime, states, true).unservedKw).toBe(0);
      runtime = tick(runtime, states, 1);
      expect(runtime.generatorPhase).toBe('running');
    }
  });

  it('does not start for a brief overload that disappears before the demand delay', () => {
    const states = property();
    requestHeavyLoads(states, true);
    let runtime = tick(createEnergyRuntime(states), states, 2);
    expect(runtime.generatorPhase).toBe('off');
    requestHeavyLoads(states, false);
    runtime = tick(runtime, states, 10);
    expect(runtime.generatorPhase).toBe('off');
    requestHeavyLoads(states, true);
    expect(tick(runtime, states, 2).generatorPhase).toBe('off');
  });

  it('never stops an already-running generator while battery capacity cannot replace it', () => {
    const states = property();
    requestHeavyLoads(states, true);
    const running: EnergyRuntime = { ...createEnergyRuntime(states), generatorPhase: 'running', phaseSeconds: 40 };
    const next = tick(running, states, 60);
    expect(next.generatorPhase).toBe('running');
    expect(readEnergyFlow(next, states, true).homeKw).toBeCloseTo(5.98);
  });

  it('requires stable replacement supply and resets that wait after renewed demand', () => {
    const states = property();
    let runtime: EnergyRuntime = { ...createEnergyRuntime(states), generatorPhase: 'running', phaseSeconds: 40 };
    runtime = tick(runtime, states, 3);
    expect(runtime.generatorPhase).toBe('running');
    requestHeavyLoads(states, true);
    runtime = tick(runtime, states, 1);
    requestHeavyLoads(states, false);
    runtime = tick(runtime, states, 3);
    expect(runtime.generatorPhase).toBe('running');
    runtime = tick(runtime, states, 2);
    expect(runtime.generatorPhase).toBe('cooling');
    expect(readEnergyFlow(runtime, states, true)).toMatchObject({ homeKw: 0.18, batteryKw: 0.18, generatorKw: 0 });
  });

  it('keeps minimum running time even when replacement supply is ready', () => {
    const states = property();
    let runtime: EnergyRuntime = { ...createEnergyRuntime(states), generatorPhase: 'running', phaseSeconds: 0 };
    runtime = tick(runtime, states, CONFIG.generatorMinimumRunSeconds);
    expect(runtime.generatorPhase).toBe('running');
    runtime = tick(runtime, states, 1);
    expect(runtime.generatorPhase).toBe('cooling');
  });

  it('can hand off to sufficient solar even with storage disabled', () => {
    const states = property();
    states['utility-battery'].on = false;
    const running: EnergyRuntime = { ...createEnergyRuntime(states), generatorPhase: 'running', phaseSeconds: 40 };
    const next = tick(running, states, 5, false);
    expect(next.generatorPhase).toBe('cooling');
    expect(readEnergyFlow(next, states, false)).toMatchObject({ homeKw: 0.18, solarKw: 0.18, unservedKw: 0 });
  });

  it('requalifies a cooling generator when its replacement becomes unavailable', () => {
    const states = property();
    let runtime: EnergyRuntime = { ...createEnergyRuntime(states), generatorPhase: 'cooling', phaseSeconds: 1 };
    states['utility-battery'].on = false;
    runtime = tick(runtime, states, 1);
    expect(runtime.generatorPhase).toBe('warming');
    expect(readEnergyFlow(runtime, states, true).generatorKw).toBe(0);
    runtime = tick(runtime, states, CONFIG.generatorWarmSeconds - 1);
    expect(runtime.generatorPhase).toBe('running');
    expect(readEnergyFlow(runtime, states, true).homeKw).toBe(0.18);
  });

  it('preserves explicit Manual stop and Auto release semantics', () => {
    const states = property();
    states['utility-battery'].on = false;
    const running: EnergyRuntime = { ...createEnergyRuntime(states), generatorPhase: 'running', phaseSeconds: 40 };
    expect(tick(running, states, 1).generatorPhase).toBe('running');
    states['utility-generator'].settings!.generatorMode = 'manual';
    expect(tick(running, states, 1).generatorPhase).toBe('cooling');
  });

  it('still fails on exhausted fuel, never inventing continuity', () => {
    const states = property();
    states['utility-battery'].on = false;
    const running: EnergyRuntime = { ...createEnergyRuntime(states), generatorPhase: 'running', phaseSeconds: 40, fuelPercent: 0 };
    const next = tick(running, states, 1);
    expect(next.generatorPhase).toBe('failed');
    expect(readEnergyFlow(next, states, true)).toMatchObject({ homeKw: 0, unservedKw: 0.18 });
  });
});

describe('grid restoration continuity', () => {
  it('stages a new flexible load requested during qualification without shedding the backed-up fridge', () => {
    const states = property(); states['utility-generator'].settings!.generatorMode = 'manual';
    let runtime = tick(createEnergyRuntime(states), states, 1);
    states['utility-energy'].settings!.gridAvailable = true;
    runtime = tick(runtime, states, 5);
    requestHeavyLoads(states, true);
    runtime = tick(runtime, states, 10);
    const flow = readEnergyFlow(runtime, states, true);
    expect(flow.deferredDeviceIds).toContain('utility-water-heater');
    expect(flow.deferredDeviceIds).not.toContain('kitchen-fridge');
    expect(readEnergyFlow(tick(runtime, states, 20), states, true).unservedKw).toBe(0);
  });
  it('keeps solar-recovered flexible loads supplied when JPS becomes ready', () => {
    const states = property();
    states['utility-battery'].on = false;
    states['utility-generator'].settings!.generatorMode = 'manual';
    states['utility-water-heater'].on = true;
    let runtime = tick(createEnergyRuntime(states), states, 1);
    states['utility-energy'].settings!.gridAvailable = true;
    runtime = tick(runtime, states, 5);
    expect(readEnergyFlow(runtime, states, false).homeKw).toBeCloseTo(3.18);
    for (let second = 0; second < 36; second += 1) {
      runtime = tick(runtime, states, 1, false);
      expect(readEnergyFlow(runtime, states, false).unservedKw).toBe(0);
    }
    expect(runtime.gridRestorePendingIds).toBeUndefined();
  });

  it('still stages genuinely waiting loads and rebuilds the list on a repeated outage', () => {
    const states = property();
    states['utility-battery'].on = false;
    states['utility-generator'].settings!.generatorMode = 'manual';
    states['utility-water-heater'].on = true;
    let runtime = tick(createEnergyRuntime(states), states, 1);
    for (let outage = 0; outage < 2; outage += 1) {
      states['utility-energy'].settings!.gridAvailable = true;
      runtime = tick(runtime, states, 15);
      expect(readEnergyFlow(runtime, states, true).deferredDeviceIds).toContain('utility-water-heater');
      runtime = tick(runtime, states, 20);
      expect(readEnergyFlow(runtime, states, true).unservedKw).toBe(0);
      states['utility-energy'].settings!.gridAvailable = false;
      runtime = tick(runtime, states, 1);
      expect(readEnergyFlow(runtime, states, true).homeKw).toBe(0);
    }
  });

  it('validates new qualification counters while retaining legacy saves and paused timers', () => {
    const states = property();
    const runtime = createEnergyRuntime(states);
    expect(parseEnergyRuntime(runtime)).toEqual(runtime);
    for (const field of ['generatorDemandSeconds', 'generatorHandoffSeconds'] as const) {
      for (const invalid of [-1, Infinity, NaN, '1', CONFIG[field] + 1]) {
        expect(parseEnergyRuntime({ ...runtime, [field]: invalid })).toBeNull();
      }
    }
    const saved = { ...runtime, enabled: false, generatorDemandSeconds: 2, generatorHandoffSeconds: 4 };
    expect(advanceEnergySimulation(saved, states, true, 5)).toBe(saved);
    expect(parseEnergyRuntime(JSON.parse(JSON.stringify(saved)))).toEqual(saved);
  });
});
