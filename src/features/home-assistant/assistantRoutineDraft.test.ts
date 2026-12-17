import { randomUUID } from 'expo-crypto';
import { createDefaultSimulationSnapshot } from '../../../packages/home-scene/src/simulationBridgeProtocol';
import type { ConciergeResponse, ConciergeRoutine } from '../../../shared/home-concierge/contract';
import { useHomeStore, type HomeState } from '../../store/useHomeStore';
import type { RoutineDraft } from '../../store/routineModel';
import { virtualSceneHome } from '../scenes/sceneTestFixtures';
import { resolveModelSceneAccess } from '../three-d-home/modelSceneAccess';
import type { ControlSnapshot } from '../three-d-home/simulationControlClient';
import { buildAssistantContext } from './assistantContext';
import {
  assistantRoutineDraft, clearAssistantRoutine, consumeAssistantRoutine, stageAssistantRoutine,
} from './assistantRoutineDraft';

jest.mock('expo-crypto', () => ({ randomUUID: jest.fn() }));

const initial = useHomeStore.getState();
const lamp = 'registry-device:living-light';
const now = Date.now();

/** Keep the registry power value distinct from the hydrated simulation, as it is on device. */
function reading(home: HomeState): ControlSnapshot {
  const state = createDefaultSimulationSnapshot();
  state.deviceStates['living-light'] = { on: true, level: 55 };
  return { ready: true, status: 'saved', state, access: resolveModelSceneAccess(home) };
}

/** Build a Sunday and Saturday schedule using registry IDs only. */
function answer(patch: Partial<ConciergeRoutine> = {}): ConciergeResponse {
  const routine = {
    name: 'Weekend reading', explanation: 'For the living room.', hour: 19, minute: 5, days: [0, 6],
    actions: [{ deviceId: lamp, values: { isOn: true, brightness: 22 } }], ...patch,
  };
  return { title: 'A quieter weekend', answer: 'Review these settings.', scene: null, routine,
    deviceIds: routine.actions.map(({ deviceId }) => deviceId) };
}

const draft: RoutineDraft = {
  name: 'Weekend reading', enabled: false, triggers: [{ type: 'time', hour: 19, minute: 5 }],
  conditions: [{ type: 'day', days: ['Sun', 'Sat'] }],
  actions: [{ type: 'set-brightness', deviceId: lamp, brightness: 22 }],
};

beforeEach(() => {
  jest.useFakeTimers({ now });
  let sequence = 0;
  jest.mocked(randomUUID).mockReset().mockImplementation(() => `00000000-0000-4000-8000-${String(++sequence).padStart(12, '0')}`);
  useHomeStore.setState(virtualSceneHome());
});
afterEach(() => {
  clearAssistantRoutine();
  useHomeStore.setState(initial, true);
  jest.useRealTimers();
});

it('maps the requested days, local time and exact targets to a paused routine without writing anything', () => {
  const home = useHomeStore.getState();
  const snapshot = reading(home);
  const context = buildAssistantContext(home, snapshot, now);
  expect(assistantRoutineDraft(answer(), context, home, snapshot)).toEqual(draft);
  const fan = context.devices.find(device => device.kind === 'fan')!.id;
  const daily = answer({ hour: 0, minute: 0, days: [0, 1, 2, 3, 4, 5, 6],
    actions: [{ deviceId: fan, values: { isOn: false } }, { deviceId: lamp, values: { brightness: 0 } }] });
  expect(assistantRoutineDraft(daily, context, home, snapshot)).toEqual({
    name: 'Weekend reading', enabled: false, triggers: [{ type: 'time', hour: 0, minute: 0 }], conditions: [],
    actions: [{ type: 'toggle', deviceId: fan, on: false }, { type: 'set-brightness', deviceId: lamp, brightness: 0 }],
  });
  expect(useHomeStore.getState()).toBe(home);
  expect(snapshot.state.deviceStates['living-light']).toEqual({ on: true, level: 55 });
});

it('rejects stale settings, expiry, unsupported values, room escapes and missing simulation grants', () => {
  const home = useHomeStore.getState();
  const snapshot = reading(home);
  const context = buildAssistantContext(home, snapshot, now, { roomId: 'registry-room:living' });
  const draftFor = (response: ConciergeResponse) => assistantRoutineDraft(response, context, home, snapshot);
  expect(draftFor(answer())).toEqual(draft);
  expect(draftFor(answer({ actions: [{ deviceId: lamp, values: { colorTempK: 2800 } }] }))).toBeNull();
  expect(draftFor(answer({ actions: [{ deviceId: 'registry-device:master-light', values: { isOn: true } }] }))).toBeNull();
  expect(draftFor(answer({ days: [] }))).toBeNull();
  expect(assistantRoutineDraft(answer(), context, home, snapshot, now + 60001)).toBeNull();
  snapshot.state.deviceStates['living-light'] = { on: true, level: 52 };
  expect(draftFor(answer())).toBeNull();
  snapshot.state.deviceStates['living-light'] = { on: true, level: 55 };
  snapshot.access = { ...snapshot.access!, controllableDeviceIds: [] };
  expect(draftFor(answer())).toBeNull();
});

it('rejects unauthorized, physical, enabled or non-comfort drafts at handoff', () => {
  const home = useHomeStore.getState();
  const deadline = now + 5000;
  expect(() => stageAssistantRoutine({ ...draft, enabled: true }, deadline)).toThrow();
  expect(() => stageAssistantRoutine({ ...draft, actions: [{ type: 'notify', message: 'Other' }] }, deadline)).toThrow();
  expect(() => stageAssistantRoutine(draft, NaN)).toThrow();
  useHomeStore.setState({ realtime: { enabled: true, wsUrl: 'wss://hub.invalid', useMqtt: false } });
  expect(() => stageAssistantRoutine(draft, deadline)).toThrow();
  useHomeStore.setState({ realtime: home.realtime, household: [{ ...home.household[0], role: 'Member' }], memberPermissionOverrides: [
    { memberId: home.activeMemberId, permission: 'automation.manage', allowed: false },
  ] });
  expect(() => stageAssistantRoutine(draft, deadline)).toThrow();
});

it('isolates immutable single-use handoffs across replacement, expiration and away-and-back changes', () => {
  const home = useHomeStore.getState();
  const stale = stageAssistantRoutine(draft, now + 5000);
  const mutable = { ...draft, actions: draft.actions.map(action => ({ ...action })) };
  const current = stageAssistantRoutine(mutable, now + 5000);
  mutable.actions.splice(0);
  expect(consumeAssistantRoutine(stale)).toBeNull();
  expect(consumeAssistantRoutine(current)).toEqual(draft);
  expect(consumeAssistantRoutine(current)).toBeNull();
  const moved = stageAssistantRoutine(draft, now + 5000);
  useHomeStore.setState({ activeHomeId: 'another' });
  useHomeStore.setState({ activeHomeId: home.activeHomeId });
  expect(consumeAssistantRoutine(moved)).toBeNull();
  const expired = stageAssistantRoutine(draft, now + 5000);
  jest.advanceTimersByTime(5000);
  expect(consumeAssistantRoutine(expired)).toBeNull();
  expect(useHomeStore.getState().flows).toEqual([]);
});
