import AsyncStorage from '@react-native-async-storage/async-storage';
import { selectReviewableRoutines, selectReviewableScenes } from '../features/devices/definitionReviewAccess';
import { homeEditorScope } from '../features/home-shell/homeEditorScope';
import { applyMembershipSnapshot, type MembershipSyncResult } from '../services/membership';
import { persistRoutineChange } from './routinePersistence';
import { selectRoutines, selectVisibleRoutines } from './routines';
import { hydrateHomeAccount, invalidateHomeMembership, useHomeStore, type HomeState } from './useHomeStore';

/** Deliberately reuse registry IDs so a wrong-home definition would still have a valid target. */
function snapshot(homeId: string, user = 'alice'): MembershipSyncResult {
  return {
    homeId, activeMemberId: user,
    household: [{ id: user, userId: user, name: user, role: 'Owner', status: 'home' }],
    permissionOverrides: [], roomMembers: [],
    rooms: [{ id: 'room', name: 'Living room', modelRoomId: 'living' }],
    devices: [{ id: 'light', modelDeviceId: 'living-light', roomId: 'room', kind: 'light',
      name: 'Pendant', simulationOnly: true, isOn: false }],
  };
}

/** A home can have both a legacy schedule and scene routines with colliding IDs elsewhere. */
function definitions(home: string): Pick<HomeState, 'scenes' | 'flows' | 'rules'> {
  return {
    scenes: [{ id: 'scene', name: `${home} evening`, roomId: 'room',
      actions: [{ type: 'toggle', deviceId: 'light', on: true }] }],
    flows: [true, false].map((enabled, index) => ({
      id: `timer-${index}`, name: `${home} timer ${index}`, enabled, simulationOnly: true,
      triggers: [{ type: 'time', hour: 18 + index, minute: 30 }], conditions: [],
      actions: [{ type: 'run-scene', sceneId: 'scene' }],
    })),
    rules: [{ id: 'lights-out', name: `${home} lights out`, enabled: true,
      trigger: { type: 'time', hour: 22, minute: 0 }, action: { type: 'toggle', deviceId: 'light', on: false } }],
  };
}

/** Only a fresh membership result can admit the requested home. */
function enter(result: MembershipSyncResult): HomeState {
  expect(applyMembershipSnapshot(result)).toBe(true);
  const state = useHomeStore.getState();
  expect(state.activeHomeId).toBe(result.homeId);
  return state;
}

const empty = { scenes: [], rules: [], flows: [] };

beforeEach(async () => {
  await AsyncStorage.clear();
  await hydrateHomeAccount('alice');
  enter(snapshot('A'));
  await useHomeStore.setState(definitions('A'));
});

afterEach(async () => { await hydrateHomeAccount(null); });

it('restores each home after restarting in B without carrying over scene playback or reverting personal settings', async () => {
  await useHomeStore.setState({ activeSceneId: 'scene', lastSceneRun: { sceneId: 'scene', ts: 123 } });
  const second = enter(snapshot('B'));
  expect(second).toMatchObject({ ...empty, activeSceneId: null, lastSceneRun: null });
  await useHomeStore.setState(definitions('B'));
  await second.setProfile({ name: 'Alice' });
  await second.setPreferences({ haptics: false });

  await hydrateHomeAccount('alice');
  expect(selectVisibleRoutines(useHomeStore.getState())).toEqual([]);
  expect(enter(snapshot('B'))).toMatchObject(definitions('B'));
  const first = enter(snapshot('A'));
  expect(first).toMatchObject({
    ...definitions('A'), activeSceneId: null, lastSceneRun: null, profile: { name: 'Alice' },
    userName: 'Alice', preferences: { haptics: false },
  });
  expect(selectVisibleRoutines(first)).toEqual(selectRoutines(definitions('A')));
  expect(enter(snapshot('B'))).toMatchObject(definitions('B'));
});

it('does not resurrect the last deleted definitions on another round trip', async () => {
  enter(snapshot('B'));
  const restored = enter(snapshot('A'));
  expect(restored).toMatchObject(definitions('A'));
  for (const { id } of selectRoutines(restored)) {
    await persistRoutineChange({ type: 'remove', id }, homeEditorScope(restored));
  }
  await restored.removeScene('scene');
  expect(useHomeStore.getState()).toMatchObject(empty);
  enter(snapshot('B'));
  await hydrateHomeAccount('alice');
  expect(enter(snapshot('A'))).toMatchObject(empty);
});

it('keeps the same home private across accounts, even when returning directly to an inactive home', async () => {
  enter(snapshot('B'));
  await hydrateHomeAccount('bob');
  expect(enter(snapshot('A', 'bob'))).toMatchObject(empty);
  await useHomeStore.setState(definitions('Bob'));
  await hydrateHomeAccount('alice');
  expect(enter(snapshot('A'))).toMatchObject(definitions('A'));
});

it('pauses direct and nested routines on return when the verified registry lost their light', async () => {
  enter(snapshot('B'));
  const restored = enter({ ...snapshot('A'), devices: [] });
  const paused = selectRoutines(definitions('A')).map((routine) => ({ ...routine, enabled: false }));
  expect(selectRoutines(restored)).toEqual(paused);
  await hydrateHomeAccount('alice');
  expect(selectRoutines(enter(snapshot('A')))).toEqual(paused);
});

it('blocks Guest access without mistaking a restricted directory for a deletion', async () => {
  enter(snapshot('B'));
  const restricted = snapshot('A');
  restricted.household[0].role = 'Guest';
  const guest = enter({ ...restricted, devices: [], rooms: [] });
  expect(selectReviewableScenes(guest)).toEqual([]);
  expect(selectReviewableRoutines(guest)).toEqual([]);
  await expect(persistRoutineChange({ type: 'toggle', id: 'flow:timer-1' }, homeEditorScope(guest))).rejects.toThrow('access');
  expect(() => guest.addScene(definitions('A').scenes[0])).toThrow('access');
  expect(enter(snapshot('A'))).toMatchObject(definitions('A'));
});

it('never archives an unconfirmed resume when its write fails after a home switch', async () => {
  let fail!: () => void;
  jest.mocked(AsyncStorage.setItem).mockImplementationOnce(() => new Promise((_, reject) => {
    fail = () => reject(new Error('Storage unavailable'));
  }));
  const saving = persistRoutineChange({ type: 'toggle', id: 'flow:timer-1' }, homeEditorScope(useHomeStore.getState()));
  expect(useHomeStore.getState().flows[1].enabled).toBe(true);
  enter(snapshot('B'));
  await useHomeStore.setState(definitions('B'));
  fail();
  await expect(saving).rejects.toThrow();
  expect(useHomeStore.getState()).toMatchObject(definitions('B'));
  await hydrateHomeAccount('alice');
  expect(enter(snapshot('A'))).toMatchObject(definitions('A'));
});

it('rejects a stale editor after a round trip and publishes no intermediate blank home', async () => {
  const scope = homeEditorScope(useHomeStore.getState());
  const seen: Array<string | null> = [];
  const unsubscribe = useHomeStore.subscribe((state) => seen.push(state.activeHomeId));
  try {
    enter(snapshot('B'));
    enter(snapshot('A'));
    expect(seen).toEqual(['B', 'A']);
    await expect(persistRoutineChange({ type: 'toggle', id: 'flow:timer-1' }, scope)).rejects.toThrow('Home access changed');
    expect(useHomeStore.getState().flows[1].enabled).toBe(false);
  } finally { unsubscribe(); }
});

it('keeps private device links, role data and scene playback out of the archived home', async () => {
  await useHomeStore.setState({
    scenes: [{ id: 'camera', name: 'Door view', roomId: 'room', actions: [
      { type: 'patch', deviceId: 'light', patch: { streamUrl: 'private-stream', thumbnailUrl: 'private-image',
        lastThumbnailUrl: 'private-previous', isOn: true } },
    ] }],
    activeSceneId: 'camera', lastSceneRun: { sceneId: 'camera', ts: 1 },
  });
  enter(snapshot('B'));
  const cached = JSON.parse((await AsyncStorage.getItem('vantahome-store:user:alice'))!);
  const [saved] = cached.state.inactiveHomeDefinitions;
  expect(Object.keys(saved).sort()).toEqual(['flows', 'homeId', 'rules', 'scenes']);
  expect(saved.scenes[0].actions[0].patch).toEqual({ isOn: true });
  await hydrateHomeAccount(null);
  expect(useHomeStore.getState().inactiveHomeDefinitions).toBeUndefined();
});

const entry = { homeId: 'A', ...definitions('A') };

it.each([
  null, [null], [entry, entry], [{ ...entry, homeId: 'B' }], [{ ...entry, homeId: '\ud800' }],
  [{ ...entry, scenes: null }], [{ ...entry, flows: undefined }], [{ ...entry, rules: [{ id: 'broken' }] }],
].map((saved) => ({ saved })))('keeps unread bytes intact for invalid home archive %#', async ({ saved }) => {
  const key = 'vantahome-store:user:alice';
  const raw = JSON.stringify({ version: 6, state: { accountUserId: 'alice', accountHomeId: 'B', inactiveHomeDefinitions: saved } });
  await AsyncStorage.setItem(key, raw);
  await expect(hydrateHomeAccount('alice')).rejects.toMatchObject({ reason: 'corrupt' });
  await useHomeStore.setState({ userName: 'Edited' });
  expect(await AsyncStorage.getItem(key)).toBe(raw);
});

it('keeps schedules through a failed connection but requires a resume after losing the last membership', async () => {
  invalidateHomeMembership('checking');
  invalidateHomeMembership('failed');
  expect(enter(snapshot('A'))).toMatchObject(definitions('A'));
  invalidateHomeMembership('missing');
  await hydrateHomeAccount('alice');
  const restored = enter(snapshot('A'));
  expect(restored.scenes).toEqual(definitions('A').scenes);
  expect(selectVisibleRoutines(restored).map((routine) => routine.enabled)).toEqual([false, false, false]);
});
