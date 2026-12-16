import { useHomeStore, type HomeState, type HouseholdMember } from '../../../store/useHomeStore';
import { resolveRoutineDeviceId, selectRoutineDeviceBindings } from '../deviceRoutineBinding';
import { DEVICES, ROOMS } from '../../../../packages/home-scene/src/data';
import { createDefaultDevicePlacement, replaceRuntimeDevices } from '../../../../packages/home-scene/src/devicePlacement';
import { synchronizeRuntimeDeviceCatalog } from '../runtimeDeviceCatalog';

/** Construct an isolated offline owner scope without changing the application store. */
function demoState(overrides: Partial<HomeState> = {}): HomeState {
  return {
    ...useHomeStore.getState(), accountUserId: null, authenticatedUserId: null,
    accountHomeId: null, activeHomeId: null, sessionEpoch: 0,
    realtime: { enabled: false, useMqtt: false, wsUrl: '' },
    household: [{ id: 'owner', name: 'Demo owner', role: 'Owner', status: 'home' }], activeMemberId: 'owner',
    devices: [
      { id: 'd2', name: 'Pendant', kind: 'light', roomId: 'living', isOn: true },
      { id: 'd26', name: 'Front gate', kind: 'gate', roomId: 'grounds', isOn: false },
      { id: 'd40', name: 'Gas meter', kind: 'gas-meter', roomId: 'utility', isOn: true },
    ],
    ...overrides,
  };
}

test('resolves only exact curated preview identities and kinds', () => {
  const state = demoState();
  expect(resolveRoutineDeviceId(state, 'living-light', 'demo')).toBe('d2');
  expect(resolveRoutineDeviceId(state, 'entry-gate', 'demo')).toBe('d26');
  expect(resolveRoutineDeviceId(state, 'utility-gas-meter', 'demo')).toBe('d40');
  expect(resolveRoutineDeviceId(state, 'master-blinds', 'demo')).toBeNull();
  expect(resolveRoutineDeviceId(state, 'd2', 'demo')).toBeNull();
  expect(resolveRoutineDeviceId(state, 'Living-light', 'demo')).toBeNull();
});

test('all canonical model devices can open their own routine selector', () => {
  const state = demoState({ devices: DEVICES.map((device) => ({ ...device, isOn: device.defaultOn })) });
  for (const device of DEVICES) expect(resolveRoutineDeviceId(state, device.id, 'demo')).toBe(device.id);
  expect(resolveRoutineDeviceId(state, 'master-blinds', 'production')).toBeNull();
});

test('does not guess a mapping from names or accept a reused ID with a different kind', () => {
  const state = demoState({ devices: [
    { id: 'user-light', name: 'living-light', kind: 'light', roomId: 'living', isOn: true },
    { id: 'd2', name: 'Pendant', kind: 'camera', roomId: 'living', isOn: true },
  ] });
  expect(resolveRoutineDeviceId(state, 'living-light', 'demo')).toBeNull();
  expect(resolveRoutineDeviceId(demoState({ devices: [] }), 'living-light', 'demo')).toBeNull();
});

test.each([
  { accountUserId: 'account' }, { authenticatedUserId: 'account' },
  { accountHomeId: 'house' }, { activeHomeId: 'house' },
  { realtime: { enabled: true, useMqtt: false, wsUrl: '' } },
  { realtime: { enabled: false, useMqtt: true, wsUrl: '' } },
  { activeMemberId: 'missing-member' },
] satisfies Partial<HomeState>[])('rejects account, household, transport or missing-member scope %#', (overrides) => {
  expect(resolveRoutineDeviceId(demoState(overrides), 'living-light', 'demo')).toBeNull();
});

test.each(['Admin', 'Member', 'Guest', 'Tenant'] satisfies HouseholdMember['role'][])('does not share demo mappings for a %s membership', (role) => {
  const state = demoState({ household: [{ id: 'owner', name: 'Member', role, status: 'home' }] });
  expect(resolveRoutineDeviceId(state, 'living-light', 'demo')).toBeNull();
});

test.each(['development', 'alpha', 'production'] as const)('never maps a simulated device into a %s runtime', (mode) => {
  expect(resolveRoutineDeviceId(demoState(), 'living-light', mode)).toBeNull();
});

/** Keep registry IDs separate from renderer IDs and names, including in the same room. */
function signedHome(role: HouseholdMember['role'] = 'Member'): HomeState {
  return demoState({
    accountUserId: 'person', authenticatedUserId: 'person', activeMemberId: 'person', authTaskBlockingHome: false,
    accountHomeId: 'home', activeHomeId: 'home', membershipReady: true,
    realtime: { enabled: true, useMqtt: false, wsUrl: '' },
    household: [{ id: 'person', userId: 'person', name: 'Person', role, status: 'home' }],
    memberPermissionOverrides: [], roomMembers: [{ memberId: 'person', roomIds: ['registry-living'] }],
    rooms: ROOMS.map(({ id, name }) => ({ id: `registry-${id}`, modelRoomId: id, name })),
    devices: DEVICES.map(({ id, roomId, kind }) => ({
      id: `registry-${id}`, kind, roomId: `registry-${roomId}`, simulationOnly: true, modelDeviceId: id,
      name: 'Same name', isOn: false,
    })),
  });
}

test.each(['Owner', 'Admin'] as const)('maps every authorized %s simulation device by registry identity', (role) => {
  const state = signedHome(role);
  expect(selectRoutineDeviceBindings(state, 'development')).toEqual(
    Object.fromEntries(DEVICES.map(({ id }) => [id, `registry-${id}`])),
  );
  expect(resolveRoutineDeviceId(state, 'living-light', 'development')).toBe('registry-living-light');
  expect(resolveRoutineDeviceId(state, 'constructor', 'development')).toBeNull();
  expect(resolveRoutineDeviceId(state, '__proto__', 'development')).toBeNull();
});

test('a Member can reference visible monitors, without gaining control of restricted entries', () => {
  const state = signedHome();
  const bindings = selectRoutineDeviceBindings(state, 'development');
  expect(bindings['family-smoke']).toBe('registry-family-smoke');
  expect(bindings['living-light']).toBe('registry-living-light');
  expect(bindings['entry-door']).toBeUndefined();
  expect(bindings['entry-gate']).toBeUndefined();
  for (const permission of ['light.control', 'device.view', 'automation.manage'] as const) {
    state.memberPermissionOverrides = [{ memberId: 'person', permission, allowed: false }];
    expect(resolveRoutineDeviceId(state, 'living-light', 'development')).toBeNull();
  }
});

test.each(['Guest', 'Tenant'] as const)('%s needs an explicit routine grant and access to the device room', (role) => {
  const state = signedHome(role);
  state.household[0].shareInteriorLayout = true;
  expect(selectRoutineDeviceBindings(state, 'development')).toEqual({});
  state.memberPermissionOverrides = [{ memberId: 'person', permission: 'automation.manage', allowed: true }];
  expect(resolveRoutineDeviceId(state, 'living-light', 'development')).toBe('registry-living-light');
  expect(resolveRoutineDeviceId(state, 'master-ac', 'development')).toBeNull();
  state.roomMembers = [];
  expect(selectRoutineDeviceBindings(state, 'development')).toEqual({});
});

test.each(['invalid', '2000-01-01T00:00:00.000Z'])('an expired or malformed Guest grant cannot manage routines (%s)', (expiry) => {
  const state = signedHome('Guest');
  state.household[0].accessExpiresAt = expiry;
  state.memberPermissionOverrides = [{ memberId: 'person', permission: 'automation.manage', allowed: true }];
  expect(selectRoutineDeviceBindings(state, 'development')).toEqual({});
});

test.each([
  { activeMemberId: 'other' }, { membershipReady: false }, { authTaskBlockingHome: true },
  { accountUserId: 'other' }, { authenticatedUserId: null }, { accountHomeId: 'other' }, { activeHomeId: null },
  { realtime: { enabled: true, wsUrl: 'wss://example.invalid', useMqtt: false } },
  { realtime: { enabled: false, wsUrl: '', useMqtt: true } },
] satisfies Partial<HomeState>[])('an unverifiable session or active device transport cannot link a simulation %#', (patch) => {
  expect(selectRoutineDeviceBindings({ ...signedHome(), ...patch }, 'development')).toEqual({});
});

test('signed-in simulations cannot use legacy aliases, physical targets or real-transport modes', () => {
  const state = signedHome('Owner');
  for (const mode of ['alpha', 'production'] as const) expect(selectRoutineDeviceBindings(state, mode)).toEqual({});
  const lamp = state.devices.find((device) => device.modelDeviceId === 'living-light')!;
  for (const patch of [
    { simulationOnly: false }, { simulationOnly: undefined }, { id: 'd2', modelDeviceId: null },
    { modelDeviceId: 'living-light-copy' }, { roomId: 'registry-master' }, { kind: 'camera' as const },
  ]) {
    state.devices = [{ ...lamp, ...patch }];
    expect(resolveRoutineDeviceId(state, 'living-light', 'development')).toBeNull();
  }
});

test('ambiguous registry and model IDs fail closed without hiding unrelated devices', () => {
  const state = signedHome();
  const lamp = state.devices.find((device) => device.modelDeviceId === 'living-light')!;
  for (const duplicate of [{ ...lamp, id: 'other' }, { ...lamp, modelDeviceId: null }]) {
    const bindings = selectRoutineDeviceBindings({ ...state, devices: [...state.devices, duplicate] }, 'development');
    expect(bindings['living-light']).toBeUndefined();
    expect(bindings['master-ac']).toBe('registry-master-ac');
  }
});

test('a placed fixture keeps its registry identity across a rename and room change, never borrowing stale geometry', () => {
  const state = signedHome();
  const id = '00000000-0000-4000-8000-000000000001';
  const modelDeviceId = `placed-${id}`;
  try {
    for (const room of ['living', 'master']) {
      const modelPlacement = createDefaultDevicePlacement('master-bedside-left', room)!;
      state.devices = [{ id, modelDeviceId, name: `Lamp in ${room}`, kind: 'light', roomId: `registry-${room}`,
        isOn: false, simulationOnly: true, modelPlacement }];
      synchronizeRuntimeDeviceCatalog(state);
      expect(resolveRoutineDeviceId(state, modelDeviceId, 'development')).toBe(id);
      state.devices[0].modelPlacement = null;
      expect(resolveRoutineDeviceId(state, modelDeviceId, 'development')).toBeNull();
    }
  } finally {
    replaceRuntimeDevices([]);
  }
});
