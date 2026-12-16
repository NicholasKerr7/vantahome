import React from 'react';
import { Image } from 'react-native';
import { act, fireEvent, render, waitFor } from '@testing-library/react-native';
import { useHomeStore } from '../../../store/useHomeStore';
import * as membership from '../../../services/membership';
import AccountSheet from '../AccountSheet';
import type { AccountHome } from '../accountHomes';
import DashboardAccountButton from '../DashboardAccountButton';
import type { AccountIdentity, AccountScope } from '../accountIdentity';

const mockNavigate = jest.fn();
const mockSignOut = jest.fn();
const mockDetails = { homes: [] as AccountHome[], email: 'alice@example.com', emailConfirmed: true, loading: false, homeName: 'Hopewell', error: null, retry: jest.fn() };
const scope: AccountScope = { authenticatedUserId: 'alice', accountUserId: 'alice', activeHomeId: 'home-a', accountHomeId: 'home-a', sessionEpoch: 2, membershipReady: true };
let mockIdentity: AccountIdentity;
let mockDimensions = { width: 393, height: 852, fontScale: 1, scale: 1 };
jest.mock('@react-navigation/native', () => ({ useNavigation: () => ({ navigate: mockNavigate }) }));
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({ __esModule: true, default: () => mockDimensions }));
jest.mock('react-native-safe-area-context', () => ({ SafeAreaView: require('react-native').View }));
jest.mock('@expo/vector-icons/Ionicons', () => require('react-native').View);
jest.mock('@expo/vector-icons', () => ({ Ionicons: require('react-native').View }));
jest.mock('../useAccountIdentity', () => ({ useAccountIdentity: () => ({ identity: mockIdentity, scope }) }));
jest.mock('../useAccountDetails', () => ({ useAccountDetails: () => mockDetails }));
jest.mock('../accountSession', () => ({ signOutAccount: (...args: unknown[]) => mockSignOut(...args) }));

const initial = useHomeStore.getState();
beforeEach(() => {
  jest.clearAllMocks();
  mockDetails.homes = [];
  useHomeStore.setState(scope);
  mockIdentity = { avatarUri: null, avatarColor: null, mode: 'account', name: 'Alice Smith', firstName: 'Alice', initials: 'AS', role: 'Guest', homeId: 'home-a' };
  mockDimensions = { width: 393, height: 852, fontScale: 1, scale: 1 };
  mockSignOut.mockResolvedValue(true);
});
afterEach(() => {
  jest.restoreAllMocks();
  useHomeStore.setState(initial, true);
});

test('keeps mobile identity compact and reveals first name and role on tablet', () => {
  const screen = render(<DashboardAccountButton onPress={jest.fn()} />);
  expect(screen.getByLabelText('Open account: Alice Smith')).toBeTruthy();
  expect(screen.queryByText('Alice')).toBeNull();
  mockDimensions = { ...mockDimensions, width: 1024, height: 768 };
  screen.rerender(<DashboardAccountButton onPress={jest.fn()} />);
  expect(screen.getByText('Alice')).toBeTruthy();
  expect(screen.getByText('Guest')).toBeTruthy();
});

test('demo has a visible label and preview routes without account or owner claims', () => {
  mockIdentity = { avatarUri: null, avatarColor: null, mode: 'demo', name: 'Demo profile', firstName: 'Demo', initials: 'VH', role: null, homeId: null };
  const close = jest.fn();
  const screen = render(<><DashboardAccountButton onPress={jest.fn()} /><AccountSheet onClose={close} /></>);
  expect(screen.getByText('Demo')).toBeTruthy();
  expect(screen.getByText('Local preview · no account signed in')).toBeTruthy();
  expect(screen.queryByText('alice@example.com')).toBeNull();
  expect(screen.queryByLabelText('Sign out')).toBeNull();
  expect(screen.queryByLabelText('Household')).toBeNull();
  fireEvent.press(screen.getByLabelText('Preferences'));
  expect(close).toHaveBeenCalledTimes(1);
  expect(mockNavigate).toHaveBeenCalledWith('Profile', { section: 'preferences' });
  fireEvent.press(screen.getByLabelText('Preview account access'));
  expect(mockNavigate).toHaveBeenCalledWith('AccountEntry');
});

test('opens the focused preferences panel without routing through profile identity', () => {
  const close = jest.fn();
  const preferences = jest.fn();
  const screen = render(<AccountSheet onClose={close} onPreferences={preferences} />);
  fireEvent.press(screen.getByLabelText('Preferences'));
  expect(preferences).toHaveBeenCalledTimes(1);
  expect(close).not.toHaveBeenCalled();
  expect(mockNavigate).not.toHaveBeenCalled();
  fireEvent.press(screen.getByLabelText('Profile'));
  expect(close).toHaveBeenCalledTimes(1);
  expect(mockNavigate).toHaveBeenCalledWith('Profile', { section: 'identity' });
});

test('shows the current home and routes household access after closing the sheet', () => {
  const close = jest.fn();
  const screen = render(<AccountSheet onClose={close} />);
  expect(screen.getByText('alice@example.com')).toBeTruthy();
  expect(screen.getByText('Hopewell')).toBeTruthy();
  expect(screen.queryByLabelText('Switch home')).toBeNull();
  expect(screen.getByText('Guest')).toBeTruthy();
  fireEvent.press(screen.getByLabelText('Household'));
  expect(close).toHaveBeenCalledTimes(1);
  expect(mockNavigate).toHaveBeenCalledWith('Profile', { section: 'household' });
});

test('requires confirmation before sign-out and reports failure without closing', async () => {
  mockSignOut.mockRejectedValueOnce(new Error('offline'));
  const close = jest.fn();
  const screen = render(<AccountSheet onClose={close} />);
  fireEvent.press(screen.getByLabelText('Sign out'));
  expect(mockSignOut).not.toHaveBeenCalled();
  fireEvent.press(screen.getByText('Cancel'));
  expect(screen.queryByLabelText('Confirm sign out on this device')).toBeNull();
  fireEvent.press(screen.getByLabelText('Sign out'));
  await act(async () => fireEvent.press(screen.getByLabelText('Confirm sign out on this device')));
  expect(screen.getByText('Sign-out could not finish. Please try again.')).toBeTruthy();
  expect(close).not.toHaveBeenCalled();
  await act(async () => fireEvent.press(screen.getByLabelText('Confirm sign out on this device')));
  await waitFor(() => expect(close).toHaveBeenCalledTimes(1));
});


test('dashboard and account sheet show saved portraits and immediately reflect replacement or removal', () => {
  mockIdentity = { ...mockIdentity, avatarUri: 'file:///profiles/alice.jpg', avatarColor: '#A0E9FF' };
  const content = () => <><DashboardAccountButton onPress={jest.fn()} /><AccountSheet onClose={jest.fn()} /></>;
  const screen = render(content());
  expect(screen.UNSAFE_getAllByType(Image).map((image) => image.props.source.uri)).toEqual([
    'file:///profiles/alice.jpg', 'file:///profiles/alice.jpg',
  ]);
  mockIdentity = { ...mockIdentity, avatarUri: 'file:///profiles/alice-new.jpg' };
  screen.rerender(content());
  expect(screen.UNSAFE_getAllByType(Image).every((image) => image.props.source.uri === mockIdentity.avatarUri)).toBe(true);
  mockIdentity = { ...mockIdentity, avatarUri: null };
  screen.rerender(content());
  expect(screen.UNSAFE_queryAllByType(Image)).toHaveLength(0);
  expect(screen.getAllByText('AS', { includeHiddenElements: true })).toHaveLength(2);
});

/** Present two verified names, then let the real store accept or reject the destination. */
function openHomePicker() {
  mockDetails.homes = [
    { id: 'home-a', role: 'Guest', name: 'Hopewell' },
    { id: 'home-b', role: 'Member', name: 'Bay House' },
  ];
  const close = jest.fn();
  const screen = render(<AccountSheet onClose={close} />);
  fireEvent.press(screen.getByLabelText('Switch home'));
  return { screen, close };
}

const bayHouse: membership.MembershipSyncResult = {
  homeId: 'home-b', activeMemberId: 'alice',
  household: [{ id: 'alice', userId: 'alice', name: 'Alice', role: 'Member', status: 'home' }],
  devices: [], rooms: [], permissionOverrides: [], roomMembers: [],
};

test('verifies the chosen household before switching and returns to Home', async () => {
  const verify = jest.spyOn(membership, 'syncMembershipFromSupabase').mockResolvedValue(bayHouse);
  const { screen, close } = openHomePicker();
  await act(async () => fireEvent.press(screen.getByLabelText('Switch to Bay House')));
  expect(verify).toHaveBeenCalledWith('alice', 'home-b');
  expect(close).toHaveBeenCalledTimes(1);
  expect(useHomeStore.getState()).toMatchObject({ activeHomeId: 'home-b', accountHomeId: 'home-b', membershipReady: true });
});

test('closing the account before verification cancels a pending switch even if access is later confirmed', async () => {
  let finish!: (snapshot: membership.MembershipSyncResult) => void;
  const verify = jest.spyOn(membership, 'syncMembershipFromSupabase').mockImplementation(() =>
    new Promise((resolve) => { finish = resolve; }));
  const { screen, close } = openHomePicker();
  fireEvent.press(screen.getByLabelText('Switch to Bay House'));
  expect(screen.getByText('Verifying access…')).toBeTruthy();
  expect(useHomeStore.getState().activeHomeId).toBe('home-a');
  fireEvent.press(screen.getByLabelText('Close account'));
  await act(async () => finish(bayHouse));
  expect(verify).toHaveBeenCalledTimes(1);
  expect(close).toHaveBeenCalledTimes(1);
  expect(useHomeStore.getState().activeHomeId).toBe('home-a');
});

test.each(['offline', 'missing', 'role change', 'wrong home'] as const)('preserves the current home on %s', async (reason) => {
  const verify = jest.spyOn(membership, 'syncMembershipFromSupabase');
  if (reason === 'offline') verify.mockRejectedValue(new Error('offline'));
  else if (reason === 'missing') verify.mockResolvedValue(null);
  else if (reason === 'wrong home') verify.mockResolvedValue({ ...bayHouse, homeId: 'home-c' });
  else verify.mockResolvedValue({ ...bayHouse, household: [{ ...bayHouse.household[0], role: 'Guest' }] });
  const { screen, close } = openHomePicker();
  await act(async () => fireEvent.press(screen.getByLabelText('Switch to Bay House')));
  expect(screen.getByRole('alert')).toBeTruthy();
  expect(useHomeStore.getState().activeHomeId).toBe('home-a');
  expect(close).not.toHaveBeenCalled();
  fireEvent.press(screen.getByLabelText('Refresh homes'));
  expect(mockDetails.retry).toHaveBeenCalledTimes(1);
});
