import AsyncStorage from '@react-native-async-storage/async-storage';
import { waitFor } from '@testing-library/react-native';

type ReadResult = { data: unknown[] | null; error: Error | null };

/** Hold one backend response so tests can observe dependencies before data arrives. */
function deferredRead() {
  let resolve!: (result: ReadResult) => void;
  let reject!: (error: Error) => void;
  const promise = new Promise<ReadResult>((resolvePromise, rejectPromise) => {
    resolve = resolvePromise;
    reject = rejectPromise;
  });
  return { promise, resolve, reject };
}

const mockGetUser = jest.fn();
let mockMemberships: Array<{ home_id: string; role: string; access_expires_at?: string }> = [];
let mockRowsError: Error | null = null;
let mockMemberRows: Array<{ user_id: string; role: string; access_expires_at?: string | null; share_interior_layout?: unknown }> = [];
let mockRegistryRows: Record<string, unknown[]> = {};
const mockHomeReads = jest.fn();
const mockReadStarts = jest.fn();
const mockRoomFilters = jest.fn();
let mockPendingReads: Partial<Record<string, Promise<ReadResult>>> = {};
jest.mock('./supabaseClient', () => ({ supabase: {
  auth: { getUser: () => mockGetUser() },
  /** Model the query builder without weakening filtering or active-home assertions. */
  from: (table: string) => {
    let columns = '';
    const query = {
      select(value: string) { columns = value; return query; },
      eq(field: string, value: string) { if (field === 'home_id') mockHomeReads(table, value); return query; },
      order() { return query; },
      in(field: string, values: string[]) { mockRoomFilters(field, values); return query; },
      then(resolve: (value: ReadResult) => unknown, reject?: (error: Error) => unknown) {
        const readKey = table === 'home_members' && columns === 'home_id, role, access_expires_at'
          ? 'memberships' : table;
        mockReadStarts(readKey);
        const rows = table === 'home_members'
          ? columns === 'home_id, role, access_expires_at' ? mockMemberships : mockMemberRows
          : mockRegistryRows[table] ?? [];
        return (mockPendingReads[readKey] ?? Promise.resolve({ data: rows, error: mockRowsError })).then(resolve, reject);
      },
    };
    return query;
  },
} }));

import { applyMembershipSnapshot, syncMembershipFromSupabase, type MembershipSyncResult } from './membership';
import { hydrateHomeAccount, useHomeStore } from '../store/useHomeStore';
import { AppFeedback } from './appFeedback';
import { beginMembershipMutation } from './membershipRevision';
import { createDefaultDevicePlacement } from '../../packages/home-scene/src/devicePlacement';

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  await hydrateHomeAccount('alice');
  mockGetUser.mockResolvedValue({ data: { user: { id: 'alice', email: 'alice@example.test' } }, error: null });
  mockMemberships = [{ home_id: 'oldest-home', role: 'owner' }, { home_id: 'active-home', role: 'member' }];
  mockRowsError = null;
  mockMemberRows = [{ user_id: 'alice', role: 'member' }];
  mockRegistryRows = {};
  mockPendingReads = {};
});

test('ordinary membership synchronization retains the authorized active household', async () => {
  useHomeStore.setState({ accountHomeId: 'active-home' });
  const result = await syncMembershipFromSupabase('alice');
  expect(result?.homeId).toBe('active-home');
  expect(mockHomeReads.mock.calls.every(([, homeId]) => homeId === 'active-home')).toBe(true);
});

test('uses the full name saved during owner enrollment for the current household member', async () => {
  mockGetUser.mockResolvedValue({ data: { user: { id: 'alice', email: 'alice@example.test', user_metadata: { full_name: 'Alice Kerr', name: 'Legacy name' } } }, error: null });
  expect((await syncMembershipFromSupabase('alice'))?.household[0].name).toBe('Alice Kerr');
});

test('ignores invalid or empty display-name metadata', async () => {
  mockGetUser.mockResolvedValue({ data: { user: { id: 'alice', email: 'alice@example.test', user_metadata: { full_name: {}, name: ' ' } } }, error: null });
  expect((await syncMembershipFromSupabase('alice'))?.household[0].name).toBe('alice@example.test');
});

test('an accepted invitation explicitly selects its home over an existing membership', async () => {
  useHomeStore.setState({ accountHomeId: 'oldest-home' });
  const result = await syncMembershipFromSupabase('alice', 'active-home');
  expect(result?.homeId).toBe('active-home');
});

test('an unauthorized preferred home never falls back to a different home', async () => {
  const result = await syncMembershipFromSupabase('alice', 'unauthorized-home');
  expect(result).toBeNull();
  expect(mockHomeReads).not.toHaveBeenCalled();
});

test('a removed active membership falls back only to another currently authorized home', async () => {
  useHomeStore.setState({ accountHomeId: 'revoked-home' });
  expect((await syncMembershipFromSupabase('alice'))?.homeId).toBe('oldest-home');
});

test('a different authenticated identity cannot query the expected user’s household', async () => {
  mockGetUser.mockResolvedValueOnce({ data: { user: { id: 'bob' } }, error: null });
  expect(await syncMembershipFromSupabase('alice')).toBeNull();
  expect(mockHomeReads).not.toHaveBeenCalled();
});

test('older simulation labels change in place without moving grants, overrides or devices', async () => {
  mockRegistryRows = {
    rooms: [
      { id: 'r1', model_room_id: 'bedroom-1', name: 'Northwest suite' },
      { id: 'r2', model_room_id: 'bath-2', name: 'Indigo bath' },
      { id: 'r3', model_room_id: 'bedroom-3', name: 'Southwest suite' },
      { id: 'r4', model_room_id: 'bedroom-4', name: 'Northwest suite' },
    ],
    devices: [
      { id: 'hinge', room_id: 'r1', model_device_id: 'bedroom-1-door', name: 'Northwest suite door', kind: 'door', simulation_only: true },
      { id: 'closet', room_id: 'r1', model_device_id: 'bedroom-1-closet-door', name: 'Northwest suite closet', kind: 'door', simulation_only: true },
      { id: 'nickname', room_id: 'r2', model_device_id: 'bath-2-door', name: 'Northeast bathroom door (custom)', kind: 'door', simulation_only: true },
      { id: 'physical', room_id: 'r3', model_device_id: 'bedroom-3-door', name: 'Southwest suite door', kind: 'door', simulation_only: false },
      { id: 'updated', room_id: 'r4', model_device_id: 'bedroom-4-door', name: 'Northwest suite door', kind: 'door', simulation_only: true },
    ],
    room_members: [{ room_id: 'r1', user_id: 'guest' }],
    member_permission_overrides: [{ user_id: 'guest', permission: 'light.control', allowed: false }],
  };
  const result = (await syncMembershipFromSupabase('alice'))!;
  expect(applyMembershipSnapshot(result)).toBe(true);
  const state = useHomeStore.getState();
  expect(state.rooms.map(room => room.name)).toEqual(['Southeast suite', 'Indigo bath', 'Southwest suite', 'Northwest suite']);
  expect(state.roomMembers).toEqual([{ memberId: 'guest', roomIds: ['r1'] }]);
  expect(state.memberPermissionOverrides).toEqual([{ memberId: 'guest', permission: 'light.control', allowed: false }]);
  expect(state.devices.map(({ id, roomId, name }) => [id, roomId, name])).toEqual([
    ['hinge', 'r1', 'Southeast suite door'], ['closet', 'r1', 'Southeast suite closet'],
    ['nickname', 'r2', 'Northeast bathroom door (custom)'], ['physical', 'r3', 'Southwest suite door'],
    ['updated', 'r4', 'Northwest suite door'],
  ]);
});

test('placed device identity and geometry survive fresh registry reads and overwrite stale local geometry', async () => {
  const id = '12500000-0000-4000-8000-000000000001';
  const placement = createDefaultDevicePlacement('master-bedside-left', 'living')!;
  mockRegistryRows = {
    rooms: [{ id: 'room-uuid', name: 'Living room', model_room_id: 'living' }],
    devices: [{ id, room_id: 'room-uuid', name: 'My reading lamp', kind: 'light', model_device_id: `placed-${id}`,
      simulation_only: true, model_placement: placement, model_revision: 3, device_state: null }],
  };
  const result = (await syncMembershipFromSupabase('alice'))!;
  expect(result.devices[0]).toEqual(expect.objectContaining({ modelDeviceId: `placed-${id}`, modelPlacement: placement, modelRevision: 3, simulationOnly: true }));
  expect(applyMembershipSnapshot(result)).toBe(true);
  useHomeStore.setState({ devices: [{ ...result.devices[0], modelPlacement: null, modelRevision: 0, isOn: true, observedAt: Date.now() + 60_000 }] });
  const reloaded = (await syncMembershipFromSupabase('alice'))!;
  expect(applyMembershipSnapshot(reloaded)).toBe(true);
  expect(useHomeStore.getState().devices[0]).toEqual(expect.objectContaining({ modelPlacement: placement, modelRevision: 3, simulationOnly: true, isOn: true }));
});

test.each([
  { simulation_only: false }, { model_device_id: 'living-light' }, { kind: 'gate' },
  { model_placement: { version: 1, templateId: 'unknown' } }, { room_id: 'missing-room' },
])('invalid or mismatched placement cannot enter the scene registry: %j', async (patch) => {
  const id = '12500000-0000-4000-8000-000000000001';
  mockRegistryRows = {
    rooms: [{ id: 'room-uuid', name: 'Living room', model_room_id: 'living' }],
    devices: [{ id, room_id: 'room-uuid', name: 'My reading lamp', kind: 'light', model_device_id: `placed-${id}`,
      simulation_only: true, model_placement: createDefaultDevicePlacement('master-bedside-left', 'living'), device_state: null, ...patch }],
  };
  expect((await syncMembershipFromSupabase('alice'))?.devices[0].modelPlacement).toBeNull();
});

test.each([true, false, undefined, null, 'true', 1])('maps layout sharing only from an explicit server boolean: %j', async (shared) => {
  mockMemberRows = [{ user_id: 'alice', role: 'guest', share_interior_layout: shared }];
  const result = await syncMembershipFromSupabase('alice') as MembershipSyncResult;
  expect(result.household[0].shareInteriorLayout).toBe(shared === true);
  expect(applyMembershipSnapshot(result)).toBe(true);
  expect(useHomeStore.getState().household[0].shareInteriorLayout).toBe(shared === true);
  mockMemberRows = [{ user_id: 'alice', role: 'guest', share_interior_layout: false }];
  const revoked = await syncMembershipFromSupabase('alice') as MembershipSyncResult;
  expect(applyMembershipSnapshot(revoked)).toBe(true);
  expect(useHomeStore.getState().household[0].shareInteriorLayout).toBe(false);
});

test('an unavailable membership read remains an error, not a prompt to create a home', async () => {
  mockRowsError = new Error('Offline');
  await expect(syncMembershipFromSupabase('alice')).rejects.toThrow('Offline');
});

test('a prior session snapshot cannot be installed after the same user signs in again', async () => {
  const epoch = useHomeStore.getState().sessionEpoch;
  const result = await syncMembershipFromSupabase('alice') as MembershipSyncResult;
  await hydrateHomeAccount(null);
  await hydrateHomeAccount('alice');
  expect(applyMembershipSnapshot(result, epoch)).toBe(false);
  expect(useHomeStore.getState().membershipReady).toBe(false);
});

test('an authorized home switch retains account identity while replacing household data', async () => {
  useHomeStore.setState({ accountHomeId: 'oldest-home', profile: { name: 'Alice Kerr', email: 'alice@example.test', timeFormat: '12h', tempUnit: 'C', timezone: 'Auto' }, userName: 'Alice', preferences: { haptics: false, notifications: false } });
  const result = await syncMembershipFromSupabase('alice', 'active-home') as MembershipSyncResult;
  expect(applyMembershipSnapshot(result, useHomeStore.getState().sessionEpoch)).toBe(true);
  expect(useHomeStore.getState().profile.name).toBe('Alice Kerr');
  expect(useHomeStore.getState().userName).toBe('Alice');
  expect(useHomeStore.getState().accountHomeId).toBe('active-home');
  expect(useHomeStore.getState().preferences).toEqual({ haptics: false, notifications: false });
});


test('maps authoritative guest expiry and UUID model bindings without inferring display names', async () => {
  const accessExpiresAt = '2099-01-01T00:00:00Z';
  mockMemberRows = [{ user_id: 'alice', role: 'guest', access_expires_at: accessExpiresAt }];
  mockRegistryRows = {
    rooms: [{ id: 'room-uuid', name: 'Private guest suite', model_room_id: 'bedroom-1' }],
    devices: [{ id: 'device-uuid', room_id: 'room-uuid', name: 'Bedside lamp', kind: 'light', model_device_id: 'bedroom-1-light', simulation_only: true, device_state: { state: { isOn: true, simulationOnly: false }, updated_at: '2026-10-03T12:00:00Z' } }],
    room_members: [{ room_id: 'room-uuid', user_id: 'alice' }],
  };
  const result = await syncMembershipFromSupabase('alice') as MembershipSyncResult;
  expect(result.household[0]).toEqual(expect.objectContaining({ role: 'Guest', accessExpiresAt }));
  expect(result.rooms).toEqual([{ id: 'room-uuid', name: 'Private guest suite', modelRoomId: 'bedroom-1' }]);
  expect(result.devices[0]).toEqual(expect.objectContaining({ id: 'device-uuid', roomId: 'room-uuid', modelDeviceId: 'bedroom-1-light', simulationOnly: true }));
  expect(applyMembershipSnapshot(result)).toBe(true);
  useHomeStore.setState({ devices: [{ ...result.devices[0], observedAt: Date.parse('2099-01-01T00:00:00Z'), modelDeviceId: 'old-binding', simulationOnly: false, isOn: false }] });
  const refreshed = await syncMembershipFromSupabase('alice') as MembershipSyncResult;
  expect(applyMembershipSnapshot(refreshed)).toBe(true);
  expect(useHomeStore.getState().devices[0]).toEqual(expect.objectContaining({ modelDeviceId: 'bedroom-1-light', simulationOnly: true, isOn: false }));
});


test('starts independent reads together and room grants as soon as rooms arrive, then applies one complete policy', async () => {
  const members = deferredRead();
  const rooms = deferredRead();
  const devices = deferredRead();
  const overrides = deferredRead();
  const grants = deferredRead();
  mockPendingReads = {
    home_members: members.promise,
    rooms: rooms.promise,
    devices: devices.promise,
    member_permission_overrides: overrides.promise,
    room_members: grants.promise,
  };
  useHomeStore.setState({ accountHomeId: 'active-home', membershipReady: false });
  const installed = jest.fn((snapshot: MembershipSyncResult | null) => snapshot && applyMembershipSnapshot(snapshot));
  const synchronization = syncMembershipFromSupabase('alice').then(installed);

  await waitFor(() => expect(mockReadStarts.mock.calls.map(([table]) => table)).toEqual(
    expect.arrayContaining(['home_members', 'rooms', 'devices', 'member_permission_overrides']),
  ));
  expect(mockReadStarts).not.toHaveBeenCalledWith('room_members');
  expect(mockHomeReads.mock.calls.every(([, homeId]) => homeId === 'active-home')).toBe(true);
  expect(installed).not.toHaveBeenCalled();

  rooms.resolve({ data: [{ id: 'living-room', name: 'Living room' }], error: null });
  await waitFor(() => expect(mockReadStarts).toHaveBeenCalledWith('room_members'));
  expect(mockRoomFilters).toHaveBeenCalledWith('room_id', ['living-room']);
  expect(installed).not.toHaveBeenCalled();
  expect(useHomeStore.getState().membershipReady).toBe(false);

  members.resolve({ data: [{ user_id: 'alice', role: 'guest', access_expires_at: '2099-01-01T00:00:00Z' }], error: null });
  devices.resolve({ data: [], error: null });
  grants.resolve({ data: [{ room_id: 'living-room', user_id: 'alice' }], error: null });
  expect(installed).not.toHaveBeenCalled();
  overrides.resolve({ data: [{ user_id: 'alice', permission: 'lock.unlock', allowed: false }], error: null });

  expect(await synchronization).toBe(true);
  expect(installed).toHaveBeenCalledTimes(1);
  expect(useHomeStore.getState()).toEqual(expect.objectContaining({
    membershipReady: true,
    rooms: [{ id: 'living-room', name: 'Living room' }],
    roomMembers: [{ memberId: 'alice', roomIds: ['living-room'] }],
    memberPermissionOverrides: [{ memberId: 'alice', permission: 'lock.unlock', allowed: false }],
  }));
});

test('does not start household reads while home authorization is still unresolved', async () => {
  const memberships = deferredRead();
  mockPendingReads.memberships = memberships.promise;
  const synchronization = syncMembershipFromSupabase('alice', 'unauthorized-home');
  await waitFor(() => expect(mockReadStarts).toHaveBeenCalledWith('memberships'));
  expect(mockHomeReads).not.toHaveBeenCalled();
  memberships.resolve({ data: [{ home_id: 'active-home', role: 'guest' }], error: null });
  expect(await synchronization).toBeNull();
  expect(mockHomeReads).not.toHaveBeenCalled();
});

test.each(['home_members', 'rooms', 'devices', 'room_members', 'member_permission_overrides'])(
  'a failed %s read rejects the whole snapshot without replacing existing policy',
  async (failedRead) => {
    const failure = deferredRead();
    mockPendingReads[failedRead] = failure.promise;
    mockRegistryRows.rooms = [{ id: 'living-room', name: 'Living room' }];
    const previousOverrides = [{ memberId: 'alice', permission: 'light.control' as const, allowed: false }];
    const previousRooms = [{ id: 'prior-room', name: 'Prior room' }];
    useHomeStore.setState({ membershipReady: false, rooms: previousRooms, memberPermissionOverrides: previousOverrides });
    const installed = jest.fn((snapshot: MembershipSyncResult | null) => snapshot && applyMembershipSnapshot(snapshot));
    const synchronization = syncMembershipFromSupabase('alice').then(installed);
    const rejected = expect(synchronization).rejects.toThrow('Read unavailable');

    await waitFor(() => expect(mockReadStarts).toHaveBeenCalledWith(failedRead));
    failure.resolve({ data: null, error: new Error('Read unavailable') });
    await rejected;
    expect(installed).not.toHaveBeenCalled();
    expect(useHomeStore.getState()).toEqual(expect.objectContaining({
      membershipReady: false,
      rooms: previousRooms,
      memberPermissionOverrides: previousOverrides,
    }));
    if (failedRead === 'rooms') expect(mockReadStarts).not.toHaveBeenCalledWith('room_members');
  },
);

test('a rejected permission transport fails promptly while other reads are still pending', async () => {
  const devices = deferredRead();
  const overrides = deferredRead();
  mockPendingReads = { devices: devices.promise, member_permission_overrides: overrides.promise };
  const synchronization = syncMembershipFromSupabase('alice');
  const rejected = expect(synchronization).rejects.toThrow('Network request failed');
  await waitFor(() => expect(mockReadStarts).toHaveBeenCalledWith('devices'));
  overrides.reject(new Error('Network request failed'));
  await rejected;
  expect(useHomeStore.getState().membershipReady).toBe(false);
  devices.resolve({ data: [], error: null });
});

test('an empty room registry skips room grants without skipping permission overrides', async () => {
  mockRegistryRows.member_permission_overrides = [{ user_id: 'alice', permission: 'light.control', allowed: false }];
  const result = await syncMembershipFromSupabase('alice');
  expect(mockReadStarts).not.toHaveBeenCalledWith('room_members');
  expect(result?.roomMembers).toEqual([]);
  expect(result?.permissionOverrides).toEqual([{ memberId: 'alice', permission: 'light.control', allowed: false }]);
});

test('the snapshot installer rejects an old home read after invitation admission selects another home', async () => {
  useHomeStore.setState({ accountHomeId: 'oldest-home', activeHomeId: 'oldest-home' });
  const old = await syncMembershipFromSupabase('alice') as MembershipSyncResult;
  const selected = await syncMembershipFromSupabase('alice', 'active-home') as MembershipSyncResult;
  expect(applyMembershipSnapshot(selected)).toBe(true);
  expect(applyMembershipSnapshot(old)).toBe(false);
  expect(useHomeStore.getState().activeHomeId).toBe('active-home');
});

test('the snapshot installer rejects a policy response predating a confirmed denial', async () => {
  const old = await syncMembershipFromSupabase('alice') as MembershipSyncResult;
  useHomeStore.setState({ memberPermissionOverrides: [{ memberId: 'guest', permission: 'light.control', allowed: false }] });
  expect(applyMembershipSnapshot(old)).toBe(false);
  expect(useHomeStore.getState().memberPermissionOverrides).toEqual([{ memberId: 'guest', permission: 'light.control', allowed: false }]);
});

test('a previous account mutation completing cannot discard the new account membership snapshot', async () => {
  const finishPreviousWrite = beginMembershipMutation();
  await hydrateHomeAccount(null);
  await hydrateHomeAccount('bob');
  mockGetUser.mockResolvedValue({ data: { user: { id: 'bob', email: 'bob@example.test' } }, error: null });
  mockMemberRows = [{ user_id: 'bob', role: 'member' }];
  const currentSnapshot = await syncMembershipFromSupabase('bob') as MembershipSyncResult;
  finishPreviousWrite();
  expect(applyMembershipSnapshot(currentSnapshot)).toBe(true);
  expect(useHomeStore.getState().membershipReady).toBe(true);
  expect(useHomeStore.getState().activeMemberId).toBe('bob');
});


test.each([undefined, null, -1, 1.5, '2', {}])('invalid revision never becomes editing authority: %j', async (revision) => {
  const id = '12500000-0000-4000-8000-000000000001';
  mockRegistryRows = {
    rooms: [{ id: 'room-uuid', name: 'Living', model_room_id: 'living' }],
    devices: [{ id, room_id: 'room-uuid', name: 'Lamp', kind: 'light', model_device_id: `placed-${id}`,
      simulation_only: true, model_placement: createDefaultDevicePlacement('master-bedside-left', 'living'), model_revision: revision,
      device_state: { state: { modelRevision: 99 }, updated_at: '2026-10-15T10:00:00Z' } }],
  };
  expect((await syncMembershipFromSupabase('alice'))?.devices[0].modelRevision).toBeUndefined();
});

test('moving a same-identity lamp refreshes metadata without losing its local power, brightness and color', async () => {
  const id = '12500000-0000-4000-8000-000000000001';
  const placement = createDefaultDevicePlacement('master-bedside-left', 'kitchen')!;
  mockRegistryRows = {
    rooms: [{ id: 'kitchen-uuid', name: 'Kitchen', model_room_id: 'kitchen' }],
    devices: [{ id, room_id: 'kitchen-uuid', name: 'Moved lamp', kind: 'light', model_device_id: `placed-${id}`,
      simulation_only: true, model_placement: placement, model_revision: 7, device_state: null }],
  };
  useHomeStore.setState({ accountHomeId: 'oldest-home' });
  const result = (await syncMembershipFromSupabase('alice'))!;
  useHomeStore.setState({ devices: [{ ...result.devices[0], name: 'Old lamp',
    roomId: 'living-uuid', modelRevision: 6, modelPlacement: createDefaultDevicePlacement('master-bedside-left', 'living'),
    isOn: true, brightness: 63, color: '#aabbcc', observedAt: 10 }] });
  expect(applyMembershipSnapshot(result)).toBe(true);
  expect(useHomeStore.getState().devices[0]).toEqual(expect.objectContaining({ id, name: 'Moved lamp', roomId: 'kitchen-uuid',
    modelRevision: 7, modelPlacement: placement, isOn: true, brightness: 63, color: '#aabbcc' }));
});


/** A complete registry fixture lets refresh tests distinguish a deletion from a restricted view. */
function dependencySnapshot(role: 'Owner' | 'Admin' | 'Member' | 'Guest' | 'Tenant' = 'Owner'): MembershipSyncResult {
  return { homeId: 'active-home', activeMemberId: 'alice',
    rooms: [{ id: 'living', name: 'Living' }, { id: 'bedroom', name: 'Bedroom' }],
    devices: [{ id: 'lamp', name: 'Lamp', roomId: 'living', kind: 'light', isOn: false }],
    household: [{ id: 'alice', name: 'Alice', role, status: 'home' }], roomMembers: [], permissionOverrides: [] };
}

/** Keep the same saved definitions available before and after the verified registry changes. */
function seedDependencyDefinitions() {
  useHomeStore.setState({ accountHomeId: 'active-home', scenes: [{ id: 'evening', name: 'Evening', roomId: 'living',
    actions: [{ type: 'toggle', deviceId: 'lamp', on: true }] }],
    flows: [{ id: 'scene-timer', name: 'Scene timer', enabled: true, triggers: [{ type: 'time', hour: 20, minute: 0 }],
      conditions: [], actions: [{ type: 'run-scene', sceneId: 'evening' }] }],
    rules: [{ id: 'lamp-timer', name: 'Lamp timer', enabled: true, trigger: { type: 'time', hour: 20, minute: 0 },
      action: { type: 'toggle', deviceId: 'lamp', on: true } }] });
}

test.each(['Owner', 'Admin', 'Member'] as const)('a complete %s registry deletion pauses dependent definitions in the same store update', (role) => {
  seedDependencyDefinitions();
  const next = { ...dependencySnapshot(role), devices: [] };
  const seen: boolean[] = [];
  const unsubscribe = useHomeStore.subscribe((state) => {
    if (state.membershipReady && !state.devices.length) seen.push(state.flows[0].enabled || state.rules[0].enabled);
  });
  try {
    expect(applyMembershipSnapshot(next)).toBe(true);
    expect(seen).toEqual([false]);
    expect(useHomeStore.getState().scenes[0].actions).toEqual([{ type: 'toggle', deviceId: 'lamp', on: true }]);
    expect(applyMembershipSnapshot(dependencySnapshot(role))).toBe(true);
    expect(useHomeStore.getState().flows[0].enabled).toBe(false);
    expect(useHomeStore.getState().rules[0].enabled).toBe(false);
  } finally { unsubscribe(); }
});

test('a same-ID room move pauses the dependent room scene routine but retains the valid direct schedule', () => {
  seedDependencyDefinitions();
  const next = dependencySnapshot();
  next.devices[0] = { ...next.devices[0], roomId: 'bedroom' };
  expect(applyMembershipSnapshot(next)).toBe(true);
  expect(useHomeStore.getState().flows[0].enabled).toBe(false);
  expect(useHomeStore.getState().rules[0].enabled).toBe(true);
});

test.each(['Guest', 'Tenant'] as const)('a restricted %s directory never rewrites saved dependencies as deleted', (role) => {
  seedDependencyDefinitions();
  const before = useHomeStore.getState();
  expect(applyMembershipSnapshot({ ...dependencySnapshot(role), devices: [] })).toBe(true);
  expect(useHomeStore.getState().flows).toBe(before.flows);
  expect(useHomeStore.getState().rules).toBe(before.rules);
});

test.each(['device.view', 'camera.live'] as const)('an overridden %s directory cannot infer deleted references', (permission) => {
  seedDependencyDefinitions();
  const before = useHomeStore.getState();
  expect(applyMembershipSnapshot({ ...dependencySnapshot('Member'), devices: [],
    permissionOverrides: [{ memberId: 'alice', permission, allowed: false }] })).toBe(true);
  expect(useHomeStore.getState().flows).toBe(before.flows);
  expect(useHomeStore.getState().rules).toBe(before.rules);
});

test('paused dependencies remain disabled in the account cache after reopening and repair', async () => {
  seedDependencyDefinitions();
  expect(applyMembershipSnapshot({ ...dependencySnapshot(), devices: [] })).toBe(true);
  await waitFor(async () => {
    const cached = JSON.parse(await AsyncStorage.getItem('vantahome-store:user:alice') ?? '{}');
    expect(cached.state.flows[0].enabled).toBe(false);
    expect(cached.state.rules[0].enabled).toBe(false);
  });
  await hydrateHomeAccount('alice');
  expect(applyMembershipSnapshot(dependencySnapshot())).toBe(true);
  expect(useHomeStore.getState().flows[0].enabled).toBe(false);
  expect(useHomeStore.getState().rules[0].enabled).toBe(false);
});

test('expired grants cannot be selected or displace a valid fallback', async () => {
  mockMemberships[0] = { home_id: 'oldest-home', role: 'guest', access_expires_at: '2000-01-01T00:00:00Z' };
  expect(await syncMembershipFromSupabase('alice', 'oldest-home')).toBeNull();
  expect((await syncMembershipFromSupabase('alice'))?.homeId).toBe('active-home');
  mockMemberRows = [{ user_id: 'alice', role: 'unknown' }];
  await expect(syncMembershipFromSupabase('alice')).rejects.toThrow('could not be verified');
});

test.each([true, false])('losing membership while active=%s keeps prior schedules paused after rejoining', async (active) => {
  seedDependencyDefinitions();
  expect(applyMembershipSnapshot(dependencySnapshot())).toBe(true);
  if (!active) {
    const selected = await syncMembershipFromSupabase('alice', 'oldest-home');
    expect(applyMembershipSnapshot(selected!)).toBe(true);
  }
  mockMemberships = mockMemberships.slice(0, 1);
  const fallback = await syncMembershipFromSupabase('alice');
  expect(applyMembershipSnapshot(fallback!)).toBe(true);
  expect(useHomeStore.getState().accountHomeId).toBe('oldest-home');
  await hydrateHomeAccount('alice');
  expect(applyMembershipSnapshot(dependencySnapshot())).toBe(true);
  expect(useHomeStore.getState().flows[0].enabled).toBe(false);
  expect(useHomeStore.getState().rules[0].enabled).toBe(false);
  expect(useHomeStore.getState().scenes[0].name).toBe('Evening');
});

test('a storage failure reports a temporary switch and retry saves the new home without reviving old access', async () => {
  const alert = jest.spyOn(AppFeedback, 'alert').mockImplementation(() => undefined);
  try {
    seedDependencyDefinitions();
    expect(applyMembershipSnapshot(dependencySnapshot())).toBe(true);
    const next = await syncMembershipFromSupabase('alice', 'oldest-home');
    jest.mocked(AsyncStorage.setItem).mockRejectedValueOnce(new Error('storage unavailable'));
    expect(applyMembershipSnapshot(next!)).toBe(true);
    await waitFor(() => expect(alert).toHaveBeenCalledTimes(1));
    expect(useHomeStore.getState()).toMatchObject({ activeHomeId: 'oldest-home', flows: [] });
    const retry = alert.mock.calls[0][2]?.find((button) => button.text === 'Retry');
    expect(retry?.onPress).toBeDefined();
    retry?.onPress?.();
    await hydrateHomeAccount('alice');
    expect(useHomeStore.getState().accountHomeId).toBe('oldest-home');
    expect(applyMembershipSnapshot(dependencySnapshot())).toBe(true);
    expect(useHomeStore.getState().flows[0]).toMatchObject({ name: 'Scene timer', enabled: true });
  } finally { alert.mockRestore(); }
});
