import { modelSimulationScope } from '../modelSceneAccess';
import { createEnergyRuntime } from '../../../../packages/home-scene/src/energySimulation';
import { advanceSafetySimulation } from '../../../../packages/home-scene/src/safetySimulation';
import { createStore } from 'zustand/vanilla';
import { useHomeStore, type HomeState } from '../../../store/useHomeStore';
import { createDefaultSimulationSnapshot, parseSimulationSnapshotMessage } from '../../../../packages/home-scene/src/simulationBridgeProtocol';
import { ADDED_CAMERA_IDS } from '../../../../packages/home-scene/src/estateCameras';
import { BEDROOM_TREATMENT_IDS } from '../../../../packages/home-scene/src/bedroomTreatments';
import { ROOM_DOORS } from '../../../../packages/home-scene/src/roomDoors';
import { AUTHORED_DEVICES, ROOMS } from '../../../../packages/home-scene/src/data';
import { canShareDemoDevices, nativeSimulationSnapshotScript, SimulationSession } from '../simulationSession';
import { SimulationPersistence } from '../simulationPersistence';

const request = { channel: 'vantahome-simulation', version: 1, type: 'request' };

/** Make deterministic host/scene fixtures without touching the real account store. */
function setup(overrides: Partial<HomeState> = {}, mode: 'demo' | 'development' | 'production' = 'demo') {
  const store = createStore<HomeState>(() => ({
    ...useHomeStore.getState(), accountUserId: null, authenticatedUserId: null,
    accountHomeId: null, activeHomeId: null, sessionEpoch: 0,
    realtime: { enabled: false, useMqtt: false, wsUrl: '' },
    household: [{ id: 'owner', name: 'Demo', role: 'Owner', status: 'home', avatarColor: '#000000' }],
    activeMemberId: 'owner',
    devices: [{ id: 'd2', name: 'Light', kind: 'light', roomId: 'r1', isOn: true, brightness: 70 }],
    ...overrides,
  }));
  const storage = { getItem: jest.fn().mockResolvedValue(null), setItem: jest.fn().mockResolvedValue(undefined) };
  const persistence = new SimulationPersistence(storage);
  const deliver = jest.fn();
  const status = jest.fn();
  const session = new SimulationSession(deliver, status, { store, persistence, mode });
  return { store, storage, persistence, deliver, status, session };
}

/** Advance ordered bridge and persistence microtasks. */
async function settle(): Promise<void> { for (let index = 0; index < 16; index += 1) await Promise.resolve(); }

/** Create a valid sparse update without exposing dashboard IDs in the protocol. */
function patch(requestId: number, on: boolean, level = 35) {
  return { ...request, type: 'patch', requestId, base: { deviceStates: { 'living-light': createDefaultSimulationSnapshot().deviceStates['living-light'] } }, changes: { deviceStates: { 'living-light': { on, level } } } };
}

test('hydrates from the demo dashboard and propagates scene edits back without commands', async () => {
  const { session, deliver, store, storage } = setup();
  session.handleMessage(request);
  await settle();
  expect(deliver).toHaveBeenCalledTimes(1);
  expect(deliver.mock.lastCall?.[0].state.deviceStates['living-light']).toMatchObject({ on: true, level: 70 });
  session.handleMessage(patch(1, false));
  await settle();
  expect(deliver).toHaveBeenCalledTimes(2);
  expect(store.getState().devices[0]).toMatchObject({ id: 'd2', isOn: false, brightness: 35 });
  expect(deliver.mock.lastCall?.[0].acknowledgedRequestId).toBe(1);
  expect(storage.setItem).toHaveBeenCalled();
  session.dispose();
});

test('suspended Home coalesces passive writes while live controls and acknowledgements stay current', async () => {
  const { session, deliver, store, persistence } = setup();
  const controls = jest.fn();
  const active = new SimulationSession(controls, jest.fn(), { store, persistence, mode: 'demo' });
  session.handleMessage(request);
  active.handleMessage(request);
  await settle();
  session.setPresentationSuspended(true);
  deliver.mockClear();
  controls.mockClear();
  for (let level = 1; level <= 20; level++) {
    const current = persistence.getSnapshot('demo')!;
    persistence.save('demo', { ...current, deviceStates: { ...current.deviceStates,
      'living-light': { ...current.deviceStates['living-light'], level },
    } });
  }
  expect(controls).toHaveBeenCalledTimes(20);
  expect(deliver).not.toHaveBeenCalled();
  session.setPresentationSuspended(false);
  expect(deliver).toHaveBeenCalledTimes(1);
  expect(deliver.mock.lastCall?.[0].state.deviceStates['living-light'].level).toBe(20);
  session.setPresentationSuspended(true);
  store.setState({ devices: [{ ...store.getState().devices[0], brightness: 44 }] });
  expect(deliver).toHaveBeenCalledTimes(1);
  session.handleMessage(patch(1, false));
  await settle();
  expect(deliver.mock.lastCall?.[0].acknowledgedRequestId).toBe(1);
  expect(controls.mock.lastCall?.[0].state.deviceStates['living-light'].on).toBe(false);
  session.setPresentationSuspended(false);
  expect(deliver).toHaveBeenCalledTimes(2);
  active.dispose();
  session.dispose();
});

/** Start a signed-in host with a light, monitor, restricted entry, and non-simulated light. */
async function openMemberRoutineSession() {
  const { session, deliver, store, persistence } = setup({
    accountUserId: 'member', authenticatedUserId: 'member', activeMemberId: 'member', membershipReady: true,
    accountHomeId: 'home', activeHomeId: 'home', authTaskBlockingHome: false, memberPermissionOverrides: [],
    household: [{ id: 'member', name: 'Household member', role: 'Member', status: 'home' }],
    realtime: { enabled: true, useMqtt: false, wsUrl: '' },
    rooms: ROOMS.map(({ id, name }) => ({ id: `registry-${id}`, modelRoomId: id, name })),
    devices: AUTHORED_DEVICES.filter(({ id }) => ['living-light', 'family-smoke', 'entry-door', 'master-light'].includes(id))
      .map(({ id, name, kind, roomId }) => ({ id: `registry-${id}`, modelDeviceId: id, roomId: `registry-${roomId}`,
        name, kind, isOn: false, simulationOnly: id !== 'master-light' })),
  }, 'development');
  /** Exercise the same envelope parser that receives snapshots inside the embedded scene. */
  const latest = () => parseSimulationSnapshotMessage(deliver.mock.lastCall?.[0])?.access;
  /** Sort a copy because access metadata makes no ordering guarantee. */
  const grants = () => latest()?.routineDeviceIds?.slice().sort();
  session.handleMessage(request);
  await settle();
  expect(grants()).toEqual(['family-smoke', 'living-light']);
  expect(JSON.stringify(deliver.mock.lastCall?.[0])).not.toContain('registry-');
  return { session, store, persistence, latest, grants };
}

test('signed-in snapshots grant routines by model ID only and refresh on access and transport changes', async () => {
  const { session, store, latest, grants } = await openMemberRoutineSession();
  const allowed = grants();
  store.setState({ memberPermissionOverrides: [{ memberId: 'member', permission: 'automation.manage', allowed: false }] });
  expect(grants()).toEqual([]);
  expect(latest()?.controllableDeviceIds).toContain('living-light');
  store.setState({ memberPermissionOverrides: [] });
  expect(grants()).toEqual(allowed);
  store.setState({ authTaskBlockingHome: true });
  expect(grants()).toEqual([]);
  store.setState({ authTaskBlockingHome: false });
  expect(grants()).toEqual(allowed);
  const realtime = store.getState().realtime;
  store.setState({ realtime: { ...realtime, wsUrl: 'wss://transport.example' } });
  expect(grants()).toEqual([]);
  store.setState({ realtime });
  expect(grants()).toEqual(allowed);
  session.dispose();
});

test('the host suppresses signed-in routine grants during shared verification, conflicts and outages', async () => {
  const { session, persistence, store, grants } = await openMemberRoutineSession();
  const allowed = grants();
  const scope = modelSimulationScope(store.getState(), false);
  const detach = persistence.attachRemote(scope, { transact: jest.fn(), canAdvance: () => true });
  expect(grants()).toEqual([]);
  persistence.setRemoteStatus(scope, 'shared');
  expect(grants()).toEqual(allowed);
  persistence.setRemoteStatus(scope, 'conflict');
  expect(grants()).toEqual([]);
  persistence.setRemoteStatus(scope, 'shared');
  expect(grants()).toEqual(allowed);
  detach();
  expect(grants()).toEqual([]);
  session.dispose();
});

test('never queues pre-hydration edits against the default simulation', async () => {
  const { session, storage, store } = setup();
  session.handleMessage(request);
  session.handleMessage(patch(1, false));
  await settle();
  expect(storage.setItem).not.toHaveBeenCalled();
  expect(store.getState().devices[0].isOn).toBe(true);
  session.dispose();
});

test.each(['demo', 'production'] as const)('a Preview 116 saved home becomes navigable in %s without losing its settings', async (mode) => {
  const account: Partial<HomeState> = mode === 'production' ? {
    accountUserId: 'owner', authenticatedUserId: 'owner', accountHomeId: 'home', activeHomeId: 'home', membershipReady: true,
    rooms: ROOMS.map((room) => ({ id: room.id, modelRoomId: room.id, name: room.name })),
    devices: AUTHORED_DEVICES.map((device) => ({ id: device.id, modelDeviceId: device.id, roomId: device.roomId,
      name: device.name, kind: device.kind, isOn: false, simulationOnly: true })),
  } : {};
  const { session, deliver, status, storage } = setup(account, mode);
  const legacy = createDefaultSimulationSnapshot();
  const lowerRooms = new Set(ROOMS.filter((room) => room.floor === 'lower').map((room) => room.id));
  for (const device of AUTHORED_DEVICES) if (lowerRooms.has(device.roomId)) delete legacy.deviceStates[device.id];
  for (const id of ADDED_CAMERA_IDS) delete legacy.deviceStates[id];
  delete legacy.deviceStates['side-gate'];
  for (const id of BEDROOM_TREATMENT_IDS) delete legacy.deviceStates[id];
  for (const door of ROOM_DOORS) delete legacy.deviceStates[door.id];
  legacy.deviceStates['master-blinds'] = { on: true, level: 73 };
  expect(Object.keys(legacy.deviceStates)).toHaveLength(92);
  storage.getItem.mockResolvedValue(JSON.stringify({ ...request, type: 'snapshot', state: legacy }));
  session.handleMessage(request);
  await settle();
  expect(session.canNavigate()).toBe(true);
  expect(status).not.toHaveBeenCalledWith('corrupt');
  const delivered = deliver.mock.lastCall?.[0];
  expect(delivered.access.fullHome).toBe(true);
  expect(delivered.state.deviceStates['master-blinds']).toEqual(legacy.deviceStates['master-blinds']);
  for (const door of ROOM_DOORS) expect(delivered.state.deviceStates[door.id]).toEqual({ on: false, level: 0 });
  expect(storage.setItem).not.toHaveBeenCalled();
  session.dispose();
});

test.each(['remount', 'another surface'])('recovers an unread saved simulation through %s without accepting default edits', async (recovery) => {
  const { session, deliver, status, storage, persistence, store } = setup();
  storage.getItem.mockRejectedValueOnce(new Error('Temporarily unavailable'));
  session.handleMessage(request);
  await settle();
  expect(status).toHaveBeenLastCalledWith('load-error');
  expect(session.canNavigate()).toBe(false);
  expect(deliver).not.toHaveBeenCalled();
  session.handleMessage(patch(1, false));
  await settle();
  expect(storage.setItem).not.toHaveBeenCalled();
  const saved = createDefaultSimulationSnapshot();
  saved.deviceStates['master-blinds'] = { on: true, level: 73 };
  storage.getItem.mockResolvedValue(JSON.stringify({ channel: 'vantahome-simulation', version: 1, type: 'snapshot', state: saved }));
  if (recovery === 'remount') session.dispose();
  const reopenedDeliver = jest.fn();
  const reopened = new SimulationSession(reopenedDeliver, jest.fn(), { store, persistence, mode: 'demo' });
  reopened.handleMessage(request);
  await settle();
  expect(reopened.canNavigate()).toBe(true);
  expect(reopenedDeliver.mock.lastCall?.[0].state.deviceStates['master-blinds'].level).toBe(73);
  if (recovery === 'another surface') {
    expect(session.canNavigate()).toBe(true);
    expect(deliver.mock.lastCall?.[0].state.deviceStates['master-blinds'].level).toBe(73);
  }
  expect(storage.setItem).not.toHaveBeenCalled();
  session.dispose();
  reopened.dispose();
});

test('a recovered baseline also restores a scene catalog requested before the read failed', async () => {
  const { session, store, persistence, storage } = setup();
  session.dispose();
  storage.getItem.mockRejectedValueOnce(new Error('Temporarily unavailable'));
  const deliverCatalog = jest.fn();
  const waiting = new SimulationSession(jest.fn(), jest.fn(), { store, persistence, mode: 'demo', onSceneCatalog: deliverCatalog });
  waiting.handleMessage({ channel: 'vantahome-scene-catalog', version: 1, type: 'request' });
  await settle();
  expect(deliverCatalog).not.toHaveBeenCalled();
  await persistence.load('demo');
  expect(deliverCatalog).toHaveBeenCalled();
  waiting.dispose();
});

test('dashboard updates reach an open scene and survive leaving and reopening', async () => {
  const { session, deliver, store, persistence } = setup();
  session.handleMessage(request);
  await settle();
  store.setState({ devices: [{ ...store.getState().devices[0], isOn: false, brightness: 22 }] });
  expect(deliver.mock.lastCall?.[0].state.deviceStates['living-light']).toMatchObject({ on: false, level: 22 });
  session.handleMessage({ ...request, type: 'patch', requestId: 1, base: { deviceStates: { 'master-blinds': createDefaultSimulationSnapshot().deviceStates['master-blinds'] }, motionDisabled: false }, changes: { deviceStates: { 'master-blinds': { on: true, level: 64 } }, motionDisabled: true } });
  await settle();
  session.dispose();
  const reopenedDeliver = jest.fn();
  const reopened = new SimulationSession(reopenedDeliver, jest.fn(), { store, persistence, mode: 'demo' });
  reopened.handleMessage(request);
  await settle();
  expect(reopenedDeliver.mock.lastCall?.[0].state.deviceStates['master-blinds'].level).toBe(64);
  expect(reopenedDeliver.mock.lastCall?.[0].state.motionDisabled).toBe(true);
  reopened.dispose();
});

test.each(['master-blinds', 'entry-gate', 'entry-door'])('native power routines move %s and retain the normalized position', async (id) => {
  const kind = id === 'master-blinds' ? 'blinds' : id === 'entry-gate' ? 'gate' : 'door';
  const { session, deliver, store } = setup({ devices: [{ id, kind, name: 'Positioned device', roomId: 'master', isOn: false, openPercent: 0 }] });
  session.handleMessage(request);
  await settle();
  store.setState({ devices: [{ ...store.getState().devices[0], isOn: true }] });
  expect(deliver.mock.lastCall?.[0].state.deviceStates[id]).toMatchObject({ on: true, level: 100 });
  expect(store.getState().devices[0]).toMatchObject({ isOn: true, openPercent: 100 });
  store.setState({ devices: [{ ...store.getState().devices[0], isOn: false }] });
  if (kind === 'gate') {
    expect(deliver.mock.lastCall?.[0].state.deviceStates[id]).toMatchObject({ level: 100, settings: { gatePhase: 'closing' } });
    expect(store.getState().devices[0]).toMatchObject({ isOn: true, openPercent: 100 });
    for (let second = 0; second < 4; second += 1) {
      const states = deliver.mock.lastCall![0].state.deviceStates;
      session.handleMessage({ channel: 'vantahome-simulation', version: 1, type: 'patch', requestId: second + 1, base: { deviceStates: states }, changes: { deviceStates: advanceSafetySimulation(states, 1) } });
      await settle();
    }
  }
  expect(deliver.mock.lastCall?.[0].state.deviceStates[id]).toMatchObject({ on: false, level: 0 });
  expect(store.getState().devices[0]).toMatchObject({ isOn: false, openPercent: 0 });
  store.setState({ devices: [{ ...store.getState().devices[0], isOn: true, openPercent: 40 }] });
  expect(deliver.mock.lastCall?.[0].state.deviceStates[id]).toMatchObject({ on: true, level: 40 });
  session.dispose();
});

test.each([
  { accountUserId: 'account' }, { authenticatedUserId: 'account' },
  { accountHomeId: 'house' }, { activeHomeId: 'house' },
  { realtime: { enabled: true, useMqtt: false, wsUrl: '' } },
  { realtime: { enabled: false, useMqtt: true, wsUrl: '' } },
  { activeMemberId: 'someone-else' },
])('isolates household, transport, and member contexts %#', async (overrides) => {
  const { session, store, deliver } = setup(overrides);
  expect(canShareDemoDevices(store.getState(), 'demo')).toBe(false);
  session.handleMessage(request);
  await settle();
  expect(deliver.mock.lastCall?.[0].access.deviceIds).toEqual([]);
  expect(deliver.mock.lastCall?.[0].state.deviceStates['living-light']).toEqual({ on: false, level: 0 });
  session.handleMessage(patch(1, false));
  await settle();
  expect(store.getState().devices[0].isOn).toBe(true);
  session.dispose();
});

test('production never projects simulated patches into real device state', async () => {
  const { session, store } = setup({}, 'production');
  session.handleMessage(request);
  session.handleMessage(patch(1, false));
  await settle();
  expect(store.getState().devices[0].isOn).toBe(true);
  session.dispose();
});

test('invalidates synchronously on account change and discards late messages', async () => {
  const { session, store, status, deliver } = setup();
  session.handleMessage(request);
  await settle();
  const count = deliver.mock.calls.length;
  store.setState({ authenticatedUserId: 'new-user' });
  session.handleMessage(patch(1, false));
  await settle();
  expect(status).toHaveBeenLastCalledWith('disconnected');
  expect(deliver).toHaveBeenCalledTimes(count + 1);
  expect(deliver.mock.lastCall?.[0].access.roomIds).toEqual([]);
  expect(store.getState().devices[0].isOn).toBe(true);
});

test('rejects invalid messages, pre-handshake edits and replayed patches', async () => {
  const { session, store, deliver } = setup();
  expect(session.handleMessage({ ...patch(1, false), token: 'unexpected' })).toBe(false);
  expect(session.handleMessage({ ...patch(1, false), changes: { deviceStates: { d2: { on: false, level: 35 } } } })).toBe(false);
  session.handleMessage(patch(1, false));
  await settle();
  expect(store.getState().devices[0].isOn).toBe(true);
  session.handleMessage(request);
  session.handleMessage(patch(2, false));
  session.handleMessage(patch(1, true));
  await settle();
  expect(store.getState().devices[0].isOn).toBe(false);
  expect(deliver.mock.lastCall?.[0].acknowledgedRequestId).toBe(2);
  session.dispose();
});

test('native response encoding treats script-like strings as literal data', () => {
  const state = createDefaultSimulationSnapshot();
  state.deviceStates['living-light'].settings = { color: '</script>\u2028\u2029' };
  const script = nativeSimulationSnapshotScript({ ...request, type: 'snapshot', version: 1, channel: 'vantahome-simulation', state });
  expect(script).not.toContain('</script>');
  expect(script).toContain('\\u003c/script>\\u2028\\u2029');
  expect(script).toContain("CustomEvent('vantahome-simulation'");
});

test('a renderer delivery failure cannot break dashboard edits or strand an active bridge', async () => {
  const { session, store, status, deliver } = setup();
  session.handleMessage(request);
  await settle();
  deliver.mockImplementation(() => { throw new Error('Renderer terminated'); });
  expect(() => store.setState({ devices: [{ ...store.getState().devices[0], brightness: 42 }] })).not.toThrow();
  expect(status).toHaveBeenLastCalledWith('disconnected');
  session.handleMessage(patch(1, false));
  await settle();
  expect(store.getState().devices[0]).toMatchObject({ isOn: true, brightness: 42 });
});

test('shares every scene device across open native and WebView sessions without losing concurrent edits', async () => {
  const { session, deliver, store, persistence } = setup();
  const voiceDeliver = jest.fn();
  const voice = new SimulationSession(voiceDeliver, jest.fn(), { store, persistence, mode: 'demo' });
  session.handleMessage(request);
  voice.handleMessage(request);
  await settle();
  const initial = deliver.mock.lastCall![0].state;
  session.handleMessage({ ...request, type: 'patch', requestId: 1, base: { deviceStates: { 'bedroom-4-bedside-right': initial.deviceStates['bedroom-4-bedside-right'] } }, changes: { deviceStates: {
    'bedroom-4-bedside-right': { ...initial.deviceStates['bedroom-4-bedside-right'], level: 31 },
  } } });
  voice.handleMessage({ ...request, type: 'patch', requestId: 1, base: { deviceStates: { 'bedroom-4-bedside-right': initial.deviceStates['bedroom-4-bedside-right'], 'bath-7-fan': initial.deviceStates['bath-7-fan'] } }, changes: { deviceStates: {
    'bedroom-4-bedside-right': { ...initial.deviceStates['bedroom-4-bedside-right'], settings: { color: '#A0E9FF' } },
    'bath-7-fan': { ...initial.deviceStates['bath-7-fan'], on: false },
  } } });
  await settle();
  for (const receive of [deliver, voiceDeliver]) {
    expect(receive.mock.lastCall![0].state.deviceStates['bedroom-4-bedside-right']).toMatchObject({ level: 31, settings: { color: '#A0E9FF' } });
    expect(receive.mock.lastCall![0].state.deviceStates['bath-7-fan'].on).toBe(false);
  }
  expect((await persistence.load('demo')).deviceStates['bedroom-4-bedside-right']).toMatchObject({ level: 31, settings: { color: '#A0E9FF' } });
  session.dispose(); voice.dispose();
});

test('scope changes disconnect every subscribed surface before a different account can receive updates', async () => {
  const { session, store, persistence } = setup();
  const voiceDeliver = jest.fn(); const voiceStatus = jest.fn();
  const voice = new SimulationSession(voiceDeliver, voiceStatus, { store, persistence, mode: 'demo' });
  session.handleMessage(request); voice.handleMessage(request); await settle();
  const count = voiceDeliver.mock.calls.length;
  store.setState({ authenticatedUserId: 'other-account' });
  persistence.save('demo', { ...createDefaultSimulationSnapshot(), motionDisabled: true });
  await settle();
  expect(voiceStatus).toHaveBeenLastCalledWith('disconnected');
  expect(voiceDeliver).toHaveBeenCalledTimes(count + 1);
  expect(voiceDeliver.mock.lastCall?.[0].access.roomIds).toEqual([]);
  voice.dispose();
});

test('energy start normalizes forged counters, shares one canonical runtime, and pause retains requested controls', async () => {
  const { session, deliver, persistence, store } = setup();
  session.handleMessage(request);
  await settle();
  const before = deliver.mock.lastCall![0].state;
  const seed = createEnergyRuntime(before.deviceStates);
  session.handleMessage({ ...request, type: 'patch', requestId: 1, base: { energy: null, lightingMode: before.lightingMode },
    changes: { lightingMode: 'day', energy: { ...seed, elapsedSeconds: 100, solarKwh: 100, enabled: true } } });
  await settle();
  expect(persistence.getSnapshot('demo')?.energy).toEqual({ ...seed, enabled: true });
  const secondDeliver = jest.fn();
  const second = new SimulationSession(secondDeliver, jest.fn(), { store, persistence, mode: 'demo' });
  second.handleMessage(request);
  await settle();
  session.advanceEnergy(5);
  await settle();
  const advanced = persistence.getSnapshot('demo')!;
  expect(advanced.energy?.elapsedSeconds).toBe(5);
  expect(secondDeliver.mock.lastCall![0].state.energy).toEqual(advanced.energy);
  expect(deliver.mock.lastCall![0].state.energy).toEqual(advanced.energy);
  expect(advanced.deviceStates).toEqual(before.deviceStates);
  session.handleMessage({ ...request, type: 'patch', requestId: 2, base: { energy: seed },
    changes: { energy: { ...seed, enabled: false } } });
  await settle();
  session.advanceEnergy(5);
  await settle();
  expect(persistence.getSnapshot('demo')?.energy).toEqual({ ...advanced.energy, enabled: false });
  session.dispose(); second.dispose();
});

test('room-only access cannot start or forge an energy model', async () => {
  const { session, persistence, store, deliver } = setup({
    household: [{ id: 'guest', name: 'Guest', role: 'Guest', status: 'home', avatarColor: '#000000' }], activeMemberId: 'guest',
    rooms: [{ id: 'utility', name: 'Energy pavilion' }], roomMembers: [{ memberId: 'guest', roomIds: ['utility'] }],
    devices: (['energy', 'solar', 'battery', 'generator'] as const).map((kind) => ({ id: `utility-${kind}`, kind, name: kind, roomId: 'utility', isOn: true })),
  });
  session.handleMessage(request);
  await settle();
  const seed = createEnergyRuntime(createDefaultSimulationSnapshot().deviceStates);
  session.handleMessage({ ...request, type: 'patch', requestId: 1, base: { energy: null }, changes: { energy: seed } });
  await settle();
  expect(deliver.mock.lastCall![0].access).toMatchObject({ fullHome: false, roomIds: ['utility'] });
  expect(deliver.mock.lastCall![0].access.deviceIds).toHaveLength(4);
  expect(persistence.getSnapshot(modelSimulationScope(store.getState(), false))!.energy).toBeUndefined();
  session.dispose();
});

test('attaching shared authority freezes energy and blocks start, without sending an energy transaction', async () => {
  const { session, deliver, persistence } = setup();
  session.handleMessage(request);
  await settle();
  const baseline = persistence.getSnapshot('demo')!;
  const energy = createEnergyRuntime(baseline.deviceStates);
  persistence.save('demo', { ...baseline, energy });
  const adapter = { transact: jest.fn(), canAdvance: () => true };
  const detach = persistence.attachRemote('demo', adapter);
  persistence.setRemoteStatus('demo', 'shared');
  session.advanceEnergy(5);
  session.handleMessage({ ...request, type: 'patch', requestId: 1, base: { energy }, changes: { energy: { ...energy, enabled: false } } });
  await settle();
  expect(persistence.getSnapshot('demo')?.energy).toEqual(energy);
  expect(adapter.transact).not.toHaveBeenCalled();
  expect(deliver.mock.lastCall![0].state.energyMode).toBe('shared-paused');
  expect(deliver.mock.lastCall![0].state.powerPausedDeviceIds).toEqual([]);
  detach(); session.dispose();
});


test('the host updates property night across tabs without replaying background energy', async () => {
  const { session, persistence, deliver } = setup();
  const now = jest.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-11-27T06:00:00Z'));
  try {
    session.handleMessage(request); await settle();
    const initial = persistence.getSnapshot('demo')!;
    persistence.save('demo', { ...initial, energy: createEnergyRuntime(initial.deviceStates) });
    session.advanceEnergy(5); await settle();
    expect(deliver.mock.lastCall![0].state.night).toBe(true);
    expect(deliver.mock.lastCall![0].state.energy.solarKwh).toBe(0);
    now.mockReturnValue(Date.parse('2026-11-27T17:00:00Z'));
    session.advanceEnergy(5); await settle();
    const next = deliver.mock.lastCall![0].state;
    expect(next.night).toBe(false);
    expect(next.energy.elapsedSeconds).toBe(10);
    expect(next.energy.solarKwh).toBeGreaterThan(0);
    session.setEnergyLocation(null); session.advanceEnergy(5); await settle();
    expect(deliver.mock.lastCall![0].state.energyMode).toBe('location-paused');
    expect(persistence.getSnapshot('demo')!.energy?.elapsedSeconds).toBe(10);
  } finally { now.mockRestore(); session.dispose(); }
});

test('Lab admits only the offline demo owner without account or transport bindings', () => {
  const state = setup().store.getState();
  expect(canShareDemoDevices(state, 'demo')).toBe(true);
  for (const mode of ['development', 'alpha', 'production'] as const) {
    expect(canShareDemoDevices(state, mode)).toBe(false);
  }
  for (const key of ['accountUserId', 'authenticatedUserId', 'accountHomeId', 'activeHomeId'] as const) {
    expect(canShareDemoDevices({ ...state, [key]: 'signed-in' }, 'demo')).toBe(false);
  }
  for (const key of ['enabled', 'useMqtt'] as const) {
    expect(canShareDemoDevices({ ...state, realtime: { ...state.realtime, [key]: true } }, 'demo')).toBe(false);
  }
  for (const role of ['Admin', 'Member', 'Guest', 'Tenant'] as const) {
    expect(canShareDemoDevices({ ...state, household: [{ ...state.household[0], role }] }, 'demo')).toBe(false);
  }
});
