import AsyncStorage from '@react-native-async-storage/async-storage';
import { createDefaultDevicePlacement, replaceRuntimeDevices } from '../../../packages/home-scene/src/devicePlacement';
import { createDefaultSimulationSnapshot, mergeSimulationChanges, type SimulationSnapshot } from '../../../packages/home-scene/src/simulationBridgeProtocol';
import { homeEditorScope } from '../../features/home-shell/homeEditorScope';
import { virtualSceneHome } from '../../features/scenes/sceneTestFixtures';
import { projectModelSnapshot, upgradeModelHomeCatalog } from '../../features/three-d-home/modelHomeCatalog';
import { modelSimulationScope } from '../../features/three-d-home/modelSceneAccess';
import { SimulationPersistence } from '../../features/three-d-home/simulationPersistence';
import { persistRoutineChange } from '../../store/routinePersistence';
import { selectVisibleRoutines } from '../../store/routines';
import { hydrateHomeAccount, useHomeStore, type AutomationFlow, type HomeState } from '../../store/useHomeStore';
import { AppFeedback } from '../appFeedback';
import { deviceClient } from '../deviceClient';
import { startFlowRuntime } from '../flowRuntime';
import { applyMembershipSnapshot } from '../membership';
import { sendLocalNotification } from '../notifications';

jest.mock('../deviceClient', () => ({ deviceClient: { sendCommand: jest.fn() } }));
jest.mock('../notifications', () => ({ sendLocalNotification: jest.fn(async () => undefined) }));

const lightId = 'registry-device:living-light';
const speakerId = 'registry-device:living-speaker';
const due: AutomationFlow = {
  id: 'due', name: 'Living room', enabled: true, simulationOnly: true,
  triggers: [{ type: 'time', hour: 6, minute: 30 }], conditions: [],
  actions: [{ type: 'toggle', deviceId: lightId, on: false }],
};

let epoch = 500;
let stop: (() => void) | undefined;

/** Give each test its own signed-in simulation, durable storage and foreground clock. */
function start(flows: AutomationFlow[], overrides: Partial<HomeState> = {}) {
  const home = virtualSceneHome({ sessionEpoch: ++epoch, flows, ...overrides });
  useHomeStore.setState(home);
  let saved: string | null = null;
  const storage = {
    getItem: jest.fn(async () => saved),
    setItem: jest.fn(async (_key: string, value: string) => { saved = value; }),
  };
  const persistence = new SimulationPersistence(storage);
  const scope = modelSimulationScope(home, false);
  stop = startFlowRuntime({ simulationPersistence: persistence, getTimeZone: () => 'UTC' });
  return { home, scope, persistence, storage };
}

beforeEach(async () => {
  await AsyncStorage.clear();
  jest.useFakeTimers();
  jest.setSystemTime(new Date('2025-01-01T06:30:00Z'));
  jest.clearAllMocks();
  jest.spyOn(AppFeedback, 'alert').mockImplementation(() => undefined);
});

afterEach(async () => {
  stop?.();
  stop = undefined;
  replaceRuntimeDevices([]);
  // Detach the account cache before resetting the store to the signed-out fixture.
  await hydrateHomeAccount(null);
  useHomeStore.setState(useHomeStore.getInitialState());
  jest.restoreAllMocks();
  jest.useRealTimers();
  expect(deviceClient.sendCommand).not.toHaveBeenCalled();
});

it('waits for hydration, uses 3D conditions and persists exact targets without replaying the minute', async () => {
  const { scope, persistence, storage } = start([{ ...due,
    conditions: [{ type: 'device', deviceId: lightId, state: 'on' }],
    actions: [
      { type: 'set-brightness', deviceId: lightId, brightness: 23 },
      { type: 'set-ac', deviceId: 'registry-device:master-ac', tempC: 21, mode: 'dry' },
      { type: 'toggle', deviceId: 'registry-device:master-window', on: true },
      { type: 'toggle', deviceId: 'registry-device:master-curtains', on: false },
      { type: 'notify', message: 'Done' },
    ],
  }]);
  expect(storage.setItem).not.toHaveBeenCalled();
  await jest.advanceTimersByTimeAsync(30_000);
  const snapshot = await persistence.load(scope);
  expect(snapshot.deviceStates['living-light']).toMatchObject({ on: true, level: 23 });
  expect(snapshot.deviceStates['master-ac']).toMatchObject({ on: true, settings: { tempC: 21, mode: 'dry' } });
  expect(snapshot.deviceStates['master-window']).toMatchObject({ on: true, level: 100 });
  expect(snapshot.deviceStates['master-curtains']).toMatchObject({ on: false, level: 0 });
  expect(snapshot.deviceStates['master-blinds'].on).toBe(true);
  expect(sendLocalNotification).toHaveBeenCalledTimes(1);
  expect((await new SimulationPersistence(storage).load(scope)).deviceStates).toEqual(snapshot.deviceStates);
});

it('reacts to real changes in the scoped simulation, ignoring hydration and registry power placeholders', async () => {
  const { home, scope, persistence, storage } = start([{ ...due,
    triggers: [{ type: 'device', deviceId: speakerId, state: 'on' }],
  }]);
  const before = await persistence.load(scope);
  useHomeStore.setState({ devices: home.devices.map((device) => device.id === speakerId ? { ...device, isOn: true } : device) });
  await jest.advanceTimersByTimeAsync(1);
  expect(storage.setItem).not.toHaveBeenCalled();
  persistence.save(scope, mergeSimulationChanges(before, { deviceStates: {
    'living-speaker': { ...before.deviceStates['living-speaker'], on: true },
  } }));
  await jest.advanceTimersByTimeAsync(1);
  expect((await persistence.load(scope)).deviceStates['living-light'].on).toBe(false);
});

it('operates on a placed light by its authenticated binding without changing the template', async () => {
  const id = 'aaaaaaaa-bbbb-cccc-dddd-eeeeeeeeeeee';
  const modelDeviceId = `placed-${id}`;
  const placement = createDefaultDevicePlacement('master-light', 'living');
  if (!placement) throw new Error('Missing test placement');
  expect(replaceRuntimeDevices([{ id: modelDeviceId, name: 'Reading lamp', placement }])).toBe(true);
  const devices = virtualSceneHome().devices.map((device) => device.modelDeviceId === modelDeviceId
    ? { ...device, id, modelPlacement: placement, modelRevision: 1 } : device);
  const { scope, persistence } = start([{ ...due, actions: [{ type: 'set-brightness', deviceId: id, brightness: 34 }] }], { devices });
  await jest.advanceTimersByTimeAsync(1);
  const snapshot = await persistence.load(scope);
  expect(snapshot.deviceStates[modelDeviceId]).toMatchObject({ on: true, level: 34 });
  expect(snapshot.deviceStates['master-light'].level).not.toBe(34);
});

it.each(['automation.manage', 'light.control'] as const)('aborts permanently when %s is revoked during a delay', async (permission) => {
  const household = virtualSceneHome().household.map((member) => ({ ...member, role: 'Member' as const }));
  const { home, storage } = start([{ ...due, actions: [{ type: 'delay', seconds: 2 }, ...due.actions] }], { household });
  await jest.advanceTimersByTimeAsync(1);
  useHomeStore.setState({ memberPermissionOverrides: [{ memberId: home.activeMemberId, permission, allowed: false }] });
  useHomeStore.setState({ memberPermissionOverrides: [] });
  await jest.advanceTimersByTimeAsync(3_000);
  expect(storage.setItem).not.toHaveBeenCalled();
});

it('keeps a delayed simulation from falling through to hardware after a registry refresh', async () => {
  const { home, storage } = start([{ ...due, actions: [{ type: 'delay', seconds: 2 }, ...due.actions] }]);
  await jest.advanceTimersByTimeAsync(1);
  useHomeStore.setState({ devices: home.devices.map((device) => device.id === lightId
    ? { ...device, simulationOnly: false, modelDeviceId: undefined } : device) });
  await jest.advanceTimersByTimeAsync(20_000);
  expect(storage.setItem).not.toHaveBeenCalled();
});

it.each(['entry-gate', 'entry-door', 'utility-generator', 'utility-battery', 'utility-shutter', 'living-air', 'kitchen-stove'])(
  'blocks the entire sequence when a saved target needs direct review (%s)', async (id) => {
    const { storage } = start([{ ...due, actions: [...due.actions, { type: 'toggle', deviceId: `registry-device:${id}`, on: true }] }]);
    await jest.advanceTimersByTimeAsync(1);
    expect(storage.setItem).not.toHaveBeenCalled();
  },
);

it.each(['Guest', 'Tenant'] as const)('does not read the simulation or run saved work after a change to %s', async (role) => {
  const household = virtualSceneHome().household.map((member) => ({ ...member, role }));
  const { storage } = start([{ ...due, actions: [{ type: 'notify', message: 'Private' }, ...due.actions] }], { household });
  await jest.advanceTimersByTimeAsync(20_000);
  expect(storage.getItem).not.toHaveBeenCalled();
  expect(storage.setItem).not.toHaveBeenCalled();
  expect(sendLocalNotification).not.toHaveBeenCalled();
});

it('allows a Member to receive a check-in for an authorized monitor without changing it', async () => {
  const household = virtualSceneHome().household.map((member) => ({ ...member, role: 'Member' as const }));
  const { storage } = start([{ ...due,
    conditions: [{ type: 'device', deviceId: 'registry-device:living-air', state: 'on' }],
    actions: [{ type: 'notify', message: 'Check air quality' }],
  }], { household });
  await jest.advanceTimersByTimeAsync(1);
  expect(sendLocalNotification).toHaveBeenCalledTimes(1);
  expect(storage.setItem).not.toHaveBeenCalled();
});

it('waits for shared simulation authority, then uses its confirmation instead of a local-only save', async () => {
  const { scope, persistence, storage } = start([due]);
  const transact = jest.fn(async (_previous: SimulationSnapshot, next: SimulationSnapshot) => next);
  const detach = persistence.attachRemote(scope, { canAdvance: () => false, transact });
  await jest.advanceTimersByTimeAsync(1);
  expect(transact).not.toHaveBeenCalled();
  expect(storage.setItem).not.toHaveBeenCalled();
  persistence.setRemoteStatus(scope, 'shared');
  await jest.advanceTimersByTimeAsync(20_000);
  expect(transact).toHaveBeenCalledTimes(1);
  expect(transact).toHaveBeenCalledWith(expect.anything(), expect.anything(), 'command');
  expect((await persistence.load(scope)).deviceStates['living-light'].on).toBe(false);
  detach();
});

it('stops dependent steps and reports a failed save without replaying a device change', async () => {
  const { storage } = start([{ ...due, actions: [...due.actions, { type: 'notify', message: 'Done' }] }]);
  storage.setItem.mockRejectedValueOnce(new Error('Storage unavailable'));
  await jest.advanceTimersByTimeAsync(20_000);
  expect(storage.setItem).toHaveBeenCalledTimes(1);
  expect(sendLocalNotification).not.toHaveBeenCalled();
  expect(AppFeedback.alert).toHaveBeenCalledWith('Routine interrupted', expect.stringContaining('could not be saved'));
});

it('blocks a nested scene that would cross into a physical device before any step runs', async () => {
  const home = virtualSceneHome();
  const runScene = jest.fn(async () => undefined);
  const { storage } = start([{ ...due, actions: [...due.actions, { type: 'run-scene', sceneId: 'mixed' }] }], {
    devices: [...home.devices, { id: 'hardware', name: 'Desk', roomId: 'registry-room:living', kind: 'light', isOn: false }],
    scenes: [{ id: 'mixed', name: 'Mixed', roomId: 'registry-room:living',
      actions: [{ type: 'toggle', deviceId: 'hardware', on: true }] }],
    runScene,
  });
  await jest.advanceTimersByTimeAsync(1);
  expect(runScene).not.toHaveBeenCalled();
  expect(storage.setItem).not.toHaveBeenCalled();
});

it('restores a paused pendant routine and skips the next scheduled minute until explicitly resumed', async () => {
  await hydrateHomeAccount('scene-owner');
  const { home, scope, persistence, storage } = start([]);
  const before = await persistence.load(scope);
  const editor = homeEditorScope(home);
  const id = await persistRoutineChange({ type: 'create', draft: {
    ...due, name: 'Pendant test', actions: [{ type: 'set-brightness', deviceId: lightId, brightness: 30 }],
  } }, editor);
  await persistRoutineChange({ type: 'toggle', id }, editor);
  stop?.();

  // Reopen the same account with a fresh scheduler and simulation. Only storage carries the pause.
  await hydrateHomeAccount('scene-owner');
  expect(applyMembershipSnapshot({
    homeId: 'scene-home', activeMemberId: 'scene-owner', household: home.household,
    rooms: home.rooms, devices: home.devices, roomMembers: [], permissionOverrides: [],
  })).toBe(true);
  const restored = useHomeStore.getState();
  expect(selectVisibleRoutines(restored)).toMatchObject([{ id, name: 'Pendant test', enabled: false }]);
  expect(modelSimulationScope(restored, false)).toBe(scope);

  // Start at 06:29:45 in Jamaica on a new day so deduplication cannot hide an unintended run.
  jest.setSystemTime(new Date('2025-01-02T11:29:45Z'));
  const reopened = new SimulationPersistence(storage);
  stop = startFlowRuntime({ simulationPersistence: reopened, getTimeZone: () => 'America/Jamaica' });
  await reopened.load(scope);
  await jest.advanceTimersByTimeAsync(90_000);
  expect(storage.setItem).not.toHaveBeenCalled();
  expect(reopened.getSnapshot(scope)?.deviceStates['living-light']).toEqual(before.deviceStates['living-light']);

  // A positive control proves the saved binding and scheduler still work after the restart.
  await persistRoutineChange({ type: 'toggle', id }, homeEditorScope(restored));
  jest.setSystemTime(new Date('2025-01-03T11:29:45Z'));
  await jest.advanceTimersByTimeAsync(90_000);
  expect(storage.setItem).toHaveBeenCalledTimes(1);
  expect(reopened.getSnapshot(scope)?.deviceStates['living-light']).toMatchObject({ on: true, level: 30 });
});

it('does not claim a due minute or dispatch until the local routine definition is durable', async () => {
  await hydrateHomeAccount('scene-owner');
  const { home, scope, persistence, storage } = start([]);
  await persistence.load(scope);
  let finish!: () => void;
  jest.mocked(AsyncStorage.setItem).mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }));
  const saving = persistRoutineChange({ type: 'create', draft: due }, homeEditorScope(home));
  await jest.advanceTimersByTimeAsync(16_000);
  expect(storage.setItem).not.toHaveBeenCalled();
  finish();
  await saving;
  await jest.advanceTimersByTimeAsync(16_000);
  expect(storage.setItem).toHaveBeenCalledTimes(1);
  expect((await persistence.load(scope)).deviceStates['living-light'].on).toBe(false);
});

it('keeps an incident light on and cancels the dependent success notification during a safety hold', async () => {
  const { scope, persistence } = start([{ ...due, actions: [{ type: 'delay', seconds: 2 }, ...due.actions,
    { type: 'notify', message: 'Lights off' }] }]);
  const before = await persistence.load(scope);
  persistence.save(scope, mergeSimulationChanges(before, { deviceStates: {
    'master-smoke': { ...before.deviceStates['master-smoke'], settings: { smokeDetected: true } },
  } }));
  await jest.advanceTimersByTimeAsync(3_000);
  expect((await persistence.load(scope)).deviceStates['living-light']).toMatchObject({ on: true, level: 100 });
  expect(sendLocalNotification).not.toHaveBeenCalled();
  expect(AppFeedback.alert).toHaveBeenCalledTimes(1);
});

it.each(['master-door', 'master-curtains', 'side-gate'])(
  'reads %s triggers and conditions from the projected registry in the offline demo', async (deviceId) => {
    const initial = createDefaultSimulationSnapshot();
    const catalog = upgradeModelHomeCatalog(useHomeStore.getInitialState(), initial);
    expect(catalog.devices?.find((device) => device.id === deviceId)).toMatchObject({ simulationOnly: true });
    const on = !initial.deviceStates[deviceId].on;
    const match = { type: 'device', deviceId, state: on ? 'on' : 'off' } as const;
    useHomeStore.setState({ ...catalog, rules: [], flows: [{
      id: 'demo-change', name: 'Check opening', enabled: true, triggers: [match], conditions: [match],
      actions: [{ type: 'notify', message: 'Opening changed' }],
    }] });
    stop = startFlowRuntime({ getTimeZone: () => 'UTC' });
    expect(sendLocalNotification).not.toHaveBeenCalled();
    const next = mergeSimulationChanges(initial, { deviceStates: { [deviceId]: { on, level: on ? 100 : 0 } } });
    useHomeStore.setState({ devices: projectModelSnapshot(useHomeStore.getState().devices, next) });
    await jest.advanceTimersByTimeAsync(1);
    expect(sendLocalNotification).toHaveBeenCalledTimes(1);
  },
);

it('cancels delayed actions across a quick home round trip and never replays the same minute', async () => {
  const { home, scope, persistence, storage } = start([{ ...due, actions: [
    { type: 'delay', seconds: 2 }, ...due.actions, { type: 'notify', message: 'Done' },
  ] }]);
  await persistence.load(scope);
  await jest.advanceTimersByTimeAsync(50);
  const directory = {
    activeMemberId: home.activeMemberId, household: home.household,
    rooms: home.rooms, devices: home.devices, roomMembers: [], permissionOverrides: [],
  };

  // The two homes deliberately use identical registry IDs. The old delayed action must stay cancelled.
  expect(applyMembershipSnapshot({ ...directory, homeId: 'second-home' })).toBe(true);
  stop?.();
  expect(selectVisibleRoutines(useHomeStore.getState())).toEqual([]);
  expect(applyMembershipSnapshot({ ...directory, homeId: 'scene-home' })).toBe(true);
  stop = startFlowRuntime({ simulationPersistence: persistence, getTimeZone: () => 'UTC' });
  await jest.advanceTimersByTimeAsync(30_000);
  expect(storage.setItem).not.toHaveBeenCalled();
  expect(sendLocalNotification).not.toHaveBeenCalled();

  // The next scheduled day still works after returning to the original home.
  jest.setSystemTime(new Date('2025-01-02T06:29:45Z'));
  await jest.advanceTimersByTimeAsync(45_000);
  expect(storage.setItem).toHaveBeenCalledTimes(1);
  expect(sendLocalNotification).toHaveBeenCalledTimes(1);
});
