import React from 'react';
import { render } from '@testing-library/react-native';
import DeviceChangeImpactReview from '../DeviceChangeImpactReview';

jest.mock('@expo/vector-icons/Ionicons', () => require('react-native').View);

test('leaves the review empty when the device has no connected definitions', () => {
  const screen = render(<DeviceChangeImpactReview impact={{ scenes: [], routines: [] }} change="move" />);
  expect(screen.toJSON()).toBeNull();
});

test('distinguishes affected definitions from those that safely follow the device', () => {
  const screen = render(<DeviceChangeImpactReview change="move" impact={{
    scenes: [{ id: 'shared-id', name: 'Evening in the living room', after: { needsReview: true } }],
    routines: [{ id: 'shared-id', name: 'Reading lamp at sunset', after: { needsReview: false } }],
  }} />);
  expect(screen.getByText('CONNECTED SCENES & ROUTINES')).toBeTruthy();
  expect(screen.getByText('1 needs review')).toBeTruthy();
  expect(screen.getByLabelText('Scene: Evening in the living room. Needs review · Will pause.')).toBeTruthy();
  expect(screen.getByLabelText('Routine: Reading lamp at sunset. Follows this device.')).toBeTruthy();
  expect(screen.getAllByText('Needs review · Will pause')).toHaveLength(1);
  expect(screen.getByText('After saving this change, review marked items before running again. Saved scenes, routines and their settings stay on this device.')).toBeTruthy();
  expect(screen.queryByRole('button')).toBeNull();
});

test('shows removal consequences while retaining saved scene and routine settings', () => {
  const screen = render(<DeviceChangeImpactReview change="remove" compact impact={{
    scenes: [{ id: 'evening', name: 'Evening', after: { needsReview: true } }],
    routines: [{ id: 'sunset', name: 'Sunset', after: { needsReview: true } }],
  }} />);
  expect(screen.getByText('2 need review')).toBeTruthy();
  expect(screen.getAllByText('Needs review · Will pause')).toHaveLength(2);
  expect(screen.queryByText('Follows this device')).toBeNull();
  expect(screen.getByText(/their settings stay on this device/)).toBeTruthy();
  const scroll = screen.getByTestId('device-change-impact-cards');
  expect(scroll.props.horizontal).toBe(true);
  expect(scroll.props.bounces).toBe(false);
  expect(scroll.props.overScrollMode).toBe('never');
  expect(scroll.props.decelerationRate).toBe('normal');
});

test('does not announce a pause or review when every definition can follow a move', () => {
  const screen = render(<DeviceChangeImpactReview change="move" impact={{
    scenes: [{ id: 'whole-home', name: 'Whole home evening', after: { needsReview: false } }],
    routines: [],
  }} />);
  expect(screen.getByText('1 linked')).toBeTruthy();
  expect(screen.getByText('Linked scenes and routines on this device follow the move. Their saved settings are unchanged.')).toBeTruthy();
  expect(screen.queryByText(/Will pause/)).toBeNull();
  expect(screen.queryByText(/needs review/i)).toBeNull();
});
