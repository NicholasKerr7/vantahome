import React from 'react';
import { ScrollView } from 'react-native';
import { fireEvent, render } from '@testing-library/react-native';
import HomePicker from '../HomePicker';

jest.mock('@expo/vector-icons', () => ({ Ionicons: require('react-native').View }));

/** Keep the active home out of first place to exercise ID-based selection. */
function pickerProps(): React.ComponentProps<typeof HomePicker> {
  return {
    homes: [
      { id: 'hills', name: 'Cedar Hills', role: 'Member' },
      { id: 'coast', name: 'West Bay', role: 'Owner' },
      { id: 'town', name: 'Town House', role: 'Guest' },
    ],
    currentHomeId: 'coast', pendingHomeId: null, error: null,
    onSelect: jest.fn(), onBack: jest.fn(), onRefresh: jest.fn(),
  };
}

test('presents the current home as read-only and requests exactly the chosen home', () => {
  const props = pickerProps();
  const screen = render(<HomePicker {...props} />);
  expect(screen.getByLabelText('Current home, West Bay, Owner')).toBeTruthy();
  expect(screen.queryByLabelText('Switch to West Bay')).toBeNull();
  expect(screen.getByText('Member')).toBeTruthy();
  expect(screen.getByText('Guest')).toBeTruthy();
  expect(screen.UNSAFE_getByType(ScrollView).props).toMatchObject({ bounces: false, overScrollMode: 'never' });
  fireEvent.press(screen.getByLabelText('Switch to Town House'));
  expect(props.onSelect).toHaveBeenCalledTimes(1);
  expect(props.onSelect).toHaveBeenCalledWith('town');
  fireEvent.press(screen.getByLabelText('Back to account'));
  expect(props.onBack).toHaveBeenCalledTimes(1);
});

test('holds the current selection during verification and blocks competing taps', () => {
  const props = pickerProps();
  const screen = render(<HomePicker {...props} pendingHomeId="hills" />);
  expect(screen.getByText('Verifying access…')).toBeTruthy();
  expect(screen.getByLabelText('Current home, West Bay, Owner')).toBeTruthy();
  expect(screen.getByLabelText('Switch to Cedar Hills').props.accessibilityState).toMatchObject({ busy: true, disabled: true });
  for (const action of ['Switch to Town House', 'Switch to Cedar Hills', 'Back to account']) {
    fireEvent.press(screen.getByLabelText(action));
  }
  expect(props.onSelect).not.toHaveBeenCalled();
  expect(props.onBack).not.toHaveBeenCalled();
});

test('offers recovery after a failed verification without selecting another home', () => {
  const props = pickerProps();
  const screen = render(<HomePicker {...props} error="Check your connection." />);
  expect(screen.getByRole('alert').props.children).toBe('Check your connection.');
  fireEvent.press(screen.getByLabelText('Refresh homes'));
  expect(props.onRefresh).toHaveBeenCalledTimes(1);
  expect(props.onSelect).not.toHaveBeenCalled();
});

test('hides destinations when the current home disappears and handles a single remaining home', () => {
  const props = pickerProps();
  const screen = render(<HomePicker {...props} currentHomeId="unverified" />);
  expect(screen.queryByLabelText('Switch to Cedar Hills')).toBeNull();
  expect(screen.getByText('Your current home could not be verified.')).toBeTruthy();
  screen.rerender(<HomePicker {...props} homes={props.homes.filter((home) => home.id === props.currentHomeId)} />);
  expect(screen.getByText('No other homes are available.')).toBeTruthy();
  expect(screen.getByLabelText('Refresh homes')).toBeTruthy();
});
