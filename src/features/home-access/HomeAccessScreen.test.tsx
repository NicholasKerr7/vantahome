import React from 'react';
import { StyleSheet } from 'react-native';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';

const mockList = jest.fn();
const mockRespond = jest.fn();
const mockBootstrap = jest.fn();
const mockSync = jest.fn();
const mockGetUser = jest.fn();
const mockSignOut = jest.fn();
jest.mock('../../services/cloudRegistry', () => ({
  listPendingInvites: (...args: unknown[]) => mockList(...args),
  respondHomeInvite: (...args: unknown[]) => mockRespond(...args),
  bootstrapHome: (...args: unknown[]) => mockBootstrap(...args),
}));
jest.mock('../../services/membership', () => ({
  ...jest.requireActual('../../services/membership'),
  syncMembershipFromSupabase: (...args: unknown[]) => mockSync(...args),
}));
jest.mock('../../services/supabaseClient', () => ({ supabase: { auth: {
  getUser: () => mockGetUser(), signOut: (...args: unknown[]) => mockSignOut(...args),
} } }));
jest.mock('../../services/authFlow', () => ({ cancelAuthFlow: jest.fn(async () => {}), waitForAuthExchange: jest.fn(async () => {}) }));
jest.mock('@expo/vector-icons/Ionicons', () => () => null);

import HomeAccessScreen from './HomeAccessScreen';
import { hydrateHomeAccount, useHomeStore } from '../../store/useHomeStore';
import type { HomeInvite } from '../../services/cloudRegistry';
import type { MembershipSyncResult } from '../../services/membership';

const invite: HomeInvite = { id: 'invite-1', home_id: 'invited-home', home_name: 'Hopewell', email: 'alice@example.test', invited_user_id: 'alice', role: 'guest', room_ids: [], status: 'pending', created_at: '2026-10-01' };
/** Build a verified policy snapshot with no device data required for onboarding. */
function snapshot(homeId = invite.home_id): MembershipSyncResult {
  return { homeId, activeMemberId: 'alice', rooms: [], devices: [], household: [{ id: 'alice', name: 'Alice', role: 'Guest', status: 'away' }], roomMembers: [], permissionOverrides: [] };
}

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
  await hydrateHomeAccount('alice');
  mockGetUser.mockResolvedValue({ data: { user: { id: 'alice', email_confirmed_at: '2026-10-01' } }, error: null });
  mockList.mockResolvedValue([invite]);
  mockRespond.mockResolvedValue({ status: 'accepted', inviteId: invite.id });
  mockBootstrap.mockResolvedValue({ home: { id: 'owner-home', name: 'Hopewell' } });
  mockSync.mockImplementation(async (_userId: string, homeId: string) => snapshot(homeId));
  mockSignOut.mockResolvedValue({ error: null });
});

test('new members see their inbox without automatically creating a household', async () => {
  const screen = render(<HomeAccessScreen userId="alice" email="alice@example.test" onComplete={jest.fn()} />);
  await waitFor(() => expect(screen.getByText('Accept invitation')).toBeTruthy());
  expect(mockList).toHaveBeenCalledWith('alice');
  expect(screen.getByText('alice@example.test')).toBeTruthy();
  expect(screen.getByText('Hopewell')).toBeTruthy();
  expect(screen.getByText('Guest · No rooms assigned')).toBeTruthy();
  expect(mockBootstrap).not.toHaveBeenCalled();
  expect(useHomeStore.getState().membershipReady).toBe(false);
});

test('review shows only the invited role and scope, keeping guest access separate from invitation expiry', async () => {
  mockList.mockResolvedValueOnce([{
    ...invite, room_ids: ['private-room-id', 'second-room-id'], expires_at: '2099-01-07T12:00:00Z',
    access_expires_at: '2099-01-08T12:00:00Z',
  }]);
  const screen = render(<HomeAccessScreen userId="alice" onComplete={jest.fn()} />);
  expect(await screen.findByText('Guest · 2 assigned rooms')).toBeTruthy();
  expect(screen.queryByText(/private-room-id|second-room-id/)).toBeNull();
  expect(screen.getByText(/^Invitation expires /)).toBeTruthy();
  expect(screen.getByText(/^Access ends /)).toBeTruthy();
  expect(mockRespond).not.toHaveBeenCalled();
  expect(mockSync).not.toHaveBeenCalled();
});

test('the selected home survives refresh and a decline prompt never follows a different invitation', async () => {
  const second = { ...invite, id: 'invite-2', home_id: 'other-home', home_name: 'Seaview', role: 'member' };
  mockList.mockResolvedValueOnce([invite, second]).mockResolvedValueOnce([second, invite]);
  mockSync.mockResolvedValueOnce(null);
  mockRespond.mockResolvedValueOnce({ status: 'accepted', inviteId: second.id });
  const complete = jest.fn();
  const screen = render(<HomeAccessScreen userId="alice" onComplete={complete} />);
  expect(await screen.findByText('Invitation 1 of 2')).toBeTruthy();
  expect(screen.getByLabelText('Previous invitation')).toBeDisabled();
  fireEvent.press(screen.getByText('Decline'));
  fireEvent.press(screen.getByLabelText('Next invitation'));
  expect(screen.getByText('Member · Whole home')).toBeTruthy();
  expect(screen.queryByText('Confirm decline')).toBeNull();
  expect(screen.getByLabelText('Next invitation')).toBeDisabled();
  fireEvent.press(screen.getByLabelText('Check home access and refresh invitations'));
  expect(await screen.findByText('Invitation 1 of 2')).toBeTruthy();
  expect(screen.getByText('Seaview')).toBeTruthy();
  expect(mockRespond).not.toHaveBeenCalled();
  fireEvent.press(screen.getByLabelText('Accept invitation to Seaview'));
  await waitFor(() => expect(complete).toHaveBeenCalledTimes(1));
  expect(mockRespond).toHaveBeenCalledWith(second.id, 'accept', 'alice');
  expect(mockSync).toHaveBeenLastCalledWith('alice', second.home_id);
});

test('the open review disables acceptance when the guest window ends before the invitation', async () => {
  jest.useFakeTimers();
  try {
    mockList.mockResolvedValueOnce([{
      ...invite, expires_at: new Date(Date.now() + 900_000).toISOString(),
      access_expires_at: new Date(Date.now() + 60_000).toISOString(),
    }]);
    const screen = render(<HomeAccessScreen userId="alice" onComplete={jest.fn()} />);
    expect(await screen.findByLabelText('Accept invitation to Hopewell')).toBeEnabled();
    act(() => jest.advanceTimersByTime(60_000));
    expect(screen.getByText(/^Access ended /)).toBeTruthy();
    expect(screen.getByText('Ask the owner for a new invitation.')).toBeTruthy();
    expect(screen.getByLabelText('Accept invitation to Hopewell')).toBeDisabled();
    expect(screen.getByLabelText('Decline invitation to Hopewell')).toBeEnabled();
    expect(mockRespond).not.toHaveBeenCalled();
    screen.unmount();
  } finally { jest.useRealTimers(); }
});

test('offers account security without granting a home or requiring the invitation read to succeed', async () => {
  mockList.mockRejectedValueOnce(new Error('Offline'));
  const open = jest.fn();
  const screen = render(<HomeAccessScreen userId="alice" onComplete={jest.fn()} onOpenSecurity={open} />);
  await waitFor(() => expect(screen.getByText('Offline')).toBeTruthy());
  fireEvent.press(screen.getByText('Security & sessions'));
  expect(open).toHaveBeenCalledTimes(1);
  expect(mockRespond).not.toHaveBeenCalled();
  expect(mockBootstrap).not.toHaveBeenCalled();
  expect(useHomeStore.getState().membershipReady).toBe(false);
});

test('Check access enters a renewed guest membership without accepting another invitation', async () => {
  mockList.mockResolvedValue([]);
  const renewed = snapshot();
  renewed.household[0].accessExpiresAt = '2099-01-01T12:00:00Z';
  renewed.roomMembers = [{ memberId: 'alice', roomIds: ['living-room'] }];
  mockSync.mockResolvedValueOnce(renewed);
  const complete = jest.fn();
  const screen = render(<HomeAccessScreen userId="alice" onComplete={complete} />);
  await waitFor(() => expect(screen.getByText('Check access')).toBeTruthy());
  expect(mockSync).not.toHaveBeenCalled();
  fireEvent.press(screen.getByText('Check access'));
  await waitFor(() => expect(complete).toHaveBeenCalledTimes(1));
  expect(mockSync).toHaveBeenCalledWith('alice');
  expect(useHomeStore.getState().membershipReady).toBe(true);
  expect(useHomeStore.getState().roomMembers).toEqual(renewed.roomMembers);
  expect(mockRespond).not.toHaveBeenCalled();
  expect(mockBootstrap).not.toHaveBeenCalled();
});

test.each(['missing', 'expired', 'malformed'])('Check access keeps %s membership outside the home', async (condition) => {
  mockList.mockResolvedValue([]);
  const membership = snapshot();
  membership.household[0].accessExpiresAt = condition === 'expired' ? '2000-01-01T00:00:00Z' : 'invalid';
  mockSync.mockResolvedValueOnce(condition === 'missing' ? null : membership);
  const complete = jest.fn();
  const screen = render(<HomeAccessScreen userId="alice" onComplete={complete} />);
  await waitFor(() => expect(screen.getByText('Check access')).toBeTruthy());
  fireEvent.press(screen.getByText('Check access'));
  await waitFor(() => expect(screen.getByText('No active home access yet. Ask your homeowner to renew your access or send an invitation.')).toBeTruthy());
  expect(useHomeStore.getState().membershipReady).toBe(false);
  expect(complete).not.toHaveBeenCalled();
  expect(mockList).toHaveBeenCalledTimes(2);
});

test('Check access reports a connection failure without installing cached access', async () => {
  mockList.mockResolvedValue([]);
  mockSync.mockRejectedValueOnce(new Error('Home access is unavailable. Please retry.'));
  const complete = jest.fn();
  const screen = render(<HomeAccessScreen userId="alice" onComplete={complete} />);
  await waitFor(() => expect(screen.getByText('Check access')).toBeTruthy());
  fireEvent.press(screen.getByText('Check access'));
  await waitFor(() => expect(screen.getByText('Home access is unavailable. Please retry.')).toBeTruthy());
  expect(useHomeStore.getState().membershipReady).toBe(false);
  expect(complete).not.toHaveBeenCalled();
});

test.each(['bob', 'alice'])('a delayed access check cannot restore data after a new %s login', async (nextUser) => {
  mockList.mockResolvedValue([]);
  let finish: (value: MembershipSyncResult) => void = () => {};
  mockSync.mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }));
  const complete = jest.fn();
  const screen = render(<HomeAccessScreen userId="alice" onComplete={complete} />);
  await waitFor(() => expect(screen.getByText('Check access')).toBeTruthy());
  fireEvent.press(screen.getByText('Check access'));
  await waitFor(() => expect(mockSync).toHaveBeenCalled());
  await act(async () => { await hydrateHomeAccount(null); await hydrateHomeAccount(nextUser); });
  await act(async () => { finish(snapshot()); });
  expect(useHomeStore.getState().membershipReady).toBe(false);
  expect(complete).not.toHaveBeenCalled();
});

test('acceptance enters the invited home only after its authorized membership is synchronized', async () => {
  const complete = jest.fn();
  const screen = render(<HomeAccessScreen userId="alice" onComplete={complete} />);
  await waitFor(() => expect(screen.getByText('Accept invitation')).toBeTruthy());
  fireEvent.press(screen.getByText('Accept invitation'));
  await waitFor(() => expect(complete).toHaveBeenCalledTimes(1));
  expect(mockRespond).toHaveBeenCalledWith(invite.id, 'accept', 'alice');
  expect(mockSync).toHaveBeenCalledWith('alice', 'invited-home');
  expect(useHomeStore.getState().accountHomeId).toBe('invited-home');
});

test('an expired invitation never installs household access', async () => {
  mockRespond.mockRejectedValueOnce(new Error('This invitation has expired.'));
  const complete = jest.fn();
  const screen = render(<HomeAccessScreen userId="alice" onComplete={complete} />);
  await waitFor(() => expect(screen.getByText('Accept invitation')).toBeTruthy());
  fireEvent.press(screen.getByText('Accept invitation'));
  await waitFor(() => expect(screen.getByText('This invitation has expired.')).toBeTruthy());
  expect(complete).not.toHaveBeenCalled();
  expect(mockSync).not.toHaveBeenCalled();
  expect(useHomeStore.getState().membershipReady).toBe(false);
});

test('a known expired invitation displays its deadline and disables acceptance', async () => {
  mockList.mockResolvedValueOnce([{ ...invite, expires_at: '2000-01-01T12:00:00Z' }]);
  const screen = render(<HomeAccessScreen userId="alice" onComplete={jest.fn()} />);
  await waitFor(() => expect(screen.getByLabelText('Accept invitation to Hopewell')).toBeTruthy());
  expect(screen.getByText(/^Invitation expired /)).toBeTruthy();
  expect(screen.getByLabelText('Accept invitation to Hopewell')).toBeDisabled();
  expect(screen.getByLabelText('Decline invitation to Hopewell')).not.toBeDisabled();
  fireEvent.press(screen.getByLabelText('Accept invitation to Hopewell'));
  expect(mockRespond).not.toHaveBeenCalled();
});

test('declining removes only that invitation and keeps the person outside the household', async () => {
  mockRespond.mockResolvedValueOnce({ status: 'declined', inviteId: invite.id });
  const complete = jest.fn();
  const screen = render(<HomeAccessScreen userId="alice" onComplete={complete} />);
  await waitFor(() => expect(screen.getByText('Decline')).toBeTruthy());
  fireEvent.press(screen.getByText('Decline'));
  expect(mockRespond).not.toHaveBeenCalled();
  fireEvent.press(screen.getByLabelText('Cancel decline for Hopewell'));
  expect(screen.getByText('Accept invitation')).toBeTruthy();
  expect(mockRespond).not.toHaveBeenCalled();
  fireEvent.press(screen.getByText('Decline'));
  fireEvent.press(screen.getByLabelText('Confirm decline for Hopewell'));
  await waitFor(() => expect(screen.getByText('Invitation declined.')).toBeTruthy());
  expect(screen.queryByText('Accept invitation')).toBeNull();
  expect(mockRespond).toHaveBeenCalledWith(invite.id, 'decline', 'alice');
  expect(mockSync).not.toHaveBeenCalled();
  expect(complete).not.toHaveBeenCalled();
});

test('a successful invitation with a failed registry read retries synchronization without accepting twice', async () => {
  mockSync.mockRejectedValueOnce(new Error('Offline.'));
  const complete = jest.fn();
  const screen = render(<HomeAccessScreen userId="alice" onComplete={complete} />);
  await waitFor(() => expect(screen.getByText('Accept invitation')).toBeTruthy());
  fireEvent.press(screen.getByText('Accept invitation'));
  await waitFor(() => expect(screen.getByText('Offline.')).toBeTruthy());
  fireEvent.press(screen.getByText('Retry'));
  await waitFor(() => expect(complete).toHaveBeenCalledTimes(1));
  expect(mockRespond).toHaveBeenCalledTimes(1);
  expect(mockSync).toHaveBeenCalledTimes(2);
});

test('an unrelated membership cannot satisfy invitation acceptance', async () => {
  mockSync.mockResolvedValueOnce(snapshot('other-home'));
  const complete = jest.fn();
  const screen = render(<HomeAccessScreen userId="alice" onComplete={complete} />);
  await waitFor(() => expect(screen.getByText('Accept invitation')).toBeTruthy());
  fireEvent.press(screen.getByText('Accept invitation'));
  await waitFor(() => expect(screen.getByText('Home access is not confirmed yet. Retry to check your membership.')).toBeTruthy());
  expect(useHomeStore.getState().membershipReady).toBe(false);
  expect(complete).not.toHaveBeenCalled();
});

test('owner setup requires an explicit home name and verified identity', async () => {
  mockList.mockResolvedValueOnce([]);
  const complete = jest.fn();
  const screen = render(<HomeAccessScreen userId="alice" onComplete={complete} />);
  await waitFor(() => expect(screen.queryByText('Checking your invitations…')).toBeNull());
  fireEvent.press(screen.getByText('Set up my home'));
  expect(screen.getByText('Create my home')).toBeDisabled();
  fireEvent.changeText(screen.getByLabelText('Home name'), '    ');
  fireEvent(screen.getByLabelText('Home name'), 'submitEditing');
  expect(screen.getByText('Create my home')).toBeDisabled();
  expect(mockBootstrap).not.toHaveBeenCalled();
  fireEvent.changeText(screen.getByLabelText('Home name'), '  Hopewell  ');
  fireEvent.press(screen.getByText('Create my home'));
  await waitFor(() => expect(complete).toHaveBeenCalledTimes(1));
  expect(mockBootstrap).toHaveBeenCalledWith('Hopewell', 'alice');
  expect(mockSync).toHaveBeenCalledWith('alice', 'owner-home');
});

test('unverified email cannot accept an invitation', async () => {
  mockGetUser.mockResolvedValueOnce({ data: { user: { id: 'alice' } }, error: null });
  const screen = render(<HomeAccessScreen userId="alice" onComplete={jest.fn()} />);
  await waitFor(() => expect(screen.getByText('Accept invitation')).toBeTruthy());
  fireEvent.press(screen.getByText('Accept invitation'));
  await waitFor(() => expect(screen.getByText('Verify your email and sign in again before joining a home.')).toBeTruthy());
  expect(mockRespond).not.toHaveBeenCalled();
});

test.each(['bob', 'alice'])('a late acceptance cannot restore data after a new %s login', async (nextUser) => {
  let finish: (value: { status: 'accepted'; inviteId: string }) => void = () => {};
  mockRespond.mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }));
  const complete = jest.fn();
  const screen = render(<HomeAccessScreen userId="alice" onComplete={complete} />);
  await waitFor(() => expect(screen.getByText('Accept invitation')).toBeTruthy());
  fireEvent.press(screen.getByText('Accept invitation'));
  await waitFor(() => expect(mockRespond).toHaveBeenCalled());
  expect(screen.getByLabelText('Accept invitation to Hopewell')).toBeDisabled();
  expect(screen.getByLabelText('Decline invitation to Hopewell')).toBeDisabled();
  expect(screen.getByLabelText('Set up my home')).toBeDisabled();
  fireEvent.press(screen.getByLabelText('Accept invitation to Hopewell'));
  expect(mockRespond).toHaveBeenCalledTimes(1);
  await act(async () => { await hydrateHomeAccount(null); await hydrateHomeAccount(nextUser); });
  await act(async () => { finish({ status: 'accepted', inviteId: invite.id }); });
  expect(mockSync).not.toHaveBeenCalled();
  expect(complete).not.toHaveBeenCalled();
  expect(useHomeStore.getState().membershipReady).toBe(false);
});

test('existing members can leave the inbox without creating or changing a home', async () => {
  const leave = jest.fn();
  const screen = render(<HomeAccessScreen userId="alice" onComplete={jest.fn()} onContinue={leave} />);
  await waitFor(() => expect(screen.getByText('Accept invitation')).toBeTruthy());
  expect(screen.queryByText('Set up my home')).toBeNull();
  fireEvent.press(screen.getByText('Return to my home'));
  expect(leave).toHaveBeenCalledTimes(1);
  expect(mockBootstrap).not.toHaveBeenCalled();
});

test('an interrupted sign-out has a visible error and permits another attempt', async () => {
  mockSignOut.mockResolvedValueOnce({ error: new Error('Offline') });
  const screen = render(<HomeAccessScreen userId="alice" onComplete={jest.fn()} />);
  await waitFor(() => expect(screen.getByText('Accept invitation')).toBeTruthy());
  fireEvent.press(screen.getByText('Sign out'));
  await waitFor(() => expect(screen.getByText('Unable to sign out. Please try again.')).toBeTruthy());
  fireEvent.press(screen.getByText('Sign out'));
  await waitFor(() => expect(mockSignOut).toHaveBeenCalledTimes(2));
  expect(mockSignOut).toHaveBeenLastCalledWith({ scope: 'local' });
});

test('owner creation replaces the inbox and returns without losing invitations or the entered name', async () => {
  const screen = render(<HomeAccessScreen userId="alice" email="alice@example.test" onComplete={jest.fn()} />);
  await waitFor(() => expect(screen.getByText('Accept invitation')).toBeTruthy());
  fireEvent.press(screen.getByText('Set up my home'));
  expect(screen.queryByText('Your invitations')).toBeNull();
  expect(screen.queryByText('Accept invitation')).toBeNull();
  expect(screen.getByText('alice@example.test')).toBeTruthy();
  fireEvent.changeText(screen.getByLabelText('Home name'), 'Hopewell');
  fireEvent.press(screen.getByLabelText('Back to invitations'));
  expect(screen.getByText('Your invitations')).toBeTruthy();
  expect(screen.getByText('Accept invitation')).toBeTruthy();
  fireEvent.press(screen.getByText('Set up my home'));
  expect(screen.getByLabelText('Home name').props.value).toBe('Hopewell');
  expect(mockBootstrap).not.toHaveBeenCalled();
  expect(mockRespond).not.toHaveBeenCalled();
});

test('an interrupted owner registry read stays on the create page and retries without creating another home', async () => {
  mockList.mockResolvedValueOnce([]);
  mockSync.mockRejectedValueOnce(new Error('Home connection interrupted.'));
  const complete = jest.fn();
  const screen = render(<HomeAccessScreen userId="alice" onComplete={complete} />);
  await waitFor(() => expect(screen.queryByText('Checking your invitations…')).toBeNull());
  fireEvent.press(screen.getByText('Set up my home'));
  fireEvent.changeText(screen.getByLabelText('Home name'), 'Hopewell');
  fireEvent.press(screen.getByText('Create my home'));
  await waitFor(() => expect(screen.getByText('Home connection interrupted.')).toBeTruthy());
  expect(screen.queryByText('Your invitations')).toBeNull();
  expect(screen.getByLabelText('Back to invitations')).toBeDisabled();
  expect(screen.getByText('Create my home')).toBeDisabled();
  fireEvent.press(screen.getByText('Retry'));
  await waitFor(() => expect(complete).toHaveBeenCalledTimes(1));
  expect(mockBootstrap).toHaveBeenCalledTimes(1);
  expect(mockSync).toHaveBeenCalledTimes(2);
});

test('owner creation errors remain visible alongside the form and allow an explicit resubmission', async () => {
  mockBootstrap.mockRejectedValueOnce(new Error('Unable to reach your home service.'));
  const screen = render(<HomeAccessScreen userId="alice" onComplete={jest.fn()} />);
  await waitFor(() => expect(screen.getByText('Accept invitation')).toBeTruthy());
  fireEvent.press(screen.getByText('Set up my home'));
  fireEvent.changeText(screen.getByLabelText('Home name'), 'Hopewell');
  fireEvent.press(screen.getByText('Create my home'));
  await waitFor(() => expect(screen.getByText('Unable to reach your home service.')).toBeTruthy());
  expect(screen.getByText('Retry')).toBeTruthy();
  expect(screen.queryByText('Your invitations')).toBeNull();
  expect(screen.getByLabelText('Back to invitations')).not.toBeDisabled();
  fireEvent.press(screen.getByText('Create my home'));
  await waitFor(() => expect(mockBootstrap).toHaveBeenCalledTimes(2));
});

test.each([[375, 667], [820, 1180], [1180, 820]])('setup at %i × %i keeps headings readable and back reachable', async (width, height) => {
  const dimensions = jest.spyOn(require('react-native') as typeof import('react-native'), 'useWindowDimensions')
    .mockReturnValue({ width, height, scale: 2, fontScale: 1 });
  try {
    const screen = render(<HomeAccessScreen userId="alice" onComplete={jest.fn()} />);
    await waitFor(() => expect(screen.getByText('Accept invitation')).toBeTruthy());
    const heading = screen.getByRole('header', { name: 'Your invitations' });
    expect(heading.props.numberOfLines).toBeUndefined();
    expect(StyleSheet.flatten(heading.props.style).fontSize).toBeGreaterThanOrEqual(24);
    fireEvent.press(screen.getByText('Set up my home'));
    expect(screen.getByRole('header', { name: 'Name your home' }).props.numberOfLines).toBeUndefined();
    const name = screen.getByLabelText('Home name');
    expect(name.props.maxLength).toBe(80);
    expect(StyleSheet.flatten(name.props.style).minHeight).toBeGreaterThanOrEqual(44);
    expect(screen.getByLabelText('Back to invitations')).toHaveStyle({ minHeight: 44 });
  } finally { dimensions.mockRestore(); }
});
