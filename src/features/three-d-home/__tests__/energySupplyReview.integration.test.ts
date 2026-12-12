import { createStore } from 'zustand/vanilla';
import { DEVICES } from '../../../../packages/home-scene/src/data';
import { createDefaultSimulationSnapshot, diffSimulationSnapshots, simulationChangeBaseline } from '../../../../packages/home-scene/src/simulationBridgeProtocol';
import { createEnergyRuntime } from '../../../../packages/home-scene/src/energySimulation';
import { assessEnergySupplyImpact } from '../../../../packages/home-scene/src/energySupplyReview';
import { cancelEnergyReviewPrompt, confirmEnergyReviewPrompt, getEnergyReviewPrompt } from '../../../../packages/home-scene/src/energyReviewPrompt';
import { useHomeStore, type HomeState, type Scene } from '../../../store/useHomeStore';
import { SimulationControlClient } from '../simulationControlClient';
import { SimulationSession } from '../simulationSession';
import { SimulationPersistence } from '../simulationPersistence';
import { executeVoiceCommand } from '../../home-voice/executeVoiceCommand';
import { voiceCommandFeedback } from '../../home-voice/voiceCommandFeedback';
import { virtualSceneHome } from '../../scenes/sceneTestFixtures';
import { runSimulationScene } from '../../scenes/simulationSceneExecution';
import { modelSimulationScope } from '../modelSceneAccess';

/** Drain ordered hydration and transport work without advancing foreground simulation time. */
async function settle() { for (let i = 0; i < 30; i += 1) await Promise.resolve(); }

/** Produce an isolated battery-only plant with one requested load. */
function property() {
  const snapshot = createDefaultSimulationSnapshot();
  for (const device of DEVICES) snapshot.deviceStates[device.id] = { ...snapshot.deviceStates[device.id], on: false };
  snapshot.deviceStates['utility-battery'] = { on: true, level: 78, settings: { storageMode: 'self-use' } };
  snapshot.deviceStates['utility-generator'] = { on: false, level: 65, settings: { generatorMode: 'manual' } };
  snapshot.deviceStates['utility-energy'].settings = { gridAvailable: false };
  snapshot.deviceStates['kitchen-fridge'].on = true;
  snapshot.night = true; snapshot.lightingMode = 'night'; snapshot.energy = createEnergyRuntime(snapshot.deviceStates);
  return snapshot;
}

/** Connect the actual client/session/persistence chain with no account or network requests. */
async function fixture() {
  const store = createStore<HomeState>(() => ({ ...useHomeStore.getInitialState(), devices: [],
    accountUserId: null, authenticatedUserId: null, accountHomeId: null, activeHomeId: null,
    household: [{ id: 'owner', name: 'Owner', role: 'Owner', status: 'home' }], activeMemberId: 'owner' }));
  const persistence = new SimulationPersistence({ getItem: async () => null, setItem: async () => undefined });
  await persistence.load('demo'); persistence.save('demo', property());
  const client = new SimulationControlClient((deliver, status) => new SimulationSession(deliver, status, { store, persistence, mode: 'demo' }));
  client.connect(); await settle();
  return { store, persistence, client };
}

afterEach(cancelEnergyReviewPrompt);

test('review keeps both views unchanged, confirmation saves, and reopening retains the deliberate change', async () => {
  const f = await fixture();
  f.client.toggle('utility-battery');
  expect(f.client.getSnapshot().energyReviewPending).toBe(true);
  expect(f.client.getSnapshot().state.deviceStates['utility-battery'].on).toBe(true);
  expect(f.persistence.getSnapshot('demo')!.deviceStates['utility-battery'].on).toBe(true);
  confirmEnergyReviewPrompt(getEnergyReviewPrompt()!); await settle();
  expect(f.persistence.getSnapshot('demo')!.deviceStates['utility-battery'].on).toBe(false);
  f.client.dispose();
  const reopened = new SimulationControlClient((deliver, status) => new SimulationSession(deliver, status, { store: f.store, persistence: f.persistence, mode: 'demo' }));
  reopened.connect(); await settle();
  expect(reopened.getSnapshot().state.deviceStates['utility-battery'].on).toBe(false);
  reopened.dispose();
});

test.each(['cancel', 'dispose', 'account'])('%s prevents a retained source-off confirmation from running', async (reason) => {
  const f = await fixture(); f.client.toggle('utility-battery');
  const prompt = getEnergyReviewPrompt()!;
  if (reason === 'cancel') cancelEnergyReviewPrompt();
  if (reason === 'dispose') f.client.dispose();
  if (reason === 'account') f.store.setState({ accountUserId: 'different-account' });
  confirmEnergyReviewPrompt(prompt); await settle();
  expect(f.persistence.getSnapshot('demo')!.deviceStates['utility-battery'].on).toBe(true);
  f.client.dispose();
});

test('host rejects raw and stale approvals even when source control permission exists', async () => {
  const f = await fixture(); const deliver = jest.fn();
  const session = new SimulationSession(deliver, () => undefined, { store: f.store, persistence: f.persistence, mode: 'demo' });
  session.handleMessage({ channel: 'vantahome-simulation', version: 1, type: 'request' }); await settle();
  const before = f.persistence.getSnapshot('demo')!;
  const after = { ...before, deviceStates: { ...before.deviceStates, 'utility-battery': { ...before.deviceStates['utility-battery'], on: false } } };
  const changes = diffSimulationSnapshots(before, after); const base = simulationChangeBaseline(before, changes);
  const message = { channel: 'vantahome-simulation', version: 1, type: 'patch', requestId: 1, base, changes };
  session.handleMessage(message); await settle();
  expect(f.persistence.getSnapshot('demo')!.deviceStates['utility-battery'].on).toBe(true);
  const key = assessEnergySupplyImpact(before, after)!.key;
  f.persistence.save('demo', { ...before, deviceStates: { ...before.deviceStates, 'utility-water-heater': { ...before.deviceStates['utility-water-heater'], on: true } } });
  session.handleMessage({ ...message, requestId: 2, energyReviewKey: key }); await settle();
  expect(f.persistence.getSnapshot('demo')!.deviceStates['utility-battery'].on).toBe(true);
  session.dispose(); f.client.dispose();
});

test('voice announces review rather than falsely saying a generator was stopped', async () => {
  const f = await fixture(); const before = property();
  before.deviceStates['utility-battery'].on = false;
  before.deviceStates['utility-generator'].on = true;
  before.energy!.generatorPhase = 'running'; before.energy!.phaseSeconds = 40;
  f.persistence.save('demo', before); await settle();
  const outcome = executeVoiceCommand(f.client, { type: 'power', deviceIds: ['utility-generator'], on: false });
  expect(outcome.status).toBe('review-required');
  expect(voiceCommandFeedback(outcome, 'Generator off')).toContain('Nothing has changed');
  expect(f.persistence.getSnapshot('demo')!.deviceStates['utility-generator'].on).toBe(true);
  cancelEnergyReviewPrompt(); f.client.dispose();
});

test('a new voice command cancels the earlier review and reports its own result', async () => {
  const f = await fixture();
  f.client.toggle('utility-battery');
  const previousReview = getEnergyReviewPrompt()!;
  const outcome = executeVoiceCommand(f.client, { type: 'power', deviceIds: ['living-light'], on: true });
  await settle();
  expect(outcome.status).toBe('completed');
  expect(getEnergyReviewPrompt()).toBeNull();
  confirmEnergyReviewPrompt(previousReview);
  expect(f.persistence.getSnapshot('demo')!.deviceStates['living-light'].on).toBe(true);
  expect(f.persistence.getSnapshot('demo')!.deviceStates['utility-battery'].on).toBe(true);
  f.client.dispose();
});

test('voice explains that releasing manual start leaves required Auto backup running', async () => {
  const f = await fixture(); const before = property();
  before.deviceStates['utility-battery'].on = false;
  before.deviceStates['utility-generator'] = { on: true, level: 65, settings: { generatorMode: 'auto' } };
  before.energy!.generatorPhase = 'running'; before.energy!.phaseSeconds = 40;
  f.persistence.save('demo', before); await settle();
  const outcome = executeVoiceCommand(f.client, { type: 'power', deviceIds: ['utility-generator'], on: false });
  await settle();
  expect(outcome.status).toBe('auto-generator-release');
  expect(voiceCommandFeedback(outcome, 'Generator off')).toContain('Auto backup can keep it running');
  expect(getEnergyReviewPrompt()).toBeNull();
  expect(f.persistence.getSnapshot('demo')!.deviceStates['utility-generator'].on).toBe(false);
  expect(f.persistence.getSnapshot('demo')!.energy!.generatorPhase).toBe('running');
  f.client.dispose();
});

test('legacy catalog source-off is rolled back without changing saved power', async () => {
  const f = await fixture();
  const battery = { id: 'utility-battery', kind: 'battery' as const, name: 'Storage', roomId: 'utility', isOn: true };
  f.store.setState({ devices: [battery] }); await settle();
  f.store.setState({ devices: [{ ...battery, isOn: false }] }); await settle();
  expect(f.store.getState().devices[0].isOn).toBe(true);
  expect(f.client.getSnapshot().state.deviceStates['utility-battery'].on).toBe(true);
  expect(f.persistence.getSnapshot('demo')!.deviceStates['utility-battery'].on).toBe(true);
  f.client.dispose();
});

test.each(['confirm', 'cancel', 'permission'])('scene source-off %s is atomic and receipts wait for review', async (choice) => {
  const home = virtualSceneHome();
  const scene: Scene = { id: 'source-off', name: 'Source off', scope: 'home', roomId: '', actions: [
    { type: 'toggle', deviceId: 'registry-device:utility-battery', on: false },
    { type: 'patch', deviceId: 'registry-device:living-light', patch: { brightness: 23 } },
  ] };
  home.scenes = [scene];
  const persistence = new SimulationPersistence({ getItem: async () => null, setItem: async () => undefined });
  const scope = modelSimulationScope(home, false); await persistence.load(scope); persistence.save(scope, property());
  let current = home;
  const operation = runSimulationScene(home, scene, () => current, undefined, persistence).then(() => 'saved', () => 'canceled');
  await settle();
  expect(getEnergyReviewPrompt()).not.toBeNull();
  expect(persistence.getSceneReceipt(scope)).toBeNull();
  expect(persistence.getSnapshot(scope)!.deviceStates['utility-battery'].on).toBe(true);
  if (choice === 'cancel') cancelEnergyReviewPrompt();
  else {
    if (choice === 'permission') current = { ...home, membershipReady: false };
    confirmEnergyReviewPrompt(getEnergyReviewPrompt()!);
  }
  expect(await operation).toBe(choice === 'confirm' ? 'saved' : 'canceled');
  expect(persistence.getSnapshot(scope)!.deviceStates['utility-battery'].on).toBe(choice !== 'confirm');
  expect(Boolean(persistence.getSceneReceipt(scope))).toBe(choice === 'confirm');
});
