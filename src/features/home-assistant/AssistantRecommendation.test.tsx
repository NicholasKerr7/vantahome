import React from 'react';
import { act, fireEvent, render } from '@testing-library/react-native';
import { MAX_CONCIERGE_CONTEXT_AGE_MS } from '../../../shared/home-concierge/contract';
import { createDefaultSimulationSnapshot } from '../../../packages/home-scene/src/simulationBridgeProtocol';
import Pressable from '../../components/Pressable';
import { useHomeStore, type HomeState, type Scene } from '../../store/useHomeStore';
import { virtualSceneHome } from '../scenes/sceneTestFixtures';
import { resolveModelSceneAccess } from '../three-d-home/modelSceneAccess';
import { buildAssistantContext } from './assistantContext';
import { assistantRecommendations, routineQuestion } from './assistantRecommendations';
import { AssistantRecommendation } from './AssistantRecommendation';

jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));

const initial = useHomeStore.getState();
const living = 'registry-room:living';
const scene: Scene = {
  id: 'private-scene', name: 'My private evening', roomId: living,
  actions: [{ type: 'patch', deviceId: 'registry-device:living-light', patch: { brightness: 27 } }],
};

/** Use the same authorized directory and saved snapshot as Ask, independently of registry defaults. */
function contextFor(home: HomeState, roomId: string | null = living) {
  const state = createDefaultSimulationSnapshot();
  state.deviceStates['living-light'] = { on: true, level: 83 };
  state.deviceStates['living-speaker'] = { on: true, level: 31, settings: { volume: 71 } };
  state.deviceStates['master-ac'] = { on: true, level: 50, settings: { tempC: 20 } };
  return buildAssistantContext(home, { ready: true, status: 'saved', access: resolveModelSceneAccess(home), state },
    Date.now(), { roomId });
}

afterEach(() => { act(() => { useHomeStore.setState(initial, true); }); });

test('uses a saved scene locally and only prefills a permitted question after a tap', () => {
  const home = virtualSceneHome({ scenes: [scene], profile: { name: 'Private person' } });
  useHomeStore.setState(home, true);
  const before = useHomeStore.getState();
  const onChoose = jest.fn();
  const view = render(<AssistantRecommendation context={contextFor(home)} onChoose={onChoose} />);
  expect(view.getByText('A saved scene uses 27%')).toBeTruthy();
  expect(view.getByText('83% brightness · Living room · Pendant light')).toBeTruthy();
  expect(onChoose).not.toHaveBeenCalled();
  fireEvent.press(view.getByLabelText(/Ask about this suggestion/));
  expect(onChoose).toHaveBeenCalledTimes(1);
  const question = onChoose.mock.calls[0][0];
  expect(question).toContain('"Pendant light" in "Living room"');
  expect(question).toContain('Give advice only.');
  expect(question).not.toMatch(/private|scene|registry|27|83|owner|favorite/i);
  expect(useHomeStore.getState()).toBe(before);
});

test('cycles only on request and resets on room change, showing targets in the preferred unit locally', () => {
  const home = virtualSceneHome({ profile: { name: 'Person', tempUnit: 'F' } });
  useHomeStore.setState(home, true);
  const onChoose = jest.fn();
  const view = render(<AssistantRecommendation context={contextFor(home)} onChoose={onChoose} />);
  expect(view.getByText('Try softer lighting')).toBeTruthy();
  fireEvent.press(view.getByRole('button', { name: 'Another suggestion' }));
  expect(view.getByText('Volume 71% · Living room · Living room speaker')).toBeTruthy();
  expect(onChoose).not.toHaveBeenCalled();
  view.rerender(<AssistantRecommendation context={contextFor(home, 'registry-room:master')} onChoose={onChoose} />);
  expect(view.getByText('Consider a 70°F target')).toBeTruthy();
  expect(view.getByText(/Target 68°F · Primary suite/)).toBeTruthy();
  fireEvent.press(view.getByLabelText(/Ask about this suggestion/));
  expect(onChoose.mock.calls[0][0]).not.toMatch(/°F|Fahrenheit|Living room|speaker/);
});

test('uses Member-authored climate settings only with scene access and ignores bundled presets', () => {
  const suite = 'registry-room:master';
  const climate: Scene = { ...scene, roomId: suite,
    actions: [{ type: 'patch', deviceId: 'registry-device:master-ac', patch: { tempC: 25 } }] };
  const home = virtualSceneHome({ scenes: [climate] });
  home.household = [{ ...home.household[0], role: 'Member' }];
  const context = contextFor(home, suite);
  const [suggestion] = assistantRecommendations(context, home.scenes, false);
  expect(suggestion.title).toBe('A saved scene uses 25°C');
  expect(suggestion.question).not.toMatch(/25|scene|private/i);
  const defaults = assistantRecommendations(context, [], false);
  expect(assistantRecommendations(context, [{ ...climate, modelPreset: 'night' }], false)).toEqual(defaults);
  home.memberPermissionOverrides = [{ memberId: home.activeMemberId, permission: 'automation.manage', allowed: false }];
  expect(assistantRecommendations(contextFor(home, suite), home.scenes, false)).toEqual(defaults);
  expect(assistantRecommendations(contextFor({ ...home, authenticatedUserId: null }, suite), home.scenes, false)).toEqual([]);
});

test('rejects unavailable, stale, read-only or outside-room devices, and skips mixed or invalid scenes as a whole', () => {
  const home = virtualSceneHome();
  const context = contextFor(home);
  const mixed: Scene = { ...scene, scope: 'home', actions: [...scene.actions,
    { type: 'patch', deviceId: 'registry-device:master-light', patch: { brightness: 44 } }] };
  const bad: Scene = { ...scene, actions: [{ type: 'patch', deviceId: 'registry-device:living-light', patch: { brightness: 150 } }] };
  const baseline = assistantRecommendations(context, [], false);
  for (const draft of [mixed, bad, { ...scene, roomId: 'registry-room:master' }]) {
    expect(assistantRecommendations(context, [draft], false)).toEqual(baseline);
  }
  const readOnly = context.devices.map(device => ({ ...device, controllable: false }));
  for (const denied of [{ ...context, available: false }, { ...context, devices: readOnly },
    { ...context, roomId: 'other' }, { ...context, requestContext: null }]) {
    expect(assistantRecommendations(denied, [scene], false)).toEqual([]);
  }
  expect(assistantRecommendations(context, [scene], false, context.capturedAt + MAX_CONCIERGE_CONTEXT_AGE_MS + 1)).toEqual([]);
  expect(assistantRecommendations(contextFor(home, 'registry-room:grounds'), [], false)).toEqual([]);
});

test('a Guest receives only their authorized room’s advice and no saved scene data, including on access loss', () => {
  const home = virtualSceneHome({ scenes: [scene] });
  const expiresAt = Date.now() + 10_000;
  home.household = [{ ...home.household[0], role: 'Guest', accessExpiresAt: new Date(expiresAt).toISOString() }];
  home.roomMembers = [{ memberId: home.activeMemberId, roomIds: [living] }];
  useHomeStore.setState(home, true);
  const context = contextFor(home, null);
  const ideas = assistantRecommendations(context, home.scenes, false);
  expect(ideas.length).toBeGreaterThan(0);
  expect(ideas.every(idea => idea.reason.includes('Living room'))).toBe(true);
  expect(JSON.stringify(ideas)).not.toMatch(/27%|saved scene|Primary suite|registry-/);
  expect(assistantRecommendations(context, home.scenes, false, expiresAt)).toEqual([]);

  const onChoose = jest.fn();
  const view = render(<AssistantRecommendation context={context} onChoose={onChoose} />);
  const previousTap = view.UNSAFE_getAllByType(Pressable)[0].props.onPress;
  act(() => { useHomeStore.setState({ membershipReady: false }); });
  expect(view.queryByTestId('assistant-recommendation')).toBeNull();
  previousTap();
  expect(onChoose).not.toHaveBeenCalled();
});

test('routine suggestions name a permitted light or fall back to a supported power action', () => {
  const { devices } = contextFor(virtualSceneHome());
  const speaker = devices.filter(device => device.kind === 'speaker');
  expect(routineQuestion(devices)).toContain('30% brightness');
  expect(routineQuestion(speaker)).toContain('off');
  expect(routineQuestion(speaker.map(device => ({ ...device, controllable: false })))).toBeNull();
  expect(routineQuestion(devices.filter(device => device.kind === 'blinds'))).toBeNull();
});
