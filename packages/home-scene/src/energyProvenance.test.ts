import { describe, expect, it } from 'vitest';
import { DEVICES } from './data';
import { advanceEnergySimulation, createEnergyRuntime, parseEnergyRuntime, readEnergyAllocation, readEnergyFlow, type EnergyRuntime } from './energySimulation';
import { createEnergyProvenance, readEnergyProvenance, type EnergyOrigin } from './energyProvenance';
import type { DeviceStates } from './simulationTypes';

/** Seed an isolated, idle plant with explicit source settings and no persistent account data. */
function property(): DeviceStates {
  return { ...Object.fromEntries(DEVICES.map((device) => [device.id, { on: false, level: device.defaultLevel }])),
    'utility-energy': { on: true, level: 50, settings: { gridAvailable: true } },
    'utility-battery': { on: true, level: 10, settings: { storageMode: 'backup', reservePercent: 10 } },
    'utility-solar': { on: true, level: 70 },
    'utility-generator': { on: false, level: 65, settings: { generatorMode: 'manual' } },
  };
}

/** Exercise the actual foreground integrator, preserving its five-second batch bound. */
function advance(runtime: EnergyRuntime, states: DeviceStates, night: boolean, seconds: number): EnergyRuntime {
  let next = runtime;
  for (let elapsed = 0; elapsed < seconds; elapsed += 5) next = advanceEnergySimulation(next, states, night, Math.min(5, seconds - elapsed));
  return next;
}

/** Check source-specific storage conservation and strict persistence after every scenario. */
function expectConserved(runtime: EnergyRuntime): void {
  const ledger = runtime.provenance!;
  const summary = readEnergyProvenance(runtime);
  expect(summary.sourceRows.reduce((sum, row) => sum + row.storedKwh, 0)).toBeCloseTo(runtime.batteryKwh, 8);
  expect(summary.totalDeliveredKwh).toBeCloseTo(runtime.loadKwh - ledger.baseline.loadKwh, 8);
  for (const row of summary.sourceRows) {
    expect(row.storedKwh + row.batteryDeliveredKwh).toBeCloseTo(row.chargedKwh + (row.id === 'unknown' ? ledger.initialStoredKwh : 0), 8);
    expect(row.storedKwh).toBeGreaterThanOrEqual(0);
    expect(row.deliveredKwh).toBeGreaterThanOrEqual(0);
  }
  expect(parseEnergyRuntime(JSON.parse(JSON.stringify(runtime)))).toEqual(runtime);
}

/** Locate a deterministic summary row without depending on presentation ordering. */
function source(runtime: EnergyRuntime, origin: EnergyOrigin) { return readEnergyProvenance(runtime).sourceRows.find((row) => row.id === origin)!; }

describe('prospective source attribution', () => {
  it('shows initial charge as unknown without fabricating consumption or mutating a new runtime', () => {
    const states = property(); states['utility-battery'].level = 78;
    const runtime = createEnergyRuntime(states); const saved = structuredClone(runtime);
    const summary = readEnergyProvenance(runtime);
    expect(summary).toMatchObject({ solarPercent: null, hasTrackedEnergy: false, trackedSeconds: 0, totalDeliveredKwh: 0, targetPercent: 99, lossesMode: 'not-modeled' });
    expect(source(runtime, 'unknown').storedKwh).toBeCloseTo(18.72);
    expect(source(runtime, 'solar').storedKwh).toBe(0);
    expect(runtime).toEqual(saved); expect(runtime.provenance).toBeUndefined();
  });

  it('migrates legacy energy prospectively and never reattributes old load or battery history to solar', () => {
    const states = property(); states['utility-battery'].level = 78; states['utility-battery'].settings!.storageMode = 'self-use';
    states['kitchen-fridge'].on = true;
    const legacy = { ...createEnergyRuntime(states), elapsedSeconds: 7200, solarKwh: 10, gridKwh: 2, generatorKwh: 1, loadKwh: 9 };
    expect(parseEnergyRuntime(legacy)).toEqual(legacy);
    const next = advance(legacy, states, true, 5);
    expect(next.provenance!.baseline).toMatchObject({ elapsedSeconds: 7200, solarKwh: 10, gridKwh: 2, generatorKwh: 1, loadKwh: 9 });
    expect(readEnergyProvenance(next).trackedSeconds).toBe(5);
    expect(readEnergyProvenance(next).solarPercent).toBe(0);
    expect(source(next, 'unknown').batteryDeliveredKwh).toBeCloseTo(0.18 * 5 / 3600);
    expect(source(next, 'solar').deliveredKwh).toBe(0);
    expectConserved(next);
  });

  it('records solar charging once and credits only solar-origin energy subsequently delivered to loads', () => {
    const states = property();
    let runtime = advance(createEnergyRuntime(states), states, false, 600);
    expect(readEnergyProvenance(runtime).solarPercent).toBeNull();
    expect(source(runtime, 'solar').chargedKwh).toBeCloseTo(5 / 6);
    expect(source(runtime, 'solar').deliveredKwh).toBe(0);
    expect(readEnergyProvenance(runtime).curtailedKwh).toBeCloseTo(3.4 / 6);
    const share = source(runtime, 'solar').storedKwh / runtime.batteryKwh;
    states['utility-energy'].settings!.gridAvailable = false;
    states['kitchen-fridge'].on = true;
    runtime = advance(runtime, states, true, 300);
    expect(source(runtime, 'solar').batteryDeliveredKwh).toBeCloseTo(0.18 / 12 * share, 9);
    expect(readEnergyProvenance(runtime).solarPercent).toBeCloseTo(share * 100, 8);
    expect(source(runtime, 'unknown').deliveredKwh).toBeGreaterThan(0);
    expectConserved(runtime);
  });

  it('attributes mixed solar, JPS and generator charging proportionally through later battery discharge', () => {
    const states = property();
    let runtime = advance(createEnergyRuntime(states), states, false, 120);
    states['utility-solar'].on = false; states['utility-battery'].settings!.storageMode = 'charge';
    runtime = advance(runtime, states, true, 180);
    states['utility-energy'].settings!.gridAvailable = false; states['utility-generator'].on = true;
    runtime = advance({ ...runtime, generatorPhase: 'running', phaseSeconds: 40 }, states, true, 60);
    expect(source(runtime, 'solar').chargedKwh).toBeCloseTo(5 * 120 / 3600);
    expect(source(runtime, 'grid').chargedKwh).toBeCloseTo(5 * 180 / 3600);
    expect(source(runtime, 'generator').chargedKwh).toBeCloseTo(5 * 60 / 3600);
    const shares = readEnergyProvenance(runtime).sourceRows.map((row) => ({ id: row.id, share: row.storedKwh / runtime.batteryKwh }));
    states['utility-generator'].on = false; states['kitchen-fridge'].on = true;
    runtime = advance(runtime, states, true, 120);
    for (const row of shares) expect(source(runtime, row.id).batteryDeliveredKwh).toBeCloseTo(0.18 * 120 / 3600 * row.share, 9);
    expect(readEnergyProvenance(runtime).gridImportKwh).toBeCloseTo(0.25);
    expect(readEnergyProvenance(runtime).generatorKwh).toBeCloseTo(1 / 12);
    expectConserved(runtime);
  });

  it.each(['solar', 'grid', 'generator'] as const)('credits direct %s supply to the home without treating it as battery discharge', (origin) => {
    const states = property(); states['utility-battery'].on = false; states['kitchen-fridge'].on = true;
    states['utility-solar'].on = origin === 'solar'; states['utility-energy'].settings!.gridAvailable = origin !== 'generator';
    states['utility-generator'].on = origin === 'generator';
    let runtime = createEnergyRuntime(states);
    if (origin === 'generator') runtime = { ...runtime, generatorPhase: 'running', phaseSeconds: 40 };
    runtime = advance(runtime, states, origin !== 'solar', 30);
    expect(source(runtime, origin).directKwh).toBeCloseTo(0.18 / 120);
    expect(source(runtime, origin).batteryDeliveredKwh).toBe(0);
    expect(readEnergyProvenance(runtime).solarPercent).toBe(origin === 'solar' ? 100 : 0);
    expectConserved(runtime);
  });

  it('records curtailed potential and unmet demand separately without adding either to delivered energy', () => {
    const states = property(); states['utility-battery'].on = false; states['kitchen-fridge'].on = true;
    let runtime = advance(createEnergyRuntime(states), states, false, 30);
    const delivered = readEnergyProvenance(runtime).totalDeliveredKwh;
    expect(readEnergyProvenance(runtime).curtailedKwh).toBeCloseTo((8.4 - 0.18) / 120);
    states['utility-energy'].settings!.gridAvailable = false;
    runtime = advance(runtime, states, true, 30);
    expect(readEnergyProvenance(runtime).unservedKwh).toBeCloseTo(0.18 / 120);
    expect(readEnergyProvenance(runtime).totalDeliveredKwh).toBe(delivered);
    expectConserved(runtime);
  });

  it('preserves attribution across pause/save/reload and rejects forecast reads as additional history', () => {
    const states = property(); states['kitchen-fridge'].on = true;
    const runtime = advance(createEnergyRuntime(states), states, false, 30); const saved = structuredClone(runtime);
    readEnergyProvenance(runtime); readEnergyFlow(runtime, states, true); readEnergyAllocation(runtime, states, true);
    advanceEnergySimulation(runtime, states, true, 5);
    expect(runtime).toEqual(saved);
    const paused = { ...runtime, enabled: false };
    expect(advanceEnergySimulation(paused, states, true, 5)).toBe(paused);
    const restored = parseEnergyRuntime(JSON.parse(JSON.stringify(paused)))!;
    expect(readEnergyProvenance(restored)).toEqual(readEnergyProvenance(runtime));
    const resumed = advanceEnergySimulation({ ...restored, enabled: true }, states, true, 5);
    expect(readEnergyProvenance(resumed).trackedSeconds).toBe(35);
    expectConserved(resumed);
  });

  it('keeps existing dispatch identical whether a valid source ledger is already present or lazily seeded', () => {
    const states = property(); states['utility-water-heater'].on = true;
    const legacy = createEnergyRuntime(states);
    const withLedger = { ...legacy, provenance: createEnergyProvenance(legacy) };
    expect(readEnergyFlow(withLedger, states, false)).toEqual(readEnergyFlow(legacy, states, false));
    expect(advanceEnergySimulation(withLedger, states, false, 5)).toEqual(advanceEnergySimulation(legacy, states, false, 5));
  });

  it('stops at the bounded timeline horizon rather than accumulate energy outside its tracked period', () => {
    const states = property(); states['kitchen-fridge'].on = true;
    const runtime = { ...createEnergyRuntime(states), elapsedSeconds: 1e9 };
    expect(advanceEnergySimulation(runtime, states, false, 5)).toBe(runtime);
  });
});

describe('strict saved source ledger', () => {
  it('rejects wrong versions, incomplete/extra fields, nonfinite counters and impossible origin balances', () => {
    const states = property(); states['kitchen-fridge'].on = true;
    const runtime = advance(createEnergyRuntime(states), states, false, 5);
    const ledger = runtime.provenance!;
    for (const invalid of [null, [], {}, { ...ledger, version: 2 }, { ...ledger, extra: true }]) {
      expect(parseEnergyRuntime({ ...runtime, provenance: invalid })).toBeNull();
    }
    for (const invalid of [NaN, Infinity, -1, 1e10, '1']) {
      expect(parseEnergyRuntime({ ...runtime, provenance: { ...ledger, curtailedKwh: invalid } })).toBeNull();
      expect(parseEnergyRuntime({ ...runtime, provenance: { ...ledger, storedKwh: { ...ledger.storedKwh, solar: invalid } } })).toBeNull();
    }
    expect(parseEnergyRuntime({ ...runtime, provenance: { ...ledger, storedKwh: { ...ledger.storedKwh, solar: 1 } } })).toBeNull();
    expect(parseEnergyRuntime({ ...runtime, provenance: { ...ledger, initialStoredKwh: 25 } })).toBeNull();
    expect(parseEnergyRuntime({ ...runtime, provenance: { ...ledger, baseline: { ...ledger.baseline, elapsedSeconds: 100 } } })).toBeNull();
    expect(parseEnergyRuntime({ ...runtime, provenance: { ...ledger, directKwh: { ...ledger.directKwh, unknown: 1 } } })).toBeNull();
    expect(parseEnergyRuntime({ ...runtime, provenance: { ...ledger, directKwh: { ...ledger.directKwh, solar: 1 } } })).toBeNull();
    expect(parseEnergyRuntime({ ...runtime, provenance: { ...ledger, chargedKwh: { ...ledger.chargedKwh, unknown: 1 } } })).toBeNull();
  });
});
