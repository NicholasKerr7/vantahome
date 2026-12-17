import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Text, TextInput } from 'react-native';
import renderer, { act, type ReactTestRenderer } from 'react-test-renderer';
import Pressable from '../../components/Pressable';
import { clearAssistantRoutine, stageAssistantRoutine } from '../../features/home-assistant/assistantRoutineDraft';
import { applyMembershipSnapshot } from '../../services/membership';
import { selectRoutines, type RoutineDraft } from '../../store/routines';
import { hydrateHomeAccount, useHomeStore } from '../../store/useHomeStore';
import AssistantRoutineReview from './AssistantRoutineReview';

jest.mock('@expo/vector-icons/Ionicons', () => require('react-native').View);
jest.mock('react-native-safe-area-context', () => ({ SafeAreaView: require('react-native').View }));
jest.mock('expo-crypto', () => ({ randomUUID: () => '00000000-0000-4000-8000-000000000001' }));

const proposal: RoutineDraft = {
  name: 'Bedtime', enabled: false, triggers: [{ type: 'time', hour: 22, minute: 5 }],
  conditions: [{ type: 'day', days: ['Mon', 'Wed'] }],
  actions: [{ type: 'set-brightness', deviceId: 'registry-light', brightness: 22 }],
};

/** Mount a signed-in Member with real account storage and an authorized, simulated pendant. */
async function signIn(userId: string) {
  await hydrateHomeAccount(userId);
  expect(applyMembershipSnapshot({
    homeId: 'home', activeMemberId: userId,
    household: [{ id: userId, userId, name: userId, role: 'Member', status: 'home' }],
    roomMembers: [{ memberId: userId, roomIds: ['registry-room'] }], permissionOverrides: [],
    rooms: [{ id: 'registry-room', name: 'Living room', modelRoomId: 'living' }],
    devices: [{ id: 'registry-light', modelDeviceId: 'living-light', name: 'Pendant', kind: 'light',
      roomId: 'registry-room', simulationOnly: true, isOn: false }],
  })).toBe(true);
}

/** Exercise the real receipt handoff, builder and storage confirmation. */
function openReview(token = stageAssistantRoutine(proposal, Date.now() + 30_000)) {
  const onSaved = jest.fn();
  const onClose = jest.fn();
  let tree!: ReactTestRenderer;
  act(() => {
    tree = renderer.create(<AssistantRoutineReview token={token} onSaved={onSaved} onClose={onClose} />);
  });
  /** Resolve controls by the same names exposed to screen readers. */
  function button(label: string) {
    return tree.root.findAllByType(Pressable).find(
      (node: { props: { accessibilityLabel?: string } }) => node.props.accessibilityLabel === label,
    );
  }
  return { tree, button, onClose, onSaved };
}

beforeEach(async () => {
  await AsyncStorage.clear();
  await hydrateHomeAccount(null);
  await signIn('alice');
});
afterEach(clearAssistantRoutine);

it('reviews and edits a proposal without saving until confirmation, then restores it paused for this account only', async () => {
  const { tree, button, onSaved } = openReview();
  const name = tree.root.findByType(TextInput);
  expect(name.props.value).toBe(proposal.name);
  const copy = tree.root.findAllByType(Text).map((node: { props: { children: unknown } }) => node.props.children);
  expect(copy).toEqual(expect.arrayContaining(['At 10:05 PM', 'Pendant → 22%', 'Saves paused']));
  expect(copy.flat()).toContain('Mon, Wed');
  expect(tree.root.findAllByProps({ accessibilityLabel: 'Routine enabled' })).toHaveLength(0);
  act(() => name.props.onChangeText('Evening light'));
  expect(selectRoutines(useHomeStore.getState())).toEqual([]);
  expect(onSaved).not.toHaveBeenCalled();
  const save = button('Save paused routine')!;
  await act(async () => { save.props.onPress(); save.props.onPress(); });
  expect(onSaved).toHaveBeenCalledTimes(1);
  expect(onSaved).toHaveBeenCalledWith('Saved on this device · Paused');
  const saved = { ...proposal, name: 'Evening light', simulationOnly: true };
  expect(selectRoutines(useHomeStore.getState())).toMatchObject([saved]);
  expect(useHomeStore.getState().devices[0].isOn).toBe(false);
  act(() => tree.unmount());
  await signIn('bob');
  expect(selectRoutines(useHomeStore.getState())).toEqual([]);
  await signIn('alice');
  expect(selectRoutines(useHomeStore.getState())).toMatchObject([saved]);
});

it('discards on back and rejects a replayed receipt instead of opening a blank enabled editor', () => {
  const token = stageAssistantRoutine(proposal, Date.now() + 30_000);
  const first = openReview(token);
  act(() => first.button('Go back')!.props.onPress());
  expect(first.onClose).toHaveBeenCalledTimes(1);
  act(() => first.tree.unmount());
  const second = openReview(token);
  expect(second.tree.root.findAllByType(TextInput)).toHaveLength(0);
  expect(second.button('Save paused routine')).toBeUndefined();
  expect(second.button('Save routine')).toBeUndefined();
  expect(selectRoutines(useHomeStore.getState())).toEqual([]);
  act(() => second.tree.unmount());
});

it('latches permission changes during review and rejects a stale save handler after access returns', async () => {
  const { tree, button, onSaved } = openReview();
  const save = button('Save paused routine')!.props.onPress;
  act(() => {
    useHomeStore.setState({ memberPermissionOverrides: [{ memberId: 'alice', permission: 'automation.manage', allowed: false }] });
    useHomeStore.setState({ memberPermissionOverrides: [] });
  });
  await act(async () => { save(); });
  expect(onSaved).not.toHaveBeenCalled();
  expect(selectRoutines(useHomeStore.getState())).toEqual([]);
  act(() => tree.unmount());
});
