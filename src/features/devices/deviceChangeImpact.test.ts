import type { AutomationFlow, AutomationRule, Scene } from '../../store/useHomeStore';
import type { RoutineDraft } from '../../store/routineModel';
import {
  analyzeDeviceChange,
  pauseInvalidRoutines,
  getRoutineDependencyHealth,
  getSceneDependencyHealth,
  type DeviceChangeDirectory,
} from './deviceChangeImpact';

/** A fresh registry ensures previews cannot accidentally rely on another test's edits. */
function directory(): DeviceChangeDirectory {
  return {
    rooms: [{ id: 'living', name: 'Living room' }, { id: 'bedroom', name: 'Bedroom' }],
    devices: [
      { id: 'lamp', name: 'Pendant', roomId: 'living', kind: 'light', isOn: false },
      { id: 'bedside', name: 'Bedside', roomId: 'bedroom', kind: 'light', isOn: false },
    ],
    scenes: [
      { id: 'evening', name: 'Evening', roomId: 'living', actions: [{ type: 'toggle', deviceId: 'lamp', on: true }] },
      { id: 'night', name: 'Good night', scope: 'home', roomId: '', actions: [
        { type: 'patch', deviceId: 'lamp', patch: { isOn: false } },
        { type: 'toggle', deviceId: 'bedside', on: false },
      ] },
    ],
    rules: [], flows: [],
    household: [{ id: 'owner', name: 'Owner', role: 'Owner', status: 'home' }],
  };
}

/** A meaningful routine can be varied without filling unrelated scheduling details. */
function flow(id: string, overrides: Partial<AutomationFlow> = {}): AutomationFlow {
  return { id, name: id, enabled: true,
    triggers: [{ type: 'time', hour: 20, minute: 0 }], conditions: [],
    actions: [{ type: 'notify', message: 'Evening' }], ...overrides };
}

/** A legacy rule exercises schedule normalization and preserved promoted identities. */
function rule(id: string): AutomationRule {
  return { id, name: id, enabled: true, trigger: { type: 'time', hour: 20, minute: 0 },
    action: { type: 'toggle', deviceId: 'lamp', on: true } };
}

/** Freeze nested data to catch even temporary mutations while deriving a preview. */
function freezeDeep(value: unknown): void {
  if (value === null || typeof value !== 'object' || Object.isFrozen(value)) return;
  Object.freeze(value);
  Object.values(value).forEach(freezeDeep);
}

test('legacy room scenes and whole-home scenes start valid without expanding their scope', () => {
  const home = directory();
  expect(home.scenes.map((scene) => getSceneDependencyHealth(scene, home))).toEqual([
    { needsReview: false, missingDeviceIds: [], outsideRoomDeviceIds: [], missingRoomId: null, hasActions: true },
    { needsReview: false, missingDeviceIds: [], outsideRoomDeviceIds: [], missingRoomId: null, hasActions: true },
  ]);
});

test('scene health distinguishes deleted devices, deleted rooms and devices moved outside the original room', () => {
  const home = directory();
  const scene: Scene = { ...home.scenes[0], actions: [
    { type: 'toggle', deviceId: 'removed' }, { type: 'toggle', deviceId: 'removed' },
    { type: 'toggle', deviceId: 'bedside' },
  ] };
  expect(getSceneDependencyHealth(scene, home)).toEqual({
    needsReview: true, missingDeviceIds: ['removed'], outsideRoomDeviceIds: ['bedside'],
    missingRoomId: null, hasActions: true,
  });
  expect(getSceneDependencyHealth({ ...scene, roomId: 'old-room' }, home).missingRoomId).toBe('old-room');
  expect(getSceneDependencyHealth({ ...scene, scope: 'home' }, home).outsideRoomDeviceIds).toEqual([]);
  expect(getSceneDependencyHealth({ ...home.scenes[0], actions: [] }, home)).toMatchObject({
    needsReview: true, hasActions: false,
  });
});

test('a room move reviews every dependency but only invalidates room-scoped scene behavior', () => {
  const home = directory();
  home.rules = [rule('evening timer')];
  home.flows = [
    flow('room trigger', { triggers: [{ type: 'scene', sceneId: 'evening' }] }),
    flow('home action', { actions: [{ type: 'run-scene', sceneId: 'night' }] }),
  ];
  const impact = analyzeDeviceChange(home, { deviceId: 'lamp', nextRoomId: 'bedroom' });
  expect(impact.scenes.map(({ id, after }) => [id, after.needsReview, after.outsideRoomDeviceIds])).toEqual([
    ['evening', true, ['lamp']], ['night', false, []],
  ]);
  expect(impact.routines.map(({ id, direct, sceneIds, after }) => [id, direct, sceneIds, after.needsReview])).toEqual([
    ['flow:home%20action', false, ['night'], false],
    ['flow:room%20trigger', false, ['evening'], true],
    ['rule:evening%20timer', true, [], false],
  ]);
  expect(impact.routines.find(({ id }) => id === 'flow:room%20trigger')?.after.invalidSceneIds).toEqual(['evening']);
});

test('removal finds direct triggers, conditions and actions plus scene actions and scene triggers', () => {
  const home = directory();
  home.rules = [rule('scheduled')];
  home.flows = [
    flow('trigger', { triggers: [{ type: 'device', deviceId: 'lamp', state: 'on' }] }),
    flow('condition', { conditions: [{ type: 'device', deviceId: 'lamp', state: 'on' }] }),
    flow('action', { actions: [{ type: 'set-brightness', deviceId: 'lamp', brightness: 20 }] }),
    flow('scene trigger', { triggers: [{ type: 'scene', sceneId: 'evening' }] }),
    flow('scene action', { actions: [{ type: 'run-scene', sceneId: 'night' }] }),
    flow('both', { triggers: [{ type: 'scene', sceneId: 'evening' }], actions: [
      { type: 'run-scene', sceneId: 'evening' }, { type: 'toggle', deviceId: 'lamp', on: false },
    ] }),
    flow('unrelated', { actions: [{ type: 'toggle', deviceId: 'bedside', on: true }] }),
  ];
  const impact = analyzeDeviceChange(home, { deviceId: 'lamp', nextRoomId: null });
  expect(impact.scenes.every(({ after }) => after.needsReview && after.missingDeviceIds.includes('lamp'))).toBe(true);
  expect(impact.routines.map(({ id }) => id)).toEqual([
    'flow:action', 'flow:both', 'flow:condition', 'flow:scene%20action', 'flow:scene%20trigger', 'flow:trigger', 'rule:scheduled',
  ]);
  expect(impact.routines.every(({ before, after }) => !before.needsReview && after.needsReview)).toBe(true);
  expect(impact.routines.find(({ id }) => id === 'flow:both')).toMatchObject({
    direct: true, sceneIds: ['evening'], after: { missingDeviceIds: ['lamp'], invalidSceneIds: ['evening'] },
  });
});

test('routine health reports missing members and scenes separately from existing invalid scenes', () => {
  const home = directory();
  home.scenes[0] = { ...home.scenes[0], actions: [{ type: 'toggle', deviceId: 'gone' }] };
  const routine: RoutineDraft = flow('broken', {
    triggers: [
      { type: 'presence', memberId: 'former-member', status: 'home' },
      { type: 'scene', sceneId: 'missing-scene' }, { type: 'scene', sceneId: 'evening' },
      { type: 'device', deviceId: 'z-deleted', state: 'on' },
    ],
    conditions: [{ type: 'device', deviceId: 'a-deleted', state: 'off' }],
    actions: [
      { type: 'run-scene', sceneId: 'missing-scene' }, { type: 'run-scene', sceneId: 'evening' },
      { type: 'toggle', deviceId: 'z-deleted', on: false },
    ],
  });
  expect(getRoutineDependencyHealth(routine, home)).toEqual({
    needsReview: true, missingDeviceIds: ['a-deleted', 'z-deleted'], missingSceneIds: ['missing-scene'],
    invalidSceneIds: ['evening'], missingMemberIds: ['former-member'], hasTriggers: true, hasActions: true,
  });
  expect(getRoutineDependencyHealth(flow('empty', { triggers: [], actions: [] }), home)).toMatchObject({
    needsReview: true, hasTriggers: false, hasActions: false,
  });
  expect(getRoutineDependencyHealth(flow('presence', {
    triggers: [{ type: 'presence', memberId: 'owner', status: 'home' }],
  }), home).needsReview).toBe(false);
});

test('routine identities separate rule/flow collisions and preserve one promoted legacy schedule', () => {
  const home = directory();
  home.rules = [rule('shared'), rule('upgraded')];
  home.flows = [
    flow('shared', { actions: [{ type: 'toggle', deviceId: 'lamp', on: true }] }),
    flow('replacement', { legacyRuleId: 'upgraded', actions: [{ type: 'run-scene', sceneId: 'evening' }] }),
  ];
  const impact = analyzeDeviceChange(home, { deviceId: 'lamp', nextRoomId: null });
  expect(impact.routines.map(({ id, source }) => [id, source])).toEqual([
    ['flow:shared', { kind: 'flow', id: 'shared' }],
    ['rule:shared', { kind: 'rule', id: 'shared' }],
    ['rule:upgraded', { kind: 'flow', id: 'replacement' }],
  ]);
});

test('moving a device back into its original room repairs scope without changing saved definitions', () => {
  const home = directory();
  home.devices[0] = { ...home.devices[0], roomId: 'bedroom' };
  home.flows = [flow('indirect', { actions: [{ type: 'run-scene', sceneId: 'evening' }] })];
  const original = JSON.stringify(home);
  freezeDeep(home);
  const impact = analyzeDeviceChange(home, { deviceId: 'lamp', nextRoomId: 'living' });
  expect(impact.scenes[0]).toMatchObject({ id: 'evening', before: { needsReview: true }, after: { needsReview: false } });
  expect(impact.routines[0]).toMatchObject({ before: { needsReview: true }, after: { needsReview: false } });
  expect(JSON.stringify(home)).toBe(original);
  expect(JSON.parse(JSON.stringify(impact))).toEqual(impact);
});

test('unknown devices and unchanged room assignments cannot produce a misleading impact', () => {
  const home = directory();
  expect(analyzeDeviceChange(home, { deviceId: 'missing', nextRoomId: null })).toEqual({ scenes: [], routines: [] });
  expect(analyzeDeviceChange(home, { deviceId: 'lamp', nextRoomId: 'living' })).toEqual({ scenes: [], routines: [] });
});

test('impact order is stable when the incoming registry order changes', () => {
  const home = directory();
  home.flows = [flow('z', { actions: [{ type: 'run-scene', sceneId: 'night' }] }),
    flow('a', { actions: [{ type: 'run-scene', sceneId: 'evening' }] })];
  const change = { deviceId: 'lamp', nextRoomId: null };
  expect(analyzeDeviceChange({ ...home, scenes: [...home.scenes].reverse(), flows: [...home.flows].reverse() }, change))
    .toEqual(analyzeDeviceChange(home, change));
});


test('pauses invalid legacy and flow definitions without changing healthy records or restoring repaired routines automatically', () => {
  const home = directory();
  const healthy = flow('healthy', { actions: [{ type: 'toggle', deviceId: 'bedside', on: true }] });
  home.rules = [rule('missing lamp')];
  home.flows = [healthy, flow('broken scene', { actions: [{ type: 'run-scene', sceneId: 'evening' }] })];
  const changed = { ...home, devices: home.devices.filter((device) => device.id !== 'lamp') };
  freezeDeep(changed);
  const paused = pauseInvalidRoutines(changed);
  expect(paused.rules[0]).toEqual({ ...home.rules[0], enabled: false });
  expect(paused.flows[0]).toBe(healthy);
  expect(paused.flows[1]).toEqual({ ...home.flows[1], enabled: false });
  const repaired = pauseInvalidRoutines({ ...home, ...paused });
  expect(repaired.rules).toBe(paused.rules);
  expect(repaired.flows).toBe(paused.flows);
  expect(repaired.flows[1].enabled).toBe(false);
});

test('healthy collections retain their array identities during a registry refresh', () => {
  const home = directory();
  home.rules = [rule('healthy')];
  home.flows = [flow('healthy', { actions: [{ type: 'run-scene', sceneId: 'evening' }] })];
  const unchanged = pauseInvalidRoutines(home);
  expect(unchanged.rules).toBe(home.rules);
  expect(unchanged.flows).toBe(home.flows);
});
