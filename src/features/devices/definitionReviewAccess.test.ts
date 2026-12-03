import { useHomeStore, type HomeState, type Scene, type AutomationFlow } from '../../store/useHomeStore';
import { canReviewDeviceDefinitions, selectReviewableScenes, selectReviewableRoutines, selectDeviceChangeImpact } from './definitionReviewAccess';
import { selectVisibleRoutines } from '../../store/routines';

const seed = useHomeStore.getState();
const scene: Scene = { id: 'evening', name: 'Evening', roomId: 'living', actions: [
  { type: 'toggle', deviceId: 'lamp' }, { type: 'patch', deviceId: 'gone', patch: { brightness: 20 } },
] };
const routine: AutomationFlow = { id: 'schedule', name: 'Evening schedule', enabled: true,
  triggers: [{ type: 'time', hour: 19, minute: 0 }], conditions: [], actions: [{ type: 'run-scene', sceneId: scene.id }] };

beforeEach(() => useHomeStore.setState({ ...seed,
  accountUserId: null, accountHomeId: null, authenticatedUserId: null, activeHomeId: null,
  authTaskBlockingHome: false, membershipReady: true, activeMemberId: 'owner',
  household: [{ id: 'owner', role: 'Owner', name: 'Owner', status: 'home' }], roomMembers: [], memberPermissionOverrides: [],
  rooms: [{ id: 'living', name: 'Living room' }, { id: 'bedroom', name: 'Bedroom' }],
  devices: [{ id: 'lamp', name: 'Lamp', roomId: 'living', kind: 'light', isOn: false, brightness: 70 }],
  scenes: [scene], flows: [routine], rules: [], activeSceneId: null,
}));

it('keeps broken definitions repairable without adding them to the runtime directory', () => {
  const state = useHomeStore.getState();
  expect(selectReviewableScenes(state)).toEqual([scene]);
  expect(selectReviewableRoutines(state).map((entry) => entry.id)).toEqual(['flow:schedule']);
  expect(selectVisibleRoutines(state)).toEqual([]);
});

it.each(['Owner', 'Admin', 'Member'] as const)('allows a verified full-home %s to recover missing references', (role) => {
  useHomeStore.setState({ accountUserId: 'owner', authenticatedUserId: 'owner', accountHomeId: 'home', activeHomeId: 'home',
    household: [{ id: 'owner', name: 'Owner', role, status: 'home' }] });
  expect(canReviewDeviceDefinitions(useHomeStore.getState())).toBe(true);
});

it.each(['Guest', 'Tenant'] as const)('does not expose missing-reference scenes or routines to a %s', (role) => {
  useHomeStore.setState({ household: [{ id: 'owner', name: 'Restricted', role, status: 'home' }],
    roomMembers: [{ memberId: 'owner', roomIds: ['living'] }],
    memberPermissionOverrides: [{ memberId: 'owner', permission: 'automation.manage', allowed: true }] });
  const state = useHomeStore.getState();
  expect(selectReviewableScenes(state)).toEqual([]);
  expect(selectReviewableRoutines(state)).toEqual([]);
  expect(selectDeviceChangeImpact(state, { deviceId: 'lamp', nextRoomId: null })).toEqual({ scenes: [], routines: [] });
});

it.each([
  { authTaskBlockingHome: true }, { accountUserId: 'owner', authenticatedUserId: 'other', activeHomeId: 'home', accountHomeId: 'home' },
  { accountUserId: 'owner', authenticatedUserId: 'owner', activeHomeId: 'home', accountHomeId: 'home', membershipReady: false },
  { household: [{ id: 'owner', name: 'Member', role: 'Member', status: 'home' }], memberPermissionOverrides: [{ memberId: 'owner', permission: 'camera.live', allowed: false }] },
  { household: [{ id: 'owner', name: 'Member', role: 'Member', status: 'home' }], memberPermissionOverrides: [{ memberId: 'owner', permission: 'device.view', allowed: false }] },
  { household: [{ id: 'owner', name: 'Expired', role: 'Guest', status: 'home', accessExpiresAt: '2020-01-01T00:00:00Z' }] },
] satisfies Partial<HomeState>[])('does not use an incomplete or stale directory as evidence of deletion %#', (patch) => {
  useHomeStore.setState(patch);
  expect(canReviewDeviceDefinitions(useHomeStore.getState())).toBe(false);
  expect(selectReviewableScenes(useHomeStore.getState())).toEqual([]);
});

it('keeps healthy whole-home links on a move and memoizes the authorized review only', () => {
  useHomeStore.setState({ scenes: [{ ...scene, scope: 'home', roomId: '', actions: [scene.actions[0]] }] });
  const state = useHomeStore.getState();
  const change = { deviceId: 'lamp', nextRoomId: 'bedroom' };
  const impact = selectDeviceChangeImpact(state, change);
  expect(impact.scenes[0].after.needsReview).toBe(false);
  expect(impact.routines[0].after.needsReview).toBe(false);
  expect(selectDeviceChangeImpact(state, change)).toBe(impact);
});

it('blocks a removed-target scene and explicitly repairs it without running or losing surviving commands', async () => {
  const before = useHomeStore.getState().devices;
  await expect(useHomeStore.getState().runScene(scene.id)).rejects.toThrow('needs review');
  expect(() => useHomeStore.getState().updateScene(scene.id, { name: 'Rename only' })).toThrow('unavailable');
  useHomeStore.getState().updateScene(scene.id, { actions: [scene.actions[0]] });
  expect(useHomeStore.getState().scenes[0]).toMatchObject({ id: scene.id, actions: [scene.actions[0]] });
  expect(useHomeStore.getState().devices).toBe(before);
  expect(useHomeStore.getState().flows[0].enabled).toBe(false);
});

it('pauses a repaired routine even if a stale editor asks to enable it', () => {
  useHomeStore.setState({ flows: [{ ...routine, actions: [{ type: 'toggle', deviceId: 'gone', on: true }] }] });
  const state = useHomeStore.getState();
  expect(() => state.toggleRoutine('flow:schedule')).toThrow('routine device');
  state.updateRoutine('flow:schedule', { enabled: true, actions: [{ type: 'toggle', deviceId: 'lamp', on: true }] });
  expect(useHomeStore.getState().flows[0]).toMatchObject({ id: 'schedule', enabled: false });
  expect(useHomeStore.getState().devices[0].isOn).toBe(false);
  useHomeStore.getState().toggleRoutine('flow:schedule');
  expect(useHomeStore.getState().flows[0].enabled).toBe(true);
});

it('allows deliberate deletion of an unavailable routine while denying revoked repair writes', () => {
  useHomeStore.getState().removeRoutine('flow:schedule');
  expect(useHomeStore.getState().flows).toEqual([]);
  useHomeStore.setState({ household: [{ id: 'owner', name: 'Member', role: 'Member', status: 'home' }], memberPermissionOverrides: [{ memberId: 'owner', permission: 'automation.manage', allowed: false }] });
  expect(() => useHomeStore.getState().updateScene(scene.id, { actions: [scene.actions[0]] })).toThrow('access');
  expect(useHomeStore.getState().scenes[0]).toBe(scene);
});

it('does not treat a permission-filtered camera as deleted when editing an unrelated visible scene', () => {
  const lightScene: Scene = { ...scene, actions: [scene.actions[0]] };
  const cameraScene: Scene = { id: 'private-camera', name: 'Private camera', scope: 'home', roomId: '', actions: [{ type: 'toggle', deviceId: 'filtered-camera', on: true }] };
  const privateRoutine = { ...routine, actions: [{ type: 'run-scene' as const, sceneId: cameraScene.id }] };
  useHomeStore.setState({ household: [{ id: 'owner', name: 'Member', role: 'Member', status: 'home' }],
    memberPermissionOverrides: [{ memberId: 'owner', permission: 'camera.live', allowed: false }],
    scenes: [lightScene, cameraScene], flows: [privateRoutine] });
  useHomeStore.getState().updateScene(scene.id, { name: 'Evening light' });
  expect(useHomeStore.getState().flows[0]).toBe(privateRoutine);
  expect(selectReviewableScenes(useHomeStore.getState()).map((entry) => entry.id)).toEqual([scene.id]);
});

it('repairs a fully visible room mismatch without requiring camera access or resuming its routine', () => {
  const movedScene: Scene = { ...scene, actions: [scene.actions[0]] };
  useHomeStore.setState({ household: [{ id: 'owner', name: 'Member', role: 'Member', status: 'home' }],
    memberPermissionOverrides: [{ memberId: 'owner', permission: 'camera.live', allowed: false }],
    devices: useHomeStore.getState().devices.map((device) => ({ ...device, roomId: 'bedroom' })), scenes: [movedScene] });
  expect(canReviewDeviceDefinitions(useHomeStore.getState())).toBe(false);
  expect(selectReviewableScenes(useHomeStore.getState())).toEqual([movedScene]);
  useHomeStore.getState().updateScene(scene.id, { scope: 'home', roomId: '' });
  expect(useHomeStore.getState().scenes[0].actions).toBe(movedScene.actions);
  expect(useHomeStore.getState().flows[0].enabled).toBe(false);
});
