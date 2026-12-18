import AsyncStorage from '@react-native-async-storage/async-storage';
import { DEVICES, ROOMS } from '../../packages/home-scene/src/data';
import { deviceRoutineOptions, deviceRoutinePreset } from '../features/routines/deviceRoutinePresets';
import { homeEditorScope } from '../features/home-shell/homeEditorScope';
import { applyMembershipSnapshot, type MembershipSyncResult } from '../services/membership';
import { isRoutineSavePending, persistRoutineChange, type RoutineChange } from './routinePersistence';
import { selectRoutines, selectVisibleRoutines, type RoutineDraft } from './routines';
import { routineTargetIds } from './routineSimulationScope';
import { hydrateHomeAccount, prepareRoutineChange, useHomeStore, type HouseholdMember } from './useHomeStore';

const draft: RoutineDraft = {
  name: 'Reading light', enabled: true,
  triggers: [{ type: 'time', hour: 19, minute: 15 }], conditions: [],
  actions: [{ type: 'set-brightness', deviceId: 'registry-light', brightness: 30 }],
};

/** Reuse the same household IDs across accounts, with a separate renderer identity. */
function snapshot(userId = 'alice', role: HouseholdMember['role'] = 'Member'): MembershipSyncResult {
  return {
    homeId: 'home', activeMemberId: userId,
    household: [{ id: userId, userId, name: userId, role, status: 'home' }],
    roomMembers: [{ memberId: userId, roomIds: ['registry-room'] }], permissionOverrides: [],
    rooms: [{ id: 'registry-room', name: 'Living room', modelRoomId: 'living' }],
    devices: [{ id: 'registry-light', modelDeviceId: 'living-light', name: 'Pendant', kind: 'light',
      roomId: 'registry-room', simulationOnly: true, isOn: false }],
  };
}

/** Bootstrap the real per-account cache and install a freshly verified directory. */
async function signIn(userId = 'alice'): Promise<string> {
  await hydrateHomeAccount(userId);
  expect(applyMembershipSnapshot(snapshot(userId))).toBe(true);
  return homeEditorScope(useHomeStore.getState());
}

beforeEach(async () => {
  await AsyncStorage.clear();
  await hydrateHomeAccount(null);
});

it('persists create, edit, pause and remove for just this account across relaunches', async () => {
  const scope = await signIn();
  const id = await persistRoutineChange({ type: 'create', draft }, scope);
  await persistRoutineChange({ type: 'update', id, draft: { name: 'Reading' } }, scope);
  await persistRoutineChange({ type: 'toggle', id }, scope);
  expect(useHomeStore.getState().devices[0].isOn).toBe(false);
  await signIn('bob');
  expect(selectRoutines(useHomeStore.getState())).toEqual([]);
  await expect(persistRoutineChange({ type: 'create', draft }, scope)).rejects.toThrow('Home access changed');
  const restored = await signIn();
  expect(selectRoutines(useHomeStore.getState())).toMatchObject([
    { ...draft, id, name: 'Reading', enabled: false, simulationOnly: true },
  ]);
  await persistRoutineChange({ type: 'remove', id }, restored);
  await signIn();
  expect(selectRoutines(useHomeStore.getState())).toEqual([]);
});

it('does not transfer an open editor or local definitions to a different verified home', async () => {
  const scope = await signIn();
  const id = await persistRoutineChange({ type: 'create', draft }, scope);
  applyMembershipSnapshot({ ...snapshot(), homeId: 'other' });
  await expect(persistRoutineChange({ type: 'toggle', id }, scope)).rejects.toThrow('Home access changed');
  expect(selectRoutines(useHomeStore.getState())).toEqual([]);
});

it.each(['Guest', 'Tenant'] as const)('blocks a %s role downgrade before any mutation', async (role) => {
  const scope = await signIn();
  const id = await persistRoutineChange({ type: 'create', draft }, scope);
  applyMembershipSnapshot(snapshot('alice', role));
  expect(selectVisibleRoutines(useHomeStore.getState())).toEqual([]);
  const changes: RoutineChange[] = [
    { type: 'create', draft }, { type: 'update', id, draft: { enabled: false } },
    { type: 'toggle', id }, { type: 'remove', id },
  ];
  for (const change of changes) await expect(persistRoutineChange(change, scope)).rejects.toThrow('access');
  expect(selectRoutines(useHomeStore.getState())).toMatchObject([{ ...draft, id }]);
});

it.each(['automation.manage', 'device.view', 'light.control'] as const)('rechecks revoked %s permission on save', async (permission) => {
  const scope = await signIn();
  applyMembershipSnapshot({ ...snapshot(), permissionOverrides: [{ memberId: 'alice', permission, allowed: false }] });
  await expect(persistRoutineChange({ type: 'create', draft }, scope)).rejects.toThrow();
  expect(useHomeStore.getState().flows).toEqual([]);
});

it('validates malformed values, nested scenes and mixed hardware before writing', async () => {
  const scope = await signIn();
  const hardware = { id: 'physical', kind: 'light' as const, roomId: 'registry-room', name: 'Desk', isOn: false };
  await useHomeStore.setState({
    devices: [...useHomeStore.getState().devices, hardware],
    scenes: [{ id: 'scene', roomId: 'registry-room', name: 'Mixed', actions: [
      { type: 'toggle', deviceId: hardware.id, on: true }, { type: 'toggle', deviceId: 'registry-light', on: true },
    ] }],
  });
  const invalid: Partial<RoutineDraft>[] = [
    { triggers: [{ type: 'time', hour: 24, minute: 0 }] },
    { actions: [{ type: 'set-ac', deviceId: 'registry-light', tempC: 20, mode: 'cold' }] },
    { actions: [{ type: 'run-scene', sceneId: 'scene' }] },
    { conditions: [{ type: 'device', deviceId: hardware.id, state: 'on' }] },
    { triggers: [{ type: 'scene', sceneId: 'scene' }] },
  ];
  for (const patch of invalid) {
    await expect(persistRoutineChange({ type: 'create', draft: { ...draft, ...patch } }, scope)).rejects.toThrow();
  }
  expect(useHomeStore.getState().flows).toEqual([]);
});

it('keeps a saved simulation routine from becoming a hardware command after a registry change', async () => {
  const scope = await signIn();
  const id = await persistRoutineChange({ type: 'create', draft }, scope);
  const data = snapshot();
  data.devices[0].simulationOnly = false;
  applyMembershipSnapshot(data);
  await expect(persistRoutineChange({ type: 'toggle', id }, scope)).rejects.toThrow('linked simulation devices');
  expect(selectRoutines(useHomeStore.getState())[0]).toMatchObject({ id, ...draft, simulationOnly: true });
});

it('blocks duplicate submissions and execution until the local write succeeds', async () => {
  const scope = await signIn();
  let finish!: () => void;
  jest.mocked(AsyncStorage.setItem).mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }));
  const saving = persistRoutineChange({ type: 'create', draft }, scope);
  const id = selectRoutines(useHomeStore.getState())[0].id;
  expect(isRoutineSavePending(scope, id)).toBe(true);
  await expect(persistRoutineChange({ type: 'create', draft }, scope)).rejects.toThrow('previous routine');
  finish();
  await expect(saving).resolves.toBe(id);
  expect(isRoutineSavePending(scope, id)).toBe(false);
});

it('rolls back failed create, update, toggle and remove without losing a successful save', async () => {
  const scope = await signIn();
  jest.mocked(AsyncStorage.setItem).mockRejectedValueOnce(new Error('unavailable'));
  await expect(persistRoutineChange({ type: 'create', draft }, scope)).rejects.toThrow('Unable to save');
  expect(useHomeStore.getState().flows).toEqual([]);
  const id = await persistRoutineChange({ type: 'create', draft }, scope);
  const changes: RoutineChange[] = [
    { type: 'update', id, draft: { name: 'Unsaved' } }, { type: 'toggle', id }, { type: 'remove', id },
  ];
  for (const change of changes) {
    jest.mocked(AsyncStorage.setItem).mockRejectedValueOnce(new Error('unavailable'));
    await expect(persistRoutineChange(change, scope)).rejects.toThrow('Unable to save');
    expect(selectRoutines(useHomeStore.getState())).toMatchObject([{ ...draft, id }]);
  }
  await signIn();
  expect(selectRoutines(useHomeStore.getState())).toMatchObject([{ ...draft, id }]);
});

it('ignores a late storage failure from a previous session after signing into another account', async () => {
  const scope = await signIn();
  let fail!: () => void;
  jest.mocked(AsyncStorage.setItem).mockImplementationOnce(() => new Promise((_, reject) => {
    fail = () => reject(new Error('unavailable'));
  }));
  const saving = persistRoutineChange({ type: 'create', draft }, scope);
  const secondScope = await signIn('bob');
  const id = await persistRoutineChange({ type: 'create', draft: { ...draft, name: 'Current' } }, secondScope);
  fail();
  await expect(saving).rejects.toThrow('Unable to save');
  expect(selectRoutines(useHomeStore.getState())).toMatchObject([{ id, name: 'Current' }]);
});

it.each(['automation.manage', 'light.control'] as const)('undoes a pending save after a mid-write revocation of %s', async (permission) => {
  const scope = await signIn();
  let finish!: () => void;
  jest.mocked(AsyncStorage.setItem).mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }));
  const saving = persistRoutineChange({ type: 'create', draft }, scope);
  applyMembershipSnapshot({ ...snapshot(), permissionOverrides: [{ memberId: 'alice', permission, allowed: false }] });
  finish();
  await expect(saving).rejects.toThrow();
  expect(useHomeStore.getState().flows).toEqual([]);
  await signIn();
  expect(useHomeStore.getState().flows).toEqual([]);
});

it('never treats an expired guest override as authority to read or save a routine', async () => {
  const scope = await signIn();
  await persistRoutineChange({ type: 'create', draft }, scope);
  const guest = snapshot('alice', 'Guest');
  guest.household[0].accessExpiresAt = '2000-01-01T00:00:00Z';
  guest.permissionOverrides = [{ memberId: 'alice', permission: 'automation.manage', allowed: true }];
  applyMembershipSnapshot(guest);
  expect(selectVisibleRoutines(useHomeStore.getState())).toEqual([]);
  await expect(persistRoutineChange({ type: 'create', draft }, scope)).rejects.toThrow('access');
});

it('reports a second write failure while restoring the previous in-memory state', async () => {
  const scope = await signIn();
  jest.mocked(AsyncStorage.setItem).mockRejectedValueOnce(new Error('private failure'))
    .mockRejectedValueOnce(new Error('private failure'));
  await expect(persistRoutineChange({ type: 'create', draft }, scope)).rejects.toThrow('Routine storage is unavailable');
  expect(useHomeStore.getState().flows).toEqual([]);
});

it('allows a gate trigger for an owner, but no automatic gate action directly or through a scene', async () => {
  const scope = await signIn();
  const data = snapshot('alice', 'Owner');
  data.rooms.push({ id: 'outside', modelRoomId: 'grounds', name: 'Grounds' });
  data.devices.push({ id: 'gate', modelDeviceId: 'entry-gate', simulationOnly: true, kind: 'gate',
    roomId: 'outside', name: 'Entry gate', isOn: false });
  applyMembershipSnapshot(data);
  await useHomeStore.setState({ scenes: [{ id: 'entry', roomId: 'outside', name: 'Arrival',
    actions: [{ type: 'toggle', deviceId: 'gate', on: true }] }] });
  const trigger: RoutineDraft = { ...draft, triggers: [{ type: 'device', deviceId: 'gate', state: 'on' }] };
  const id = await persistRoutineChange({ type: 'create', draft: trigger }, scope);
  const unsafe: RoutineDraft['actions'][] = [
    [{ type: 'toggle', deviceId: 'gate', on: true }], [{ type: 'run-scene', sceneId: 'entry' }],
  ];
  for (const actions of unsafe) {
    await expect(persistRoutineChange({ type: 'update', id, draft: { actions } }, scope)).rejects.toThrow('simulation devices');
  }
  expect(selectRoutines(useHomeStore.getState())).toMatchObject([{ ...trigger, id, simulationOnly: true }]);
});

it('restores a paused garden bedroom light routine without allowing automatic exterior entry', async () => {
  const scope = await signIn();
  const data = snapshot('alice', 'Owner');
  data.rooms = ROOMS.filter(room => room.floor === 'lower').map(({ id, name }) => ({ id: `room-${id}`, modelRoomId: id, name }));
  data.devices = DEVICES.filter(device => device.roomId.startsWith('lower-')).map(({ id, name, roomId, kind }) => ({
    id: `device-${id}`, modelDeviceId: id, name, kind, roomId: `room-${roomId}`, simulationOnly: true, isOn: false,
  }));
  expect(applyMembershipSnapshot(data)).toBe(true);
  const lamp = data.devices.find(device => device.modelDeviceId === 'lower-bedroom-bedside')!;
  const plan = deviceRoutinePreset(lamp, 'daily');
  const id = await persistRoutineChange({ type: 'create', draft: plan }, scope);
  await persistRoutineChange({ type: 'toggle', id }, scope);
  await hydrateHomeAccount('alice');
  expect(applyMembershipSnapshot(data)).toBe(true);
  expect(selectRoutines(useHomeStore.getState())).toMatchObject([{ ...plan, id, enabled: false, simulationOnly: true }]);
  const restored = homeEditorScope(useHomeStore.getState());
  for (const opening of ['lower-kitchen-door', 'lower-lounge-door']) {
    const device = data.devices.find(item => item.modelDeviceId === opening)!;
    expect(deviceRoutineOptions(device)).toEqual(['active', 'inactive']);
    const actions: RoutineDraft['actions'] = [{ type: 'toggle', deviceId: device.id, on: true }];
    await expect(persistRoutineChange({ type: 'update', id, draft: { actions } }, restored)).rejects.toThrow('simulation devices');
  }
  expect(selectRoutines(useHomeStore.getState())).toMatchObject([{ ...plan, id, enabled: false }]);
});

it('keeps a legacy schedule intact after a failed edit and promotes it exactly once on retry', async () => {
  const scope = await signIn();
  await useHomeStore.setState({ rules: [{ id: 'old', name: 'Original', enabled: true,
    trigger: { type: 'time', hour: 12, minute: 15 }, action: { type: 'toggle', deviceId: 'registry-light', on: false } }] });
  const change: RoutineChange = { type: 'update', id: 'rule:old', draft };
  jest.mocked(AsyncStorage.setItem).mockRejectedValueOnce(new Error('Storage unavailable'));
  await expect(persistRoutineChange(change, scope)).rejects.toThrow('Unable to save');
  expect(useHomeStore.getState().rules).toMatchObject([{ id: 'old', name: 'Original' }]);
  expect(useHomeStore.getState().flows).toEqual([]);
  await expect(persistRoutineChange(change, scope)).resolves.toBe('rule:old');
  await signIn();
  expect(useHomeStore.getState().rules).toEqual([]);
  expect(selectRoutines(useHomeStore.getState())).toMatchObject([{ ...draft, id: 'rule:old', simulationOnly: true }]);
});

it('accepts every suggested routine for the signed-in owner and binds only its intended simulator ID', async () => {
  await signIn();
  const data = snapshot('alice', 'Owner');
  data.rooms = ROOMS.map(({ id, name }) => ({ id: `room-${id}`, modelRoomId: id, name }));
  data.devices = DEVICES.map(({ id, name, roomId, kind }) => ({
    id: `device-${id}`, modelDeviceId: id, name, kind, roomId: `room-${roomId}`, simulationOnly: true, isOn: false,
  }));
  applyMembershipSnapshot(data);
  const state = useHomeStore.getState();
  for (const device of state.devices) {
    const options = deviceRoutineOptions(device);
    expect(options.length).toBeGreaterThan(0);
    for (const preset of options) {
      const suggestion = deviceRoutinePreset(device, preset);
      expect(routineTargetIds(state, suggestion)).toEqual(new Set([device.id]));
      const plan = prepareRoutineChange(state, { type: 'create', draft: suggestion });
      expect(plan?.patch.flows?.[0]).toMatchObject({ ...suggestion, simulationOnly: true });
    }
  }
  expect(useHomeStore.getState().flows).toEqual([]);
});
