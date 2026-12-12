import { afterEach, describe, expect, it, vi } from 'vitest';
import { DEVICES } from './data';
import { createDefaultSimulationSnapshot } from './simulationBridgeProtocol';
import { createEnergyRuntime, advanceEnergySimulation } from './energySimulation';
import { assessEnergySupplyImpact, requireEnergySupplyApproval } from './energySupplyReview';
import { cancelEnergyReviewPrompt, confirmEnergyReviewPrompt, getEnergyReviewPrompt, requestEnergyReviewPrompt } from './energyReviewPrompt';
import { createDefaultState, useHomeStore } from './state';
import { FULL_SCENE_ACCESS } from './sceneAccess';

/** One battery-backed appliance isolates source changes from unrelated default loads. */
function property() {
  const snapshot = createDefaultSimulationSnapshot();
  snapshot.deviceStates = Object.fromEntries(DEVICES.map((device) => [device.id, { on: false, level: device.defaultLevel }]));
  snapshot.deviceStates['utility-energy'] = { on: true, level: 55, settings: { gridAvailable: false } };
  snapshot.deviceStates['utility-battery'] = { on: true, level: 78, settings: { storageMode: 'self-use' } };
  snapshot.deviceStates['utility-generator'] = { on: false, level: 65, settings: { generatorMode: 'manual' } };
  snapshot.deviceStates['utility-solar'] = { on: true, level: 70 };
  snapshot.deviceStates['kitchen-fridge'].on = true;
  snapshot.energy = createEnergyRuntime(snapshot.deviceStates);
  snapshot.night = true;
  return snapshot;
}

afterEach(() => { cancelEnergyReviewPrompt(); vi.useRealTimers(); useHomeStore.setState({ ...createDefaultState(), access: FULL_SCENE_ACCESS }); });

describe('source command impact', () => {
  it('warns before disabling the sole battery without mutating either snapshot', () => {
    const before = property(); const after = structuredClone(before);
    after.deviceStates['utility-battery'].on = false;
    const immutable = JSON.stringify([before, after]);
    const impact = assessEnergySupplyImpact(before, after)!;
    expect(impact).toMatchObject({ affectedDeviceIds: ['kitchen-fridge'], lostWatts: 180 });
    expect(JSON.stringify([before, after])).toBe(immutable);
    expect(() => requireEnergySupplyApproval(before, after)).toThrow('Review');
    expect(() => requireEnergySupplyApproval(before, after, impact.key)).not.toThrow();
  });

  it.each(['grid', 'solar', 'generator'])('allows battery disable when %s carries the load continuously', (source) => {
    const before = property();
    if (source === 'grid') { before.deviceStates['utility-energy'].settings!.gridAvailable = true; before.energy!.gridRecoverySeconds = 35; }
    if (source === 'solar') before.night = false;
    if (source === 'generator') { before.deviceStates['utility-generator'].on = true; before.energy!.generatorPhase = 'running'; }
    const after = structuredClone(before); after.deviceStates['utility-battery'].on = false;
    expect(assessEnergySupplyImpact(before, after)).toBeNull();
  });

  it('detects generator cooldown and an unbridged Auto startup gap', () => {
    const before = property(); before.deviceStates['utility-battery'].on = false;
    before.deviceStates['utility-generator'].on = true;
    before.energy!.generatorPhase = 'running';
    const after = structuredClone(before); after.deviceStates['utility-generator'].on = false;
    expect(assessEnergySupplyImpact(before, after)?.affectedDeviceIds).toContain('kitchen-fridge');
    const battery = property(); battery.deviceStates['utility-generator'].settings!.generatorMode = 'auto';
    const disabled = structuredClone(battery); disabled.deviceStates['utility-battery'].on = false;
    expect(assessEnergySupplyImpact(battery, disabled)).not.toBeNull();
  });

  it('allows releasing a manual request when Auto must keep the sole generator running', () => {
    const before = property(); before.deviceStates['utility-battery'].on = false;
    before.deviceStates['utility-generator'] = { on: true, level: 65, settings: { generatorMode: 'auto' } };
    before.energy!.generatorPhase = 'running'; before.energy!.phaseSeconds = 40;
    const after = structuredClone(before); after.deviceStates['utility-generator'].on = false;
    expect(assessEnergySupplyImpact(before, after)).toBeNull();
  });

  it('excludes deliberately switched-off loads, paused/shared models and ordinary device edits', () => {
    const before = property(); const after = structuredClone(before);
    after.deviceStates['utility-battery'].on = false; after.deviceStates['kitchen-fridge'].on = false;
    expect(assessEnergySupplyImpact(before, after)).toBeNull();
    after.deviceStates['kitchen-fridge'].on = true;
    expect(assessEnergySupplyImpact({ ...before, energyMode: 'shared-paused' }, after)).toBeNull();
    expect(assessEnergySupplyImpact({ ...before, energy: { ...before.energy!, enabled: false } }, after)).toBeNull();
    expect(assessEnergySupplyImpact(before, { ...before, night: false })).toBeNull();
  });

  it('keeps an approval stable across harmless ticks but invalidates changed loads or source intent', () => {
    const before = property(); const after = structuredClone(before); after.deviceStates['utility-battery'].on = false;
    const impact = assessEnergySupplyImpact(before, after)!;
    const ticked = { ...before, energy: advanceEnergySimulation(before.energy!, before.deviceStates, true, 5) };
    expect(assessEnergySupplyImpact(ticked, after)?.key).toBe(impact.key);
    before.deviceStates['utility-water-heater'].on = true; after.deviceStates['utility-water-heater'].on = true;
    expect(() => requireEnergySupplyApproval(before, after, impact.key)).toThrow();
  });
});

describe('review and standalone command lifecycle', () => {
  it('keeps canonical state until confirmation and never replays a dismissed review', () => {
    useHomeStore.setState({ ...property(), access: FULL_SCENE_ACCESS });
    useHomeStore.getState().toggleDevice('utility-battery');
    const prompt = getEnergyReviewPrompt()!;
    expect(prompt).not.toBeNull(); expect(useHomeStore.getState().deviceStates['utility-battery'].on).toBe(true);
    cancelEnergyReviewPrompt(); confirmEnergyReviewPrompt(prompt);
    expect(useHomeStore.getState().deviceStates['utility-battery'].on).toBe(true);
    useHomeStore.getState().toggleDevice('utility-battery');
    confirmEnergyReviewPrompt(getEnergyReviewPrompt()!);
    expect(useHomeStore.getState().deviceStates['utility-battery'].on).toBe(false);
  });

  it('requires fresh review when new loads increase the impact and denies revoked grants', () => {
    useHomeStore.setState({ ...property(), access: FULL_SCENE_ACCESS });
    useHomeStore.getState().toggleDevice('utility-battery');
    const first = getEnergyReviewPrompt()!;
    useHomeStore.getState().toggleDevice('utility-water-heater');
    confirmEnergyReviewPrompt(first);
    if (!getEnergyReviewPrompt()) useHomeStore.getState().toggleDevice('utility-battery');
    const second = getEnergyReviewPrompt()!;
    expect(second).not.toBeNull();
    expect(second).not.toBe(first); expect(useHomeStore.getState().deviceStates['utility-battery'].on).toBe(true);
    useHomeStore.setState({ access: { ...FULL_SCENE_ACCESS, controllableDeviceIds: [] } });
    confirmEnergyReviewPrompt(second);
    expect(useHomeStore.getState().deviceStates['utility-battery'].on).toBe(true);
  });

  it('bounds expiry, supersedes old confirmations and invokes confirm once', () => {
    vi.useFakeTimers();
    const before = property(); const after = structuredClone(before); after.deviceStates['utility-battery'].on = false;
    const impact = assessEnergySupplyImpact(before, after)!; const confirm = vi.fn(); const cancel = vi.fn();
    requestEnergyReviewPrompt(impact, { isCurrent: () => true, confirm, cancel });
    const first = getEnergyReviewPrompt()!;
    vi.advanceTimersByTime(90_001); confirmEnergyReviewPrompt(first);
    expect(confirm).not.toHaveBeenCalled(); expect(cancel).toHaveBeenCalledTimes(1);
    requestEnergyReviewPrompt(impact, { isCurrent: () => true, confirm, cancel });
    const second = getEnergyReviewPrompt()!;
    confirmEnergyReviewPrompt(second); confirmEnergyReviewPrompt(second);
    expect(confirm).toHaveBeenCalledTimes(1);
  });
});
