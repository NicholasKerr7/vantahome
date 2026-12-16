import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { FULL_SCENE_ACCESS } from '../../../../packages/home-scene/src/sceneAccess';
import { applyMembershipSnapshot } from '../../../services/membership';
import { hydrateHomeAccount, useHomeStore } from '../../../store/useHomeStore';
import { selectRoutines } from '../../../store/routines';
import { DeviceControlsSheet } from '../DeviceControlsSheet';
import { SimulationControlClient } from '../simulationControlClient';

jest.mock('@expo/vector-icons', () => ({ Ionicons: require('react-native').View }));
jest.mock('@expo/vector-icons/Ionicons', () => require('react-native').View);
jest.mock('../../../components/CinematicSurface', () => require('react-native').View);
jest.mock('../../cinematic-artwork/CinematicCardArtwork', () => require('react-native').View);

beforeEach(async () => {
  await AsyncStorage.clear();
  await hydrateHomeAccount(null);
  await hydrateHomeAccount('member');
  expect(applyMembershipSnapshot({
    homeId: 'house', activeMemberId: 'member',
    household: [{ id: 'member', userId: 'member', name: 'Member', role: 'Member', status: 'home' }],
    permissionOverrides: [], roomMembers: [],
    rooms: [{ id: 'room', name: 'Living room', modelRoomId: 'living' }],
    devices: [{ id: 'registered', name: 'Pendant', kind: 'light', roomId: 'room',
      modelDeviceId: 'living-light', simulationOnly: true, isOn: false }],
  })).toBe(true);
});

/** Start with the same renderer ID and routine grant delivered by the simulated session. */
function controls(grant = true) {
  const client = new SimulationControlClient();
  const snapshot = { ...client.getSnapshot(), ready: true, status: 'saved' as const,
    access: { ...FULL_SCENE_ACCESS, routineDeviceIds: grant ? ['living-light'] : [] } };
  const onClose = jest.fn();
  const screen = render(<DeviceControlsSheet snapshot={snapshot} deviceId="living-light" client={client}
    onClose={onClose} onSelect={jest.fn()} motionAllowed={false} />);
  return { screen, onClose };
}

it('keeps a signed-in Member in the same device through creation, pause, rename, deletion and Back', async () => {
  const { screen, onClose } = controls();
  fireEvent.press(screen.getByLabelText('Open device routines'));
  fireEvent.press(await screen.findByLabelText('Review Evening glow · Pendant'));
  expect(screen.getByText('Pendant → 30%')).toBeTruthy();
  expect(selectRoutines(useHomeStore.getState())).toHaveLength(0);
  fireEvent.changeText(screen.getByLabelText('Routine name'), 'Dim after dinner');
  fireEvent.press(screen.getByLabelText('Save routine'));
  fireEvent.press(await screen.findByLabelText('Dim after dinner enabled'));
  await screen.findByText('Paused · Saved on this device');
  const [saved] = selectRoutines(useHomeStore.getState());
  expect(saved).toMatchObject({ enabled: false, simulationOnly: true,
    actions: [{ type: 'set-brightness', deviceId: 'registered', brightness: 30 }] });
  expect(useHomeStore.getState().devices[0].isOn).toBe(false);
  fireEvent.press(screen.getByLabelText('Edit Dim after dinner'));
  fireEvent.changeText(screen.getByLabelText('Routine name'), 'Evening');
  fireEvent.press(screen.getByLabelText('Save routine'));
  fireEvent.press(await screen.findByLabelText('Edit Evening'));
  expect(selectRoutines(useHomeStore.getState())[0]).toMatchObject({ id: saved.id, enabled: false });
  fireEvent.press(screen.getByLabelText('Delete routine'));
  expect(selectRoutines(useHomeStore.getState())).toHaveLength(1);
  fireEvent.press(screen.getByLabelText('Confirm delete routine'));
  await screen.findByText('Routine deleted from this device');
  expect(selectRoutines(useHomeStore.getState())).toHaveLength(0);
  fireEvent.press(screen.getByLabelText('Go back'));
  expect(screen.getByLabelText('Open device routines')).toBeTruthy();
  expect(onClose).not.toHaveBeenCalled();
});

it('preserves the draft after a storage error and discards it if the Member loses permission', async () => {
  const { screen } = controls();
  fireEvent.press(screen.getByLabelText('Open device routines'));
  fireEvent.press(await screen.findByLabelText('New routine'));
  fireEvent.changeText(screen.getByLabelText('Routine name'), 'Keep my draft');
  jest.mocked(AsyncStorage.setItem).mockRejectedValueOnce(new Error('storage unavailable'));
  fireEvent.press(screen.getByLabelText('Save routine'));
  await screen.findByText(/Unable to save the routine/);
  expect(screen.getByLabelText('Routine name').props.value).toBe('Keep my draft');
  expect(selectRoutines(useHomeStore.getState())).toHaveLength(0);
  await act(async () => {
    await useHomeStore.setState({ memberPermissionOverrides: [
      { memberId: 'member', permission: 'automation.manage', allowed: false },
    ] });
  });
  await waitFor(() => expect(screen.queryByLabelText('Routine name')).toBeNull());
  expect(selectRoutines(useHomeStore.getState())).toHaveLength(0);
});

it('hides the shortcut without an explicit grant', () => {
  const { screen } = controls(false);
  expect(screen.queryByLabelText('Open device routines')).toBeNull();
});

it('edits a suggested step in place and rejects a draft detached from the selected device', async () => {
  const { screen } = controls();
  fireEvent.press(screen.getByLabelText('Open device routines'));
  fireEvent.press(await screen.findByLabelText('New routine'));
  fireEvent.press(screen.getByLabelText('Do'));
  fireEvent.press(screen.getByLabelText('Edit action 1: Pendant → 30%'));
  fireEvent.changeText(screen.getByLabelText('Step value'), '45');
  fireEvent.press(screen.getByLabelText('Save routine step'));
  expect(screen.getByLabelText('Edit action 1: Pendant → 45%')).toBeTruthy();
  fireEvent.press(screen.getByLabelText('Remove action 1'));
  fireEvent.press(screen.getByLabelText('Overview'));
  expect(screen.getByText('Keep Pendant in When, Only if or Do to save here.')).toBeTruthy();
  fireEvent.press(screen.getByLabelText('Save routine'));
  expect(selectRoutines(useHomeStore.getState())).toHaveLength(0);
});
