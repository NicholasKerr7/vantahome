import { createStore } from 'zustand/vanilla';
import { DEVICES, isPositionDevice } from '../../../../packages/home-scene/src/data';
import { isGasDevice } from '../../../../packages/home-scene/src/gasSimulation';
import { advanceEnergySimulation, createEnergyRuntime } from '../../../../packages/home-scene/src/energySimulation';
import { readEnergyProvenance } from '../../../../packages/home-scene/src/energyProvenance';
import { assessEnergySupplyImpact } from '../../../../packages/home-scene/src/energySupplyReview';
import { FULL_SCENE_ACCESS, EMPTY_SCENE_ACCESS } from '../../../../packages/home-scene/src/sceneAccess';
import { createDefaultSimulationSnapshot, parseSimulationSnapshotMessage } from '../../../../packages/home-scene/src/simulationBridgeProtocol';
import { useHomeStore, type HomeState } from '../../../store/useHomeStore';
import { SimulationPersistence } from '../simulationPersistence';
import { SimulationSession } from '../simulationSession';
import { scopeSimulationSnapshot } from '../modelSceneAccess';

const request = { channel: 'vantahome-simulation', version: 1, type: 'request' };

/** Drain ordered persistence/bridge work without inventing foreground elapsed time. */
async function settle(): Promise<void> { for (let i = 0; i < 30; i += 1) await Promise.resolve(); }

/** Use a valid, isolated plant whose original half-full battery has unknown provenance. */
function property() {
  const snapshot = createDefaultSimulationSnapshot();
  for (const device of DEVICES) {
    snapshot.deviceStates[device.id].on = isGasDevice(device.kind);
    if (isPositionDevice(device)) snapshot.deviceStates[device.id].level = 0;
  }
  snapshot.deviceStates['utility-solar'] = { on: true, level: 100 };
  snapshot.deviceStates['utility-battery'] = { on: true, level: 50, settings: { storageMode: 'self-use' } };
  snapshot.deviceStates['utility-energy'].settings = { gridAvailable: true };
  snapshot.deviceStates['utility-generator'].settings = { generatorMode: 'manual' };
  snapshot.deviceStates['kitchen-fridge'].on = true;
  snapshot.lightingMode = 'day';
  snapshot.energy = advanceEnergySimulation(createEnergyRuntime(snapshot.deviceStates), snapshot.deviceStates, false, 5);
  return snapshot;
}

/** An in-memory disk lets a genuinely new persistence instance read the exact stored envelope. */
function disk() {
  const saved = new Map<string, string>();
  return { saved, storage: {
    getItem: jest.fn(async (key: string) => saved.get(key) ?? null),
    setItem: jest.fn(async (key: string, value: string) => { saved.set(key, value); }),
  } };
}

/** Create an owner-only demo transport; no account, network or physical service is involved. */
async function connected() {
  const store = createStore<HomeState>(() => ({ ...useHomeStore.getInitialState(), devices: [],
    accountUserId: null, authenticatedUserId: null, accountHomeId: null, activeHomeId: null,
    realtime: { enabled: false, useMqtt: false, wsUrl: '' },
    household: [{ id: 'owner', name: 'Owner', role: 'Owner', status: 'home' }], activeMemberId: 'owner' }));
  const { storage } = disk();
  const persistence = new SimulationPersistence(storage);
  await persistence.load('demo'); persistence.save('demo', property());
  const deliver = jest.fn();
  const session = new SimulationSession(deliver, () => undefined, { store, persistence, mode: 'demo' });
  session.handleMessage(request); await settle();
  return { store, persistence, deliver, session };
}

test('source buckets and delivered totals survive an actual cold storage reopen without crossing accounts', async () => {
  const { storage } = disk();
  const first = new SimulationPersistence(storage);
  await first.load('demo'); const original = property(); first.save('demo', original);
  await first.awaitSaved('demo');
  const restarted = new SimulationPersistence(storage);
  const restored = await restarted.load('demo');
  expect(restored.energy).toEqual(original.energy);
  expect(readEnergyProvenance(restored.energy!)).toEqual(readEnergyProvenance(original.energy!));
  expect((await restarted.load('preview:another-account')).energy).toBeUndefined();
});

test('a malformed origin ledger preserves the original cache and blocks overwrite', async () => {
  const original = property();
  const serialized = JSON.stringify({ channel: 'vantahome-simulation', version: 1, type: 'snapshot',
    state: { ...original, energy: { ...original.energy, provenance: { version: 1 } } } });
  const storage = { getItem: jest.fn().mockResolvedValue(serialized), setItem: jest.fn() };
  const persistence = new SimulationPersistence(storage);
  await expect(persistence.load('demo')).rejects.toMatchObject({ reason: 'corrupt' });
  expect(() => persistence.save('demo', createDefaultSimulationSnapshot())).toThrow();
  expect(storage.setItem).not.toHaveBeenCalled();
});

test('a frame can pause but cannot replace host-owned provenance with another valid ledger', async () => {
  const f = await connected();
  const before = f.persistence.getSnapshot('demo')!;
  const forged = advanceEnergySimulation(before.energy!, before.deviceStates, false, 5);
  const forgedMessage = { ...request, type: 'snapshot', state: { ...before, energy: forged } };
  expect(parseSimulationSnapshotMessage(forgedMessage)).not.toBeNull();
  f.session.handleMessage({ ...request, type: 'patch', requestId: 1,
    base: { energy: before.energy }, changes: { energy: { ...forged, enabled: false } } });
  await settle();
  expect(f.persistence.getSnapshot('demo')!.energy).toEqual({ ...before.energy, enabled: false });
  f.session.dispose();
});

test('both controller surfaces receive one ledger and pause/resume does not reset it', async () => {
  const f = await connected();
  const secondDeliver = jest.fn();
  const second = new SimulationSession(secondDeliver, () => undefined,
    { store: f.store, persistence: f.persistence, mode: 'demo' });
  second.handleMessage(request); await settle();
  f.session.advanceEnergy(5); await settle();
  const advanced = f.persistence.getSnapshot('demo')!.energy!;
  expect(readEnergyProvenance(advanced).trackedSeconds).toBe(10);
  expect(secondDeliver.mock.lastCall![0].state.energy).toEqual(advanced);
  expect(f.deliver.mock.lastCall![0].state.energy).toEqual(advanced);
  f.session.handleMessage({ ...request, type: 'patch', requestId: 1,
    base: { energy: advanced }, changes: { energy: { ...advanced, enabled: false } } });
  await settle(); f.session.advanceEnergy(5); await settle();
  expect(f.persistence.getSnapshot('demo')!.energy).toEqual({ ...advanced, enabled: false });
  f.session.handleMessage({ ...request, type: 'patch', requestId: 2,
    base: { energy: { ...advanced, enabled: false } }, changes: { energy: { ...advanced, enabled: true } } });
  await settle(); f.session.advanceEnergy(5); await settle();
  expect(readEnergyProvenance(f.persistence.getSnapshot('demo')!.energy!).trackedSeconds).toBe(15);
  f.session.dispose(); second.dispose();
});

test('room-only and revoked access never receive property-wide origin information', () => {
  const original = property();
  expect(scopeSimulationSnapshot(original, FULL_SCENE_ACCESS).energy).toEqual(original.energy);
  expect(scopeSimulationSnapshot(original, { ...FULL_SCENE_ACCESS, fullHome: false }).energy).toBeNull();
  expect(scopeSimulationSnapshot(original, EMPTY_SCENE_ACCESS).energy).toBeNull();
});

test('shared authority freezes the local ledger without sending an energy transaction', async () => {
  const f = await connected(); const before = f.persistence.getSnapshot('demo')!.energy;
  const remote = { transact: jest.fn(), canAdvance: () => true };
  const detach = f.persistence.attachRemote('demo', remote);
  f.persistence.setRemoteStatus('demo', 'shared');
  f.session.advanceEnergy(5); await settle();
  expect(f.persistence.getSnapshot('demo')!.energy).toEqual(before);
  expect(f.deliver.mock.lastCall![0].state.energyMode).toBe('shared-paused');
  expect(remote.transact).not.toHaveBeenCalled();
  detach(); f.session.dispose();
});

test('source review forecasting cannot spend energy or credit the provenance ledger', () => {
  const original = property();
  const saved = JSON.stringify(original);
  const after = { ...original, deviceStates: { ...original.deviceStates,
    'utility-solar': { ...original.deviceStates['utility-solar'], on: false } } };
  assessEnergySupplyImpact(original, after);
  expect(JSON.stringify(original)).toBe(saved);
});
