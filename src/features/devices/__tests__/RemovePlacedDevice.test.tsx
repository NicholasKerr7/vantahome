import React from 'react';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { createDefaultDevicePlacement } from '../../../../packages/home-scene/src/devicePlacement';
import { useHomeStore } from '../../../store/useHomeStore';
import RemovePlacedDevice from '../RemovePlacedDevice';

const mockRemove = jest.fn();
jest.mock('@expo/vector-icons/Ionicons', () => require('react-native').View);
jest.mock('../../../services/simulationDeviceRegistration', () => ({ canManageSimulationDevices: (state: { activeMemberId: string }) => state.activeMemberId === 'owner', removeSimulationDevice: (...args: unknown[]) => mockRemove(...args) }));
const initial = useHomeStore.getState();
const id = '17500000-0000-4000-8000-000000000001';
beforeEach(() => {
  mockRemove.mockReset();
  useHomeStore.setState({ ...initial, activeMemberId: 'owner', accountUserId: 'owner', authenticatedUserId: 'owner',
    accountHomeId: 'home', activeHomeId: 'home', membershipReady: true, authTaskBlockingHome: false,
    household: [{ id: 'owner', name: 'Owner', role: 'Owner', status: 'home' }], memberPermissionOverrides: [],
    rooms: [{ id: 'living', name: 'Living room' }], scenes: [], rules: [], flows: [],
    devices: [{ id, modelDeviceId: `placed-${id}`, modelPlacement: createDefaultDevicePlacement('master-bedside-left', 'living'), simulationOnly: true, name: 'Reading lamp', kind: 'light', roomId: 'living', isOn: false }],
  });
});
afterEach(() => useHomeStore.setState(initial, true));

test('requires deliberate confirmation and waits for the authoritative delete', async () => {
  let finish!: () => void;
  mockRemove.mockReturnValue(new Promise<void>((resolve) => { finish = resolve; }));
  const onRemoved = jest.fn();
  const screen = render(<RemovePlacedDevice modelDeviceId={`placed-${id}`} onRemoved={onRemoved} />);
  fireEvent.press(screen.getByLabelText('Remove added device'));
  expect(mockRemove).not.toHaveBeenCalled();
  fireEvent.press(screen.getByLabelText('Confirm remove added device'));
  fireEvent.press(screen.getByLabelText('Confirm remove added device'));
  expect(mockRemove).toHaveBeenCalledTimes(1);
  expect(onRemoved).not.toHaveBeenCalled();
  await act(async () => finish());
  expect(onRemoved).toHaveBeenCalledTimes(1);
});

test('keeps the saved device available on failure and removes the action on role loss', async () => {
  mockRemove.mockRejectedValue(new Error('Reconnect to remove this device.'));
  const onRemoved = jest.fn();
  const screen = render(<RemovePlacedDevice modelDeviceId={`placed-${id}`} onRemoved={onRemoved} />);
  fireEvent.press(screen.getByLabelText('Remove added device'));
  fireEvent.press(screen.getByLabelText('Confirm remove added device'));
  await waitFor(() => expect(screen.getByText('Reconnect to remove this device.')).toBeTruthy());
  expect(onRemoved).not.toHaveBeenCalled();
  expect(useHomeStore.getState().devices).toHaveLength(1);
  await act(async () => { useHomeStore.setState({ activeMemberId: 'guest' }); });
  expect(screen.queryByLabelText('Confirm remove added device')).toBeNull();
});

test('previews retained dependent scenes and routines only after opening removal confirmation', () => {
  useHomeStore.setState({
    scenes: [{ id: 'evening', name: 'Evening light', roomId: 'living', actions: [{ type: 'toggle', deviceId: id, on: true }] }],
    flows: [{ id: 'sunset', name: 'Sunset reading', enabled: true, triggers: [{ type: 'time', hour: 18, minute: 0 }],
      conditions: [], actions: [{ type: 'run-scene', sceneId: 'evening' }] }],
  });
  const screen = render(<RemovePlacedDevice modelDeviceId={`placed-${id}`} onRemoved={jest.fn()} />);
  expect(screen.queryByTestId('device-change-impact-review')).toBeNull();
  fireEvent.press(screen.getByLabelText('Remove added device'));
  expect(screen.getByText('2 need review')).toBeTruthy();
  expect(screen.getByText('Evening light')).toBeTruthy();
  expect(screen.getByText('Sunset reading')).toBeTruthy();
  expect(screen.getByText(/settings stay on this device/)).toBeTruthy();
  expect(mockRemove).not.toHaveBeenCalled();
  expect(useHomeStore.getState().scenes).toHaveLength(1);
  expect(useHomeStore.getState().flows[0].enabled).toBe(true);
  fireEvent.press(screen.getByText('Keep device'));
  expect(screen.queryByTestId('device-change-impact-review')).toBeNull();
});

test('requires a new confirmation after switching the household session', async () => {
  const screen = render(<RemovePlacedDevice modelDeviceId={`placed-${id}`} onRemoved={jest.fn()} />);
  fireEvent.press(screen.getByLabelText('Remove added device'));
  await act(async () => { useHomeStore.setState({ sessionEpoch: initial.sessionEpoch + 1 }); });
  expect(screen.queryByLabelText('Confirm remove added device')).toBeNull();
  expect(screen.getByLabelText('Remove added device')).toBeTruthy();
  expect(mockRemove).not.toHaveBeenCalled();
});

test('a late deletion cannot dismiss controls in a different household session', async () => {
  let finish!: () => void;
  mockRemove.mockReturnValue(new Promise<void>((resolve) => { finish = resolve; }));
  const onRemoved = jest.fn();
  const screen = render(<RemovePlacedDevice modelDeviceId={`placed-${id}`} onRemoved={onRemoved} />);
  fireEvent.press(screen.getByLabelText('Remove added device'));
  fireEvent.press(screen.getByLabelText('Confirm remove added device'));
  await act(async () => { useHomeStore.setState({ sessionEpoch: initial.sessionEpoch + 1 }); finish(); });
  expect(onRemoved).not.toHaveBeenCalled();
  expect(screen.queryByLabelText('Confirm remove added device')).toBeNull();
});
