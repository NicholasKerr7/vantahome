import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Notifications from 'expo-notifications';
import { applyGateCommand, advanceGateSafety, GATE_DEVICE_ID } from '../../../packages/home-scene/src/gateSafetySimulation';
import { mergeSimulationChanges } from '../../../packages/home-scene/src/simulationBridgeProtocol';
import type { DeviceState } from '../../../packages/home-scene/src/simulationTypes';
import { homeEditorScope } from '../../features/home-shell/homeEditorScope';
import { deviceRoutineOptions, deviceRoutinePreset } from '../../features/routines/deviceRoutinePresets';
import { virtualSceneHome } from '../../features/scenes/sceneTestFixtures';
import { modelSimulationScope } from '../../features/three-d-home/modelSceneAccess';
import { SimulationPersistence } from '../../features/three-d-home/simulationPersistence';
import { persistRoutineChange } from '../../store/routinePersistence';
import { hydrateHomeAccount, useHomeStore } from '../../store/useHomeStore';
import { deviceClient } from '../deviceClient';
import { startFlowRuntime } from '../flowRuntime';

jest.mock('../deviceClient', () => ({ deviceClient: { sendCommand: jest.fn() } }));
jest.mock('expo-crypto', () => {
  let id = 0;
  return { randomUUID: () => `gate-notice-${++id}` };
});
jest.mock('expo-notifications', () => ({
  setNotificationHandler: jest.fn(),
  getPermissionsAsync: jest.fn(async () => ({ status: 'granted' })),
  scheduleNotificationAsync: jest.fn(async () => 'local'),
}));

const platform = jest.mocked(Notifications);
const handler = platform.setNotificationHandler.mock.calls[0][0];
let stop: (() => void) | undefined;

/** Deliver the queued request to the real foreground privacy handler without contacting the OS. */
async function present(index: number) {
  const { content } = platform.scheduleNotificationAsync.mock.calls[index][0];
  const event = { request: { content } } as Parameters<NonNullable<typeof handler>['handleNotification']>[0];
  return handler?.handleNotification(event);
}

/** Save both offered gate alerts through the signed-in editor's persistence path. */
async function setup() {
  await hydrateHomeAccount('scene-owner');
  const home = virtualSceneHome();
  await useHomeStore.setState(home);
  const device = home.devices.find((candidate) => candidate.modelDeviceId === GATE_DEVICE_ID)!;
  const storage = { getItem: async () => null, setItem: jest.fn(async () => undefined) };
  const persistence = new SimulationPersistence(storage);
  const scope = modelSimulationScope(home, false);
  stop = startFlowRuntime({ simulationPersistence: persistence, getTimeZone: () => 'UTC' });
  const before = await persistence.load(scope);
  expect(deviceRoutineOptions(device)).toEqual(['active', 'inactive']);
  for (const preset of deviceRoutineOptions(device)) {
    await persistRoutineChange({ type: 'create', draft: deviceRoutinePreset(device, preset) }, homeEditorScope(home));
  }
  expect(persistence.getSnapshot(scope)).toEqual(before);
  expect(storage.setItem).not.toHaveBeenCalled();
  expect(platform.scheduleNotificationAsync).not.toHaveBeenCalled();

  /** Only the test driver moves the gate. A notification must leave the accepted position intact. */
  async function changeGate(move: (current: DeviceState) => DeviceState) {
    const snapshot = await persistence.load(scope);
    const next = mergeSimulationChanges(snapshot, { deviceStates: {
      [GATE_DEVICE_ID]: move(snapshot.deviceStates[GATE_DEVICE_ID]),
    } });
    persistence.save(scope, next);
    await jest.advanceTimersByTimeAsync(1);
    expect(persistence.getSnapshot(scope)).toEqual(next);
    return next.deviceStates[GATE_DEVICE_ID];
  }
  return changeGate;
}

beforeEach(async () => {
  await AsyncStorage.clear();
  jest.useFakeTimers();
  jest.clearAllMocks();
});

afterEach(async () => {
  stop?.();
  stop = undefined;
  await hydrateHomeAccount(null);
  jest.useRealTimers();
  expect(deviceClient.sendCommand).not.toHaveBeenCalled();
});

it('reports the signed-in gate opening and completed close once each, ignoring repeated and intermediate positions', async () => {
  const changeGate = await setup();
  await changeGate((gate) => applyGateCommand(gate, 'open'));
  await changeGate((gate) => applyGateCommand(gate, 'open'));
  await changeGate((gate) => applyGateCommand(gate, 'close'));
  expect((await changeGate((gate) => advanceGateSafety(gate, 2))).level).toBe(50);
  expect(platform.scheduleNotificationAsync).toHaveBeenCalledTimes(1);
  expect(await present(0)).toMatchObject({ shouldShowBanner: true, shouldPlaySound: true });
  expect((await changeGate((gate) => advanceGateSafety(gate, 2))).level).toBe(0);
  await changeGate((gate) => advanceGateSafety(gate, 1));
  expect(platform.scheduleNotificationAsync.mock.calls.map(([request]) => request.content.body)).toEqual([
    'Entry gate is open.', 'Entry gate is closed.',
  ]);
  expect(await present(1)).toMatchObject({ shouldShowBanner: true, shouldPlaySound: true });
});

it.each(['mute', 'revoke gate access'])('suppresses queued and future gate notifications after %s', async (reason) => {
  const changeGate = await setup();
  await changeGate((gate) => applyGateCommand(gate, 'open'));
  expect(platform.scheduleNotificationAsync).toHaveBeenCalledTimes(1);
  const { preferences, household } = useHomeStore.getState();
  if (reason === 'mute') {
    await useHomeStore.setState({ preferences: { ...preferences, notifications: false } });
  } else {
    await useHomeStore.setState({ household: household.map((member) => ({ ...member, role: 'Member' as const })) });
  }
  expect(await present(0)).toMatchObject({ shouldShowBanner: false, shouldPlaySound: false, shouldShowList: false });
  await changeGate((gate) => applyGateCommand(gate, 'close'));
  await changeGate((gate) => advanceGateSafety(gate, 4));
  expect(platform.scheduleNotificationAsync).toHaveBeenCalledTimes(1);
});
