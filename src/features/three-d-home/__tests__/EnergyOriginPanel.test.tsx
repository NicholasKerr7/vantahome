import React from 'react';
import { fireEvent, render } from '@testing-library/react-native';
import { StyleSheet } from 'react-native';
import { getDevice } from '../../../../packages/home-scene/src/data';
import { createDefaultSimulationSnapshot } from '../../../../packages/home-scene/src/simulationBridgeProtocol';
import { advanceEnergySimulation, createEnergyRuntime } from '../../../../packages/home-scene/src/energySimulation';
import { EnergyOriginPanel } from '../EnergyOriginPanel';
import { EnergyController } from '../EnergyController';

jest.mock('@expo/vector-icons', () => ({ Ionicons: require('react-native').View }));

/** Produce tracked data from the model rather than fabricating an accomplished goal. */
function runtime() {
  const states = createDefaultSimulationSnapshot().deviceStates;
  return advanceEnergySimulation(createEnergyRuntime(states), states, false, 5);
}

test('source choices are touch-sized and only switch the displayed accounting', () => {
  const energy = runtime(); const saved = JSON.stringify(energy);
  const screen = render(<EnergyOriginPanel runtime={energy} canView paused={false} />);
  for (const tab of screen.getAllByRole('radio')) {
    const style = StyleSheet.flatten(tab.props.style);
    expect(style.minWidth).toBeGreaterThanOrEqual(44);
    expect(style.minHeight).toBeGreaterThanOrEqual(44);
  }
  fireEvent.press(screen.getByLabelText('Stored energy'));
  expect(screen.getByText(/proportional mix/)).toBeTruthy();
  fireEvent.press(screen.getByLabelText('Accounting'));
  expect(screen.getByText('JPS imported')).toBeTruthy();
  expect(screen.getByText(/Losses are not modeled/)).toBeTruthy();
  expect(JSON.stringify(energy)).toBe(saved);
});

test('missing and revoked visibility do not expose ledger data', () => {
  const energy = runtime();
  const screen = render(<EnergyOriginPanel runtime={energy} canView paused={false} />);
  screen.rerender(<EnergyOriginPanel runtime={energy} canView={false} paused={false} />);
  expect(screen.getByText(/Whole-home energy access/)).toBeTruthy();
  expect(screen.queryByTestId('energy-origin-panel')).toBeNull();
  screen.rerender(<EnergyOriginPanel canView paused={false} />);
  expect(screen.getByText(/Start energy simulation/)).toBeTruthy();
});

test('paused history remains explicit and unmet demand stays visible in the home view', () => {
  const energy = runtime(); energy.provenance = { ...energy.provenance!, unservedKwh: 0.1 };
  const screen = render(<EnergyOriginPanel runtime={energy} canView paused pauseReason="Property location missing" />);
  expect(screen.getByText(/Tracking paused/)).toBeTruthy();
  expect(screen.getByText('Property location missing')).toBeTruthy();
  expect(screen.getByText(/100 Wh unserved/)).toBeTruthy();
});

test('whole-home read-only users can inspect Sources without gaining command access', () => {
  const snapshot = { ...createDefaultSimulationSnapshot(), energy: runtime() };
  const device = getDevice('utility-energy')!;
  const client = { toggle: jest.fn(), setSetting: jest.fn(), setLevel: jest.fn(), setPower: jest.fn(), runAction: jest.fn() };
  const screen = render(<EnergyController device={device} state={snapshot.deviceStates[device.id]} client={client}
    disabled compact={false} fontScale={1} onMore={jest.fn()} simulation={snapshot} canViewEnergy canManageEnergy={false} />);
  fireEvent.press(screen.getByLabelText('Sources'));
  expect(screen.getByTestId('energy-origin-panel')).toBeTruthy();
  expect(screen.queryByLabelText('Simulate grid outage')).toBeNull();
  Object.values(client).forEach((command) => expect(command).not.toHaveBeenCalled());
});
