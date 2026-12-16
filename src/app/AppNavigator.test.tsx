import React from "react";
import { AppState, Linking } from "react-native";
import { act, fireEvent, render, waitFor } from "@testing-library/react-native";
import type { NavigationState, PartialState } from '@react-navigation/native';
import type { Session } from "@supabase/supabase-js";
import AsyncStorage from "@react-native-async-storage/async-storage";

const mockGetSession = jest.fn();
const mockSetSession = jest.fn();
const mockExchangeCode = jest.fn();
const mockSignOut = jest.fn();
const mockMembership = jest.fn();
const mockNavigationMount = jest.fn();
let mockNavigationChanged: (state: PartialState<NavigationState>) => void;
const mockModelHomeSyncMount = jest.fn();
const mockModelHomeSyncUnmount = jest.fn();
const mockFeedbackEnabled = jest.fn();
const mockArrivalMount = jest.fn();
const mockPrewarmScene = jest.fn();
const mockNeedsInvitationPasswordSetup = jest.fn();
const mockNeedsPasswordRecoverySetup = jest.fn();
let mockSupabaseAvailable = true;
let mockSceneReady = true;
const mockOpenControls = jest.fn();
let mockAuthChanged: (event: string, session: Session | null) => void;

jest.mock("../services/supabaseClient", () => {
  const client = {
    auth: {
      getSession: () => mockGetSession(),
      setSession: (tokens: unknown) => mockSetSession(tokens),
      exchangeCodeForSession: (code: string) => mockExchangeCode(code),
      signOut: (...args: unknown[]) => mockSignOut(...args),
      onAuthStateChange: (callback: typeof mockAuthChanged) => {
        mockAuthChanged = callback;
        return { data: { subscription: { unsubscribe: jest.fn() } } };
      },
    },
  };
  return {
    /** Exercise offline demo without changing the authenticated client behavior. */
    get supabase() { return mockSupabaseAvailable ? client : null; },
  };
});
jest.mock("../services/membership", () => ({
  ...jest.requireActual("../services/membership"),
  syncMembershipFromSupabase: (...args: unknown[]) => mockMembership(...args),
}));
jest.mock('../services/authFlow', () => ({
  ...jest.requireActual('../services/authFlow'),
  needsInvitationPasswordSetup: (...args: unknown[]) => mockNeedsInvitationPasswordSetup(...args),
}));
jest.mock('../services/passwordRecoverySetup', () => ({ needsPasswordRecoverySetup: (...args: unknown[]) => mockNeedsPasswordRecoverySetup(...args) }));
jest.mock("../services/secureSessionStorage", () => ({
  secureSessionStorage: {
    getItem: jest.fn(async () => null),
    setItem: jest.fn(async () => {}),
    removeItem: jest.fn(async () => {}),
  },
}));
jest.mock('../features/three-d-home/prepareNativeScene', () => ({ prewarmNativeScene: () => mockPrewarmScene() }));
jest.mock("../services/deviceClient", () => ({
  deviceClient: { resetSession: jest.fn() },
}));
jest.mock("../services/cloudRegistry", () => ({
  bootstrapHome: jest.fn(async () => ({})),
}));
jest.mock("@react-navigation/native", () => ({
  DefaultTheme: { colors: {} },
  NavigationContainer: ({ children, onStateChange }: { children: React.ReactNode; onStateChange: typeof mockNavigationChanged }) => {
    mockNavigationChanged = onStateChange;
    require("react").useEffect(() => { mockNavigationMount(); }, []);
    return children;
  },
}));
jest.mock("@react-navigation/native-stack", () => ({
  createNativeStackNavigator: () => ({
    Navigator: ({ children }: { children: React.ReactNode }) => children,
    /** Expose registration only; private screens stay unmounted in auth tests. */
    Screen: ({ name, children }: { name: string; children?: () => React.ReactNode }) => {
      // Exercise the root handoff without mounting the WebView or private routes.
      const { useSceneArrival } = require('../features/arrival/ArrivalContext');
      useSceneArrival(mockSceneReady ? 'ready' : 'loading', name, name === 'Main', mockOpenControls);
      const accountContent = name === 'HomeAccess' || name === 'AccountSecurity' || name === 'PasswordRecovery' ? children?.() : null;
      return require("react").createElement(require("react-native").View, {
        testID: `registered-route-${name}`,
      }, accountContent);
    },
  }),
}));
jest.mock("@gorhom/bottom-sheet", () => ({
  BottomSheetModalProvider: ({ children }: { children: React.ReactNode }) =>
    children,
}));
jest.mock("../components/command-feedback/CommandFeedbackProvider", () => ({
  __esModule: true,
  /** Capture the privacy gate without mounting command subscriptions or a portal. */
  default: ({ children, enabled }: { children: React.ReactNode; enabled: boolean }) => {
    mockFeedbackEnabled(enabled);
    return children;
  },
}));
jest.mock("../features/three-d-home/ModelHomeSync", () => ({
  __esModule: true,
  /** Observe session remounts without starting model transport subscriptions. */
  default: () => {
    require("react").useEffect(() => {
      mockModelHomeSyncMount();
      return () => mockModelHomeSyncUnmount();
    }, []);
    return null;
  },
}));
jest.mock("../screens/AuthScreen", () => () => null);
jest.mock("../screens/AuthRequiredScreen", () => () => null);
jest.mock("./HomeNavigator", () => () => null);
jest.mock("../screens/DeviceDetailScreen", () => () => null);
jest.mock("../screens/RoomScreen", () => () => null);
jest.mock("../screens/NotificationsScreen", () => () => null);
jest.mock("../screens/ProfileScreen", () => () => null);
jest.mock('../screens/AccountSecurityScreen', () => ({
  __esModule: true,
  /** Exercise route exit without coupling navigation privacy tests to session RPC fixtures. */
  default: ({ onBack }: { onBack: () => void }) => {
    const { View, Text, Pressable } = require('react-native');
    return <View><Text>Account-only security</Text><Pressable accessibilityRole="button" accessibilityLabel="Go back" onPress={onBack}><Text>Back</Text></Pressable></View>;
  },
}));
jest.mock("../screens/ManageRoomsScreen", () => () => null);
jest.mock("../screens/AutomationBuilderScreen", () => () => null);
jest.mock("../screens/CamerasScreen", () => () => null);
jest.mock("../screens/AuditLogScreen", () => () => null);
jest.mock("../screens/CameraViewerScreen", () => () => null);
jest.mock('../screens/PasswordRecoveryScreen', () => ({
  __esModule: true,
  /** Expose successful completion so admission must perform a fresh policy read. */
  default: ({ onComplete, purpose }: { onComplete: () => void; purpose: string }) => {
    const { Pressable, Text, View } = require('react-native');
    return <View><Text>{`Credential purpose: ${purpose}`}</Text><Pressable accessibilityRole="button" onPress={onComplete}><Text>Finish credential setup</Text></Pressable></View>;
  },
}));
jest.mock('../features/home-access/HomeAccessScreen', () => ({
  __esModule: true,
  /** Expose only the safe account shortcut; home invitation behavior has its own integration tests. */
  default: ({ onOpenSecurity }: { onOpenSecurity?: () => void }) => {
    const { Pressable, Text } = require('react-native');
    return onOpenSecurity ? <Pressable accessibilityRole="button" onPress={onOpenSecurity}><Text>Security &amp; sessions</Text></Pressable> : null;
  },
}));
jest.mock('../features/arrival/nativeLaunch', () => ({ hideNativeLaunch: jest.fn() }));
jest.mock('../features/arrival/CinematicArrival', () => ({
  __esModule: true,
  /** Keep gate integration tests independent of decorative animation and responsive presentation. */
  default: ({ status, statusMessage, onRetry, onSignOut, onOpenSecurity, signingOut, signOutError, retrying, onCoveredChange }: {
    status: 'preparing' | 'checking' | 'rendering' | 'ready' | 'inactive' | 'unavailable';
    onCoveredChange: (covered: boolean) => void;
    statusMessage?: string;
    onRetry?: () => void;
    onSignOut?: () => void;
    onOpenSecurity?: () => void;
    retrying?: boolean;
    signingOut?: boolean;
    signOutError?: string | null;
  }) => {
    require('react').useEffect(() => { mockArrivalMount(); }, []);
    require('react').useLayoutEffect(() => { onCoveredChange(status !== 'ready' && status !== 'inactive'); }, [status, onCoveredChange]);
    if (status === 'ready' || status === 'inactive') return null;
    const { View, Text, Pressable } = require('react-native');
    if (status === 'rendering') return <Text testID="cinematic-rendering">Opening VantaHome</Text>;
    return <View testID="home-verification-screen">
      <Text>{statusMessage ?? (status === 'checking' ? 'Verifying your home…' : status === 'preparing' ? 'Preparing your account…' : 'Unable to verify home access.')}</Text>
      {onRetry && <Pressable accessibilityRole="button" accessibilityLabel="Retry" disabled={signingOut || retrying} onPress={onRetry}><Text>Retry</Text></Pressable>}
      {onSignOut && <Pressable accessibilityRole="button" accessibilityLabel="Sign out" disabled={signingOut || retrying} onPress={onSignOut}><Text>{signingOut ? 'Signing out…' : 'Sign out'}</Text></Pressable>}
      {onOpenSecurity && <Pressable accessibilityRole="button" disabled={signingOut || retrying} onPress={onOpenSecurity}><Text>Security &amp; sessions</Text></Pressable>}
      {signOutError && <Text>{signOutError}</Text>}
    </View>;
  },
}));

import AppNavigator from "./AppNavigator";
import PasswordRecoveryScreen from '../screens/PasswordRecoveryScreen';
import CinematicArrival from '../features/arrival/CinematicArrival';
import {
  hydrateHomeAccount,
  invalidateHomeMembership,
  selectVisibleDevices,
  useHomeStore,
} from "../store/useHomeStore";
import { deviceClient } from "../services/deviceClient";
import { applyMembershipSnapshot, type MembershipSyncResult } from "../services/membership";
import { bootstrapHome } from '../services/cloudRegistry';

const sessionFor = (id: string) =>
  ({
    access_token: `test-access-${id}`,
    refresh_token: `test-refresh-${id}`,
    user: { id, email: `${id}@example.test`, user_metadata: {} },
  }) as Session;
const membershipFor = (id: string): MembershipSyncResult => ({
  homeId: `${id}-home`,
  activeMemberId: id,
  household: [{ id, name: id, role: "Owner", status: "home" }],
  roomMembers: [],
  permissionOverrides: [],
  rooms: [{ id: `${id}-room`, name: `${id} room` }],
  devices: [
    {
      id: `${id}-camera`,
      name: "Camera",
      kind: "camera",
      roomId: `${id}-room`,
      isOn: true,
      streamUrl: "https://camera.example.test/live?token=test",
    },
  ],
});

describe("navigation session boundaries", () => {
  const previousThreeDFlag = process.env.EXPO_PUBLIC_ENABLE_3D_HOME;
  let changeAppState: (state: "active" | "inactive" | "background") => void;
  let deliverLink: (event: { url: string }) => void;
  beforeEach(async () => {
    mockSupabaseAvailable = true;
    mockSceneReady = true;
    AppState.currentState = 'active';
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_, callback) => {
      changeAppState = callback;
      return { remove: jest.fn() };
    });
    process.env.EXPO_PUBLIC_ENABLE_3D_HOME = "true";
    jest.clearAllMocks();
    await AsyncStorage.clear();
    await hydrateHomeAccount(null);
    mockGetSession.mockResolvedValue({
      data: { session: sessionFor("alice") },
    });
    mockSignOut.mockResolvedValue({ error: null });
    mockMembership.mockImplementation(async (id: string) => membershipFor(id));
    mockNeedsInvitationPasswordSetup.mockResolvedValue(false);
    mockNeedsPasswordRecoverySetup.mockResolvedValue(false);
    jest.spyOn(Linking, "getInitialURL").mockResolvedValue(null);
    jest
      .spyOn(Linking, "addEventListener")
      .mockImplementation((_, callback) => {
        deliverLink = callback;
        return { remove: jest.fn() } as unknown as ReturnType<
          typeof Linking.addEventListener
        >;
      });
  });
  afterEach(() => {
    mockSupabaseAvailable = true;
    if (previousThreeDFlag === undefined) {
      delete process.env.EXPO_PUBLIC_ENABLE_3D_HOME;
    } else {
      process.env.EXPO_PUBLIC_ENABLE_3D_HOME = previousThreeDFlag;
    }
    jest.restoreAllMocks();
  });


  test('account preparation and verification keep the same arrival component mounted', async () => {
    let finishPreparation: (value: boolean) => void = () => {};
    mockNeedsInvitationPasswordSetup.mockImplementationOnce(() => new Promise((resolve) => { finishPreparation = resolve; }));
    mockMembership.mockImplementationOnce(() => new Promise(() => {}));
    const screen = render(<AppNavigator />);
    await waitFor(() => expect(mockNeedsInvitationPasswordSetup).toHaveBeenCalledWith('alice'));
    expect(screen.getByText('Preparing your account…')).toBeTruthy();
    const mounts = mockArrivalMount.mock.calls.length;
    await act(async () => { finishPreparation(false); });
    expect(screen.getByText('Verifying your home…')).toBeTruthy();
    expect(mockArrivalMount).toHaveBeenCalledTimes(mounts);
    expect(mockPrewarmScene).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('registered-route-Main')).toBeNull();
  });

  test('keeps the same arrival through verified rendering and reveals only the ready renderer', async () => {
    mockSceneReady = false;
    const screen = render(<AppNavigator />);
    await waitFor(() => expect(screen.getByTestId('cinematic-rendering')).toBeTruthy());
    const mounts = mockArrivalMount.mock.calls.length;
    expect(screen.getByTestId('registered-route-Main', { includeHiddenElements: true })).toBeTruthy();
    expect(screen.queryByTestId('registered-route-Main')).toBeNull();
    expect(mockFeedbackEnabled).toHaveBeenLastCalledWith(true);
    mockSceneReady = true;
    screen.rerender(<AppNavigator />);
    await waitFor(() => expect(screen.getByTestId('registered-route-Main')).toBeTruthy());
    expect(screen.queryByTestId('cinematic-rendering')).toBeNull();
    expect(mockArrivalMount).toHaveBeenCalledTimes(mounts);
  });

  test('a new account starts its Home arrival even after the previous account left Home', async () => {
    const screen = render(<AppNavigator />);
    await waitFor(() => expect(screen.getByTestId('registered-route-Main')).toBeTruthy());
    act(() => mockNavigationChanged({ index: 0, routes: [{ name: 'Profile' }] }));
    mockSceneReady = false;
    await act(async () => { mockAuthChanged('SIGNED_IN', sessionFor('bob')); });
    await waitFor(() => expect(screen.getByTestId('cinematic-rendering')).toBeTruthy());
    expect(useHomeStore.getState().accountHomeId).toBe('bob-home');
    expect(screen.queryByTestId('registered-route-Main')).toBeNull();
    mockSceneReady = true;
    screen.rerender(<AppNavigator />);
    await waitFor(() => expect(screen.getByTestId('registered-route-Main')).toBeTruthy());
  });

  test('returning to a previously opened Home keeps navigation usable during renderer reload but still shields access rechecks', async () => {
    const screen = render(<AppNavigator />);
    await waitFor(() => expect(screen.getByTestId('registered-route-Main')).toBeTruthy());
    act(() => mockNavigationChanged({ index: 0, routes: [{ name: 'Main', state: { routes: [{ name: 'Scenes' }] } }] }));
    mockSceneReady = false;
    screen.rerender(<AppNavigator />);
    act(() => mockNavigationChanged({ index: 0, routes: [{ name: 'Main', state: { routes: [{ name: 'Home' }] } }] }));
    expect(screen.queryByTestId('cinematic-rendering')).toBeNull();
    expect(screen.getByTestId('registered-route-Main')).toBeTruthy();

    act(() => invalidateHomeMembership('checking'));
    expect(screen.getByText('Verifying your home…')).toBeTruthy();
    expect(screen.queryByTestId('registered-route-Main')).toBeNull();
    expect(mockFeedbackEnabled).toHaveBeenLastCalledWith(false);
    act(() => invalidateHomeMembership('failed'));
    expect(screen.getByText('Unable to verify home access.')).toBeTruthy();
    expect(screen.queryByTestId('registered-route-Main', { includeHiddenElements: true })).toBeNull();
    act(() => applyMembershipSnapshot(membershipFor('alice'), useHomeStore.getState().sessionEpoch));
    expect(screen.queryByTestId('cinematic-rendering')).toBeNull();
    expect(screen.getByTestId('registered-route-Main')).toBeTruthy();
  });

  test.each(['home', 'session'] as const)('changing the %s scope requires the initial renderer arrival again', async (scope) => {
    const screen = render(<AppNavigator />);
    await waitFor(() => expect(screen.getByTestId('registered-route-Main')).toBeTruthy());
    mockSceneReady = false;
    act(() => { useHomeStore.setState(scope === 'home'
      ? { accountHomeId: 'alice-other-home' }
      : { sessionEpoch: useHomeStore.getState().sessionEpoch + 1 }); });
    expect(screen.getByTestId('cinematic-rendering')).toBeTruthy();
    expect(screen.queryByTestId('registered-route-Main')).toBeNull();
  });

  test('restoring the same account keeps its saved display name and profile preferences', async () => {
    const initial = render(<AppNavigator />);
    await waitFor(() => expect(initial.getByTestId('registered-route-Main')).toBeTruthy());
    act(() => { useHomeStore.getState().setProfile({
      name: 'Alice at home', email: 'outdated@example.test', avatarUri: 'file:///profile/alice.jpg', tempUnit: 'F',
    }); });
    initial.unmount();
    const restoredSession = sessionFor('alice');
    restoredSession.user.user_metadata = { full_name: 'Old metadata name' };
    mockGetSession.mockResolvedValue({ data: { session: restoredSession } });

    const restored = render(<AppNavigator />);
    await waitFor(() => expect(restored.getByTestId('registered-route-Main')).toBeTruthy());
    expect(useHomeStore.getState().profile).toMatchObject({
      name: 'Alice at home', email: 'alice@example.test', avatarUri: 'file:///profile/alice.jpg', tempUnit: 'F',
    });
    expect(useHomeStore.getState().userName).toBe('Alice at home');
  });

  test('account switches initialize a new name without carrying another account profile and restore each local name', async () => {
    const screen = render(<AppNavigator />);
    await waitFor(() => expect(screen.getByTestId('registered-route-Main')).toBeTruthy());
    act(() => { useHomeStore.getState().setProfile({ name: 'Alice at home', avatarUri: 'file:///profile/alice.jpg' }); });
    const bob = sessionFor('bob');
    bob.user.user_metadata = { full_name: { invalid: true }, name: '  Bobby  ' };
    await act(async () => mockAuthChanged('SIGNED_IN', bob));
    await waitFor(() => expect(useHomeStore.getState().activeMemberId).toBe('bob'));
    expect(useHomeStore.getState().profile).toMatchObject({ name: 'Bobby', email: 'bob@example.test' });
    expect(useHomeStore.getState().profile.avatarUri).toBeUndefined();

    await act(async () => mockAuthChanged('SIGNED_IN', sessionFor('alice')));
    await waitFor(() => expect(useHomeStore.getState().activeMemberId).toBe('alice'));
    expect(useHomeStore.getState().profile).toMatchObject({ name: 'Alice at home', avatarUri: 'file:///profile/alice.jpg' });
  });

  test('same-account auth updates refresh the confirmed login email without replacing the local display name', async () => {
    const screen = render(<AppNavigator />);
    await waitFor(() => expect(screen.getByTestId('registered-route-Main')).toBeTruthy());
    act(() => { useHomeStore.getState().setProfile({ name: 'Alice at home' }); });
    const updated = sessionFor('alice');
    updated.user.email = 'alice-new@example.test';
    updated.user.user_metadata = { full_name: 'Old metadata name' };
    await act(async () => mockAuthChanged('USER_UPDATED', updated));
    expect(useHomeStore.getState().profile).toMatchObject({ name: 'Alice at home', email: 'alice-new@example.test' });
    expect(deviceClient.resetSession).toHaveBeenCalledTimes(1);
  });

  test('auth updates received during startup supply the latest email after account preparation finishes', async () => {
    let finishPreparation: (value: boolean) => void = () => {};
    mockNeedsInvitationPasswordSetup.mockImplementationOnce(() => new Promise((resolve) => { finishPreparation = resolve; }));
    const screen = render(<AppNavigator />);
    await waitFor(() => expect(mockNeedsInvitationPasswordSetup).toHaveBeenCalledWith('alice'));
    const updated = sessionFor('alice');
    updated.user.email = 'alice-new@example.test';
    updated.user.user_metadata = { full_name: 'Alice New' };
    await act(async () => mockAuthChanged('USER_UPDATED', updated));
    await act(async () => finishPreparation(false));
    await waitFor(() => expect(screen.getByTestId('registered-route-Main')).toBeTruthy());
    expect(useHomeStore.getState().profile).toMatchObject({ name: 'Alice New', email: 'alice-new@example.test' });
  });

  test('unchanged token refreshes do not rewrite the account cache', async () => {
    const screen = render(<AppNavigator />);
    await waitFor(() => expect(screen.getByTestId('registered-route-Main')).toBeTruthy());
    const writes = (AsyncStorage.setItem as jest.Mock).mock.calls.length;
    await act(async () => mockAuthChanged('TOKEN_REFRESHED', sessionFor('alice')));
    expect(AsyncStorage.setItem).toHaveBeenCalledTimes(writes);
  });

  test('failed profile persistence keeps startup gated and can be retried', async () => {
    jest.spyOn(AsyncStorage, 'setItem').mockRejectedValueOnce(new Error('Storage unavailable'));
    const screen = render(<AppNavigator />);
    await waitFor(() => expect(screen.getByText('Unable to save your account on this device.')).toBeTruthy());
    expect(screen.queryByTestId('registered-route-Main')).toBeNull();
    expect(mockMembership).not.toHaveBeenCalled();
    fireEvent.press(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(screen.getByTestId('registered-route-Main')).toBeTruthy());
    expect(useHomeStore.getState().profile.email).toBe('alice@example.test');
  });

  test('a delayed failed profile write cannot gate or replace a newer account', async () => {
    let failWrite: (reason: Error) => void = () => {};
    jest.spyOn(AsyncStorage, 'setItem').mockImplementationOnce(() => new Promise((_, reject) => { failWrite = reject; }));
    const screen = render(<AppNavigator />);
    await waitFor(() => expect(useHomeStore.getState().profile.email).toBe('alice@example.test'));
    await act(async () => mockAuthChanged('SIGNED_IN', sessionFor('bob')));
    await waitFor(() => expect(screen.getByTestId('registered-route-Main')).toBeTruthy());
    await act(async () => failWrite(new Error('Earlier storage failure')));
    expect(screen.queryByText('Unable to save your account on this device.')).toBeNull();
    expect(screen.getByTestId('registered-route-Main')).toBeTruthy();
    expect(useHomeStore.getState().profile).toMatchObject({ name: 'bob', email: 'bob@example.test' });
  });

  test('a newer same-account email update supersedes an earlier failed profile write', async () => {
    let failWrite: (reason: Error) => void = () => {};
    jest.spyOn(AsyncStorage, 'setItem').mockImplementationOnce(() => new Promise((_, reject) => { failWrite = reject; }));
    const screen = render(<AppNavigator />);
    await waitFor(() => expect(useHomeStore.getState().profile.email).toBe('alice@example.test'));
    const updated = sessionFor('alice');
    updated.user.email = 'alice-new@example.test';
    await act(async () => mockAuthChanged('USER_UPDATED', updated));
    await waitFor(() => expect(screen.getByTestId('registered-route-Main')).toBeTruthy());
    await act(async () => failWrite(new Error('Superseded storage failure')));
    expect(screen.queryByText('Unable to save your account on this device.')).toBeNull();
    expect(screen.getByTestId('registered-route-Main')).toBeTruthy();
    expect(useHomeStore.getState().profile.email).toBe('alice-new@example.test');
  });

  test('an unchanged token event still waits for an in-flight profile save before opening Home', async () => {
    let failWrite: (reason: Error) => void = () => {};
    jest.spyOn(AsyncStorage, 'setItem').mockImplementationOnce(() => new Promise((_, reject) => { failWrite = reject; }));
    const screen = render(<AppNavigator />);
    await waitFor(() => expect(useHomeStore.getState().profile.email).toBe('alice@example.test'));
    await act(async () => mockAuthChanged('TOKEN_REFRESHED', sessionFor('alice')));
    expect(screen.queryByTestId('registered-route-Main')).toBeNull();
    await act(async () => failWrite(new Error('Storage unavailable')));
    await waitFor(() => expect(screen.getByText('Unable to save your account on this device.')).toBeTruthy());
    expect(screen.queryByTestId('registered-route-Main')).toBeNull();
  });

  test('a warm check retains hidden Home but immediately removes all shared control runtimes', async () => {
    const screen = render(<AppNavigator />);
    await waitFor(() => expect(screen.getByTestId('registered-route-Main')).toBeTruthy());
    act(() => { invalidateHomeMembership('checking'); });
    expect(screen.getByText('Verifying your home…')).toBeTruthy();
    expect(screen.getByTestId('registered-route-Main', { includeHiddenElements: true })).toBeTruthy();
    expect(screen.queryByTestId('registered-route-Main')).toBeNull();
    expect(selectVisibleDevices(useHomeStore.getState())).toEqual([]);
    expect(mockFeedbackEnabled).toHaveBeenLastCalledWith(false);
    expect(mockModelHomeSyncUnmount).toHaveBeenCalledTimes(1);
    act(() => { applyMembershipSnapshot(membershipFor('alice'), useHomeStore.getState().sessionEpoch); });
    expect(screen.getByTestId('registered-route-Main')).toBeTruthy();
    expect(screen.queryByTestId('home-verification-screen')).toBeNull();
  });

  test.each(['failed', 'missing', 'blocked'] as const)('a %s check discards the retained route and later checking cannot resurrect it', async (reason) => {
    const screen = render(<AppNavigator />);
    await waitFor(() => expect(screen.getByTestId('registered-route-Main')).toBeTruthy());
    act(() => { invalidateHomeMembership('checking'); });
    expect(screen.getByTestId('registered-route-Main', { includeHiddenElements: true })).toBeTruthy();
    act(() => { invalidateHomeMembership(reason); });
    expect(screen.queryByTestId('registered-route-Main', { includeHiddenElements: true })).toBeNull();
    act(() => { invalidateHomeMembership('checking'); });
    expect(screen.queryByTestId('registered-route-Main', { includeHiddenElements: true })).toBeNull();
  });

  test('verification started before background cannot overwrite newly checked foreground grants', async () => {
    let finishOld: (value: MembershipSyncResult) => void = () => {};
    mockMembership.mockImplementationOnce(() => new Promise((resolve) => { finishOld = resolve; }));
    const screen = render(<AppNavigator />);
    await waitFor(() => expect(mockMembership).toHaveBeenCalled());
    act(() => { changeAppState('background'); invalidateHomeMembership('checking'); });
    act(() => { changeAppState('active'); });
    const fresh = membershipFor('alice');
    fresh.household[0].role = 'Guest';
    fresh.roomMembers = [{ memberId: 'alice', roomIds: [] }];
    act(() => { applyMembershipSnapshot(fresh, useHomeStore.getState().sessionEpoch); });
    await act(async () => { finishOld(membershipFor('alice')); });
    expect(useHomeStore.getState().household[0].role).toBe('Guest');
    expect(screen.getByTestId('registered-route-Main')).toBeTruthy();
  });

  test("offline demo keeps sibling keys distinct and resets both components only for a new session scope", async () => {
    mockSupabaseAvailable = false;
    const consoleError = jest.spyOn(console, "error").mockImplementation(() => {});
    const screen = render(<AppNavigator />);
    await waitFor(() => expect(screen.getByTestId("registered-route-Main")).toBeTruthy());
    expect(screen.getByTestId("registered-route-AccountEntry")).toBeTruthy();
    expect(screen.queryByTestId("registered-route-ThreeDHome")).toBeNull();
    expect(screen.queryByTestId("registered-route-Onboarding")).toBeNull();
    expect(mockNavigationMount).toHaveBeenCalledTimes(1);
    expect(mockModelHomeSyncMount).toHaveBeenCalledTimes(1);
    expect(mockGetSession).not.toHaveBeenCalled();

    act(() => { useHomeStore.setState({ activeHomeId: "demo-home" }); });
    expect(mockNavigationMount).toHaveBeenCalledTimes(1);
    expect(mockModelHomeSyncMount).toHaveBeenCalledTimes(1);

    act(() => {
      useHomeStore.setState({ sessionEpoch: useHomeStore.getState().sessionEpoch + 1 });
    });
    expect(mockNavigationMount).toHaveBeenCalledTimes(2);
    expect(mockModelHomeSyncMount).toHaveBeenCalledTimes(2);
    expect(consoleError.mock.calls.filter(([message]) =>
      String(message).includes("Encountered two children with the same key"),
    )).toEqual([]);
  });

  test('demo hydration failure shows a retry without mounting the model or private routes', async () => {
    mockSupabaseAvailable = false;
    jest.mocked(AsyncStorage.getItem).mockRejectedValueOnce(new Error('Storage unavailable'));
    const screen = render(<AppNavigator />);
    await waitFor(() => expect(screen.getByText('Saved home data is unavailable.')).toBeTruthy());
    expect(mockModelHomeSyncMount).not.toHaveBeenCalled();
    expect(mockNavigationMount).not.toHaveBeenCalled();
    expect(screen.queryByText('Sign out')).toBeNull();
    fireEvent.press(screen.getByText('Retry'));
    await waitFor(() => expect(screen.getByTestId('registered-route-Main')).toBeTruthy());
    expect(screen.queryByText('Saved home data is unavailable.')).toBeNull();
  });

  test('authenticated hydration failure keeps household routes closed until retry succeeds', async () => {
    jest.mocked(AsyncStorage.getItem).mockRejectedValueOnce(new Error('Storage unavailable'));
    const screen = render(<AppNavigator />);
    await waitFor(() => expect(screen.getByText('Saved account data is unavailable.')).toBeTruthy());
    expect(screen.getByText('Sign out')).toBeTruthy();
    expect(mockNavigationMount).not.toHaveBeenCalled();
    expect(mockMembership).not.toHaveBeenCalled();
    fireEvent.press(screen.getByText('Retry'));
    await waitFor(() => expect(screen.getByTestId('registered-route-Main')).toBeTruthy());
    expect(useHomeStore.getState().authenticatedUserId).toBe('alice');
    expect(mockMembership).toHaveBeenCalledWith('alice');
  });

  test('a late hydration error from a previous account cannot replace the current home', async () => {
    let fail: (error: Error) => void = () => {};
    jest.mocked(AsyncStorage.getItem).mockImplementationOnce(() => new Promise((_, reject) => { fail = reject; }));
    const screen = render(<AppNavigator />);
    await waitFor(() => expect(useHomeStore.getState().authenticatedUserId).toBe('alice'));
    await act(async () => { mockAuthChanged('SIGNED_IN', sessionFor('bob')); });
    await waitFor(() => expect(screen.getByTestId('registered-route-Main')).toBeTruthy());
    await act(async () => { fail(new Error('Old account storage failed')); });
    expect(screen.queryByText('Saved account data is unavailable.')).toBeNull();
    expect(useHomeStore.getState().activeMemberId).toBe('bob');
  });

  test("uses a single private Home entry and unmounts it on sign-out", async () => {
    const screen = render(<AppNavigator />);
    await waitFor(() => expect(screen.getByTestId("registered-route-Main")).toBeTruthy());
    expect(screen.queryByTestId("registered-route-AccountEntry")).toBeNull();
    expect(screen.queryByTestId("registered-route-ThreeDHome")).toBeNull();
    expect(screen.queryByTestId("registered-route-Onboarding")).toBeNull();
    await act(async () => {
      mockAuthChanged("SIGNED_OUT", null);
    });
    expect(screen.queryByTestId("registered-route-Main", { includeHiddenElements: true })).toBeNull();
    expect(screen.getByTestId("registered-route-Auth")).toBeTruthy();
  });

  test('registers Home ownership only while the signed-in person has an eligible verified membership', async () => {
    const screen = render(<AppNavigator />);
    await waitFor(() => expect(screen.getByTestId('registered-route-OwnershipTransfer')).toBeTruthy());
    act(() => { useHomeStore.setState((state) => ({ household: state.household.map((person) => ({ ...person, role: 'Tenant' })) })); });
    expect(screen.queryByTestId('registered-route-OwnershipTransfer')).toBeNull();
    act(() => { useHomeStore.setState((state) => ({ household: state.household.map((person) => ({ ...person, role: 'Member' })) })); });
    expect(screen.getByTestId('registered-route-OwnershipTransfer')).toBeTruthy();
    act(() => { invalidateHomeMembership('checking'); });
    expect(screen.queryByTestId('registered-route-OwnershipTransfer')).toBeNull();
  });

  test("the 3D shell is the first private route and retains features when graphics are disabled", async () => {
    process.env.EXPO_PUBLIC_ENABLE_3D_HOME = "false";
    const screen = render(<AppNavigator />);
    await waitFor(() =>
      expect(useHomeStore.getState().membershipReady).toBe(true),
    );
    expect(screen.getByTestId("registered-route-Main")).toBeTruthy();
    expect(screen.getAllByTestId(/^registered-route-/)[0].props.testID).toBe('registered-route-Main');
    expect(screen.getByTestId("registered-route-Integrations")).toBeTruthy();
    expect(screen.getByTestId("registered-route-DeviceHealth")).toBeTruthy();
    expect(screen.getByTestId("registered-route-DeviceDetail")).toBeTruthy();
  });

  test("command feedback waits for authentication and verified home access", async () => {
    let finishSession: (value: { data: { session: Session } }) => void = () => {};
    let finishMembership: (value: MembershipSyncResult) => void = () => {};
    mockGetSession.mockImplementationOnce(() => new Promise((resolve) => {
      finishSession = resolve;
    }));
    mockMembership.mockImplementationOnce(() => new Promise((resolve) => {
      finishMembership = resolve;
    }));
    const screen = render(<AppNavigator />);
    expect(mockFeedbackEnabled).not.toHaveBeenCalled();
    expect(mockNavigationMount).not.toHaveBeenCalled();

    await act(async () => { finishSession({ data: { session: sessionFor("alice") } }); });
    await waitFor(() => expect(mockMembership).toHaveBeenCalledWith("alice"));
    expect(screen.getByText("Verifying your home…")).toBeTruthy();
    expect(mockFeedbackEnabled).toHaveBeenLastCalledWith(false);
    expect(mockFeedbackEnabled).not.toHaveBeenCalledWith(true);
    expect(mockNavigationMount).toHaveBeenCalled();

    await act(async () => { finishMembership(membershipFor("alice")); });
    await waitFor(() => expect(mockFeedbackEnabled).toHaveBeenLastCalledWith(true));
    expect(screen.queryByText("Verifying your home…")).toBeNull();
  });

  test("a signed-out launch keeps command feedback disabled", async () => {
    mockGetSession.mockResolvedValueOnce({ data: { session: null } });
    render(<AppNavigator />);
    await waitFor(() => expect(mockFeedbackEnabled).toHaveBeenLastCalledWith(false));
    expect(mockFeedbackEnabled).not.toHaveBeenCalledWith(true);
    expect(mockMembership).not.toHaveBeenCalled();
    expect(mockNavigationMount).toHaveBeenCalled();
    expect(mockModelHomeSyncMount).not.toHaveBeenCalled();
  });

  test('accounts with no membership enter the invitation gate without creating a household', async () => {
    mockMembership.mockResolvedValueOnce(null);
    const screen = render(<AppNavigator />);
    await waitFor(() => expect(screen.queryByText('Verifying your home…')).toBeNull());
    await waitFor(() => expect(screen.getByTestId('registered-route-HomeAccess')).toBeTruthy());
    expect(screen.queryByTestId('registered-route-Main')).toBeNull();
    expect(bootstrapHome).not.toHaveBeenCalled();
    expect(mockFeedbackEnabled).toHaveBeenLastCalledWith(false);
    expect(mockModelHomeSyncMount).not.toHaveBeenCalled();
  });

  test('an account without a home can open Security and return without mounting private routes', async () => {
    mockMembership.mockResolvedValueOnce(null);
    const screen = render(<AppNavigator />);
    await waitFor(() => expect(screen.getByTestId('registered-route-HomeAccess')).toBeTruthy());
    fireEvent.press(screen.getByText('Security & sessions'));
    expect(screen.getByText('Account-only security')).toBeTruthy();
    expect(screen.getByTestId('registered-route-AccountSecurity')).toBeTruthy();
    expect(screen.queryByTestId('registered-route-Profile', { includeHiddenElements: true })).toBeNull();
    expect(screen.queryByTestId('registered-route-Main', { includeHiddenElements: true })).toBeNull();
    expect(mockModelHomeSyncMount).not.toHaveBeenCalled();
    expect(mockFeedbackEnabled).toHaveBeenLastCalledWith(false);
    fireEvent.press(screen.getByRole('button', { name: 'Go back' }));
    expect(screen.getByTestId('registered-route-HomeAccess')).toBeTruthy();
    expect(screen.queryByText('Account-only security')).toBeNull();
    expect(bootstrapHome).not.toHaveBeenCalled();
  });

  test.each(['missing', 'failed', 'blocked'] as const)('lost %s home access retains an isolated account recovery path', async (reason) => {
    const screen = render(<AppNavigator />);
    await waitFor(() => expect(screen.getByTestId('registered-route-Main')).toBeTruthy());
    act(() => { invalidateHomeMembership(reason); });
    fireEvent.press(screen.getByText('Security & sessions'));
    expect(screen.getByText('Account-only security')).toBeTruthy();
    expect(screen.queryByTestId('registered-route-Main', { includeHiddenElements: true })).toBeNull();
    expect(screen.queryByTestId('registered-route-Profile', { includeHiddenElements: true })).toBeNull();
    expect(screen.queryByTestId('home-verification-screen')).toBeNull();
    expect(mockFeedbackEnabled).toHaveBeenLastCalledWith(false);
    expect(mockModelHomeSyncUnmount).toHaveBeenCalledTimes(1);
    expect(selectVisibleDevices(useHomeStore.getState())).toEqual([]);
    fireEvent.press(screen.getByRole('button', { name: 'Go back' }));
    expect(screen.queryByText('Account-only security')).toBeNull();
    expect(reason === 'missing' ? screen.getByTestId('registered-route-HomeAccess') : screen.getByTestId('home-verification-screen')).toBeTruthy();
  });

  test('a late successful home check cannot replace an opened account screen or enable its runtimes', async () => {
    let finishMembership: (value: MembershipSyncResult) => void = () => {};
    mockMembership.mockImplementationOnce(() => new Promise((resolve) => { finishMembership = resolve; }));
    const screen = render(<AppNavigator />);
    await waitFor(() => expect(screen.getByText('Verifying your home…')).toBeTruthy());
    fireEvent.press(screen.getByText('Security & sessions'));
    await act(async () => { finishMembership(membershipFor('alice')); });
    expect(screen.getByText('Account-only security')).toBeTruthy();
    expect(screen.queryByTestId('registered-route-Main', { includeHiddenElements: true })).toBeNull();
    expect(mockModelHomeSyncMount).not.toHaveBeenCalled();
    expect(mockFeedbackEnabled).toHaveBeenLastCalledWith(false);
    fireEvent.press(screen.getByRole('button', { name: 'Go back' }));
    await waitFor(() => expect(screen.getByTestId('registered-route-Main')).toBeTruthy());
    expect(mockModelHomeSyncMount).toHaveBeenCalledTimes(1);
  });

  test('switching accounts closes the old standalone screen and restores the new account gate', async () => {
    mockMembership.mockResolvedValue(null);
    const screen = render(<AppNavigator />);
    await waitFor(() => expect(screen.getByTestId('registered-route-HomeAccess')).toBeTruthy());
    fireEvent.press(screen.getByText('Security & sessions'));
    await act(async () => { mockAuthChanged('SIGNED_IN', sessionFor('bob')); });
    await waitFor(() => expect(mockMembership).toHaveBeenCalledWith('bob'));
    expect(screen.queryByText('Account-only security')).toBeNull();
    expect(screen.getByTestId('registered-route-HomeAccess')).toBeTruthy();
    await act(async () => { mockAuthChanged('SIGNED_IN', sessionFor('alice')); });
    await waitFor(() => expect(screen.getByTestId('registered-route-HomeAccess')).toBeTruthy());
    expect(screen.queryByTestId('registered-route-AccountSecurity')).toBeNull();
  });

  test('credential recovery replaces account security and does not leave a return path around setup', async () => {
    mockMembership.mockResolvedValue(null);
    const screen = render(<AppNavigator />);
    await waitFor(() => expect(screen.getByTestId('registered-route-HomeAccess')).toBeTruthy());
    fireEvent.press(screen.getByText('Security & sessions'));
    await act(async () => { mockAuthChanged('PASSWORD_RECOVERY', sessionFor('alice')); });
    expect(screen.getByTestId('registered-route-PasswordRecovery')).toBeTruthy();
    expect(screen.queryByTestId('registered-route-AccountSecurity')).toBeNull();
    expect(screen.queryByText('Security & sessions')).toBeNull();
    expect(mockModelHomeSyncMount).not.toHaveBeenCalled();
  });

  test('a verified renewal refresh releases the earlier missing-membership gate', async () => {
    mockMembership.mockResolvedValueOnce(null);
    const screen = render(<AppNavigator />);
    await waitFor(() => expect(screen.getByTestId('registered-route-HomeAccess')).toBeTruthy());
    expect(screen.queryByTestId('registered-route-Main')).toBeNull();
    expect(mockModelHomeSyncMount).not.toHaveBeenCalled();
    const renewed = membershipFor('alice');
    renewed.household[0] = { ...renewed.household[0], role: 'Guest', accessExpiresAt: '2099-01-01T12:00:00Z' };
    renewed.roomMembers = [{ memberId: 'alice', roomIds: ['alice-room'] }];
    // The runtime installs the same authoritative snapshot on its timer or foreground refresh.
    act(() => { expect(applyMembershipSnapshot(renewed, useHomeStore.getState().sessionEpoch)).toBe(true); });
    expect(screen.getByTestId('registered-route-Main')).toBeTruthy();
    expect(screen.queryByTestId('registered-route-HomeAccess')).toBeNull();
    expect(mockModelHomeSyncMount).toHaveBeenCalledTimes(1);
    expect(mockFeedbackEnabled).toHaveBeenLastCalledWith(true);
    expect(bootstrapHome).not.toHaveBeenCalled();
  });

  test('a stale renewal snapshot cannot release another account from the invitation gate', async () => {
    mockMembership.mockResolvedValue(null);
    const screen = render(<AppNavigator />);
    await waitFor(() => expect(screen.getByTestId('registered-route-HomeAccess')).toBeTruthy());
    const oldEpoch = useHomeStore.getState().sessionEpoch;
    await act(async () => { mockAuthChanged('SIGNED_IN', sessionFor('bob')); });
    await waitFor(() => expect(mockMembership).toHaveBeenCalledWith('bob'));
    act(() => { expect(applyMembershipSnapshot(membershipFor('alice'), oldEpoch)).toBe(false); });
    expect(screen.getByTestId('registered-route-HomeAccess')).toBeTruthy();
    expect(screen.queryByTestId('registered-route-Main')).toBeNull();
    expect(mockFeedbackEnabled).toHaveBeenLastCalledWith(false);
  });

  test('private routes are not mounted before membership verification finishes', async () => {
    mockMembership.mockImplementationOnce(() => new Promise(() => {}));
    const screen = render(<AppNavigator />);
    await waitFor(() => expect(screen.getByText('Verifying your home…')).toBeTruthy());
    expect(screen.queryByTestId('registered-route-Main', { includeHiddenElements: true })).toBeNull();
    expect(mockModelHomeSyncMount).not.toHaveBeenCalled();
  });

  test('authenticated virtual homes mount the model clock only after verification and remove it when access is revoked', async () => {
    let finishMembership: (value: MembershipSyncResult) => void = () => {};
    mockMembership.mockImplementationOnce(() => new Promise((resolve) => { finishMembership = resolve; }));
    const screen = render(<AppNavigator />);
    await waitFor(() => expect(screen.getByText('Verifying your home…')).toBeTruthy());
    expect(mockModelHomeSyncMount).not.toHaveBeenCalled();
    const result = membershipFor('alice');
    result.rooms = [{ id: 'alice-room', name: 'Grounds', modelRoomId: 'grounds' }];
    result.devices = [{ id: 'alice-gate', name: 'Gate', kind: 'gate', roomId: 'alice-room', modelDeviceId: 'entry-gate', simulationOnly: true, isOn: false }];
    await act(async () => { finishMembership(result); });
    await waitFor(() => expect(screen.getByTestId('registered-route-Main')).toBeTruthy());
    expect(mockModelHomeSyncMount).toHaveBeenCalledTimes(1);
    expect(useHomeStore.getState().devices[0].simulationOnly).toBe(true);
    act(() => { useHomeStore.setState({ membershipReady: false, activeHomeId: null }); });
    expect(mockModelHomeSyncUnmount).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId('registered-route-Main')).toBeNull();
  });

  test('a canonical invitation link opens the inbox for an existing member without exchanging credentials', async () => {
    const screen = render(<AppNavigator />);
    await waitFor(() => expect(screen.getByTestId('registered-route-Main')).toBeTruthy());
    await act(async () => { deliverLink({ url: 'vantahome://join-home' }); });
    expect(screen.getByTestId('registered-route-HomeAccess')).toBeTruthy();
    expect(screen.queryByTestId('registered-route-Main')).toBeNull();
    expect(mockFeedbackEnabled).toHaveBeenLastCalledWith(false);
    expect(mockExchangeCode).not.toHaveBeenCalled();
    expect(mockSetSession).not.toHaveBeenCalled();
  });

  test('an invitation URL carrying tokens cannot alter the authenticated navigation state', async () => {
    const screen = render(<AppNavigator />);
    await waitFor(() => expect(screen.getByTestId('registered-route-Main')).toBeTruthy());
    await act(async () => { deliverLink({ url: 'vantahome://join-home#access_token=other&refresh_token=other' }); });
    expect(screen.getByTestId('registered-route-Main')).toBeTruthy();
    expect(screen.queryByTestId('registered-route-HomeAccess')).toBeNull();
    expect(mockExchangeCode).not.toHaveBeenCalled();
    expect(mockSetSession).not.toHaveBeenCalled();
  });

  test("password recovery hides feedback even for an already verified account", async () => {
    render(<AppNavigator />);
    await waitFor(() => expect(mockFeedbackEnabled).toHaveBeenLastCalledWith(true));
    const mounts = mockNavigationMount.mock.calls.length;
    await act(async () => { mockAuthChanged("PASSWORD_RECOVERY", sessionFor("alice")); });
    expect(useHomeStore.getState().authTaskBlockingHome).toBe(true);
    expect(useHomeStore.getState().membershipReady).toBe(false);
    expect(selectVisibleDevices(useHomeStore.getState())).toEqual([]);
    expect(mockFeedbackEnabled).toHaveBeenLastCalledWith(false);
    expect(mockNavigationMount).toHaveBeenCalledTimes(mounts);
    expect(mockModelHomeSyncUnmount).toHaveBeenCalledTimes(1);
  });

  test('unfinished invitation password setup resumes on launch before household access', async () => {
    mockNeedsInvitationPasswordSetup.mockResolvedValueOnce(true);
    const screen = render(<AppNavigator />);
    await waitFor(() => expect(screen.getByTestId('registered-route-PasswordRecovery')).toBeTruthy());
    expect(mockNeedsInvitationPasswordSetup).toHaveBeenCalledWith('alice');
    expect(mockMembership).not.toHaveBeenCalled();
    expect(screen.queryByTestId('registered-route-Main')).toBeNull();
    expect(mockFeedbackEnabled).toHaveBeenLastCalledWith(false);
    expect(mockModelHomeSyncMount).not.toHaveBeenCalled();
  });

  test('an unreadable invitation marker keeps home blocked behind a truthful setup retry', async () => {
    mockNeedsInvitationPasswordSetup.mockRejectedValueOnce(new Error('Secure storage is unavailable.'));
    const screen = render(<AppNavigator />);
    await waitFor(() => expect(screen.getByText('Unable to verify account setup.')).toBeTruthy());
    expect(mockMembership).not.toHaveBeenCalled();
    expect(screen.queryByTestId('registered-route-Main')).toBeNull();
    expect(screen.queryByTestId('registered-route-PasswordRecovery')).toBeNull();
    expect(screen.queryByText('Security & sessions')).toBeNull();
    expect(useHomeStore.getState().authTaskBlockingHome).toBe(true);
    fireEvent.press(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(screen.getByTestId('registered-route-Main')).toBeTruthy());
    expect(useHomeStore.getState().authTaskBlockingHome).toBe(false);
  });

  test('an unfinished password recovery resumes before membership and requires a fresh policy after completion', async () => {
    mockNeedsPasswordRecoverySetup.mockResolvedValueOnce(true);
    const screen = render(<AppNavigator />);
    await waitFor(() => expect(screen.getByTestId('registered-route-PasswordRecovery')).toBeTruthy());
    expect(screen.getByText('Credential purpose: recovery')).toBeTruthy();
    expect(mockMembership).not.toHaveBeenCalled();
    expect(useHomeStore.getState().authTaskBlockingHome).toBe(true);
    expect(applyMembershipSnapshot(membershipFor('alice'), useHomeStore.getState().sessionEpoch)).toBe(false);
    expect(screen.queryByText('Security & sessions')).toBeNull();
    fireEvent.press(screen.getByRole('button', { name: 'Finish credential setup' }));
    await waitFor(() => expect(screen.getByTestId('registered-route-Main')).toBeTruthy());
    expect(mockMembership).toHaveBeenCalledTimes(1);
    expect(useHomeStore.getState().authTaskBlockingHome).toBe(false);
  });

  test('invitation password enrollment takes priority when both setup records need completion', async () => {
    mockNeedsInvitationPasswordSetup.mockResolvedValueOnce(true);
    mockNeedsPasswordRecoverySetup.mockResolvedValueOnce(true).mockResolvedValueOnce(true);
    const screen = render(<AppNavigator />);
    await waitFor(() => expect(screen.getByText('Credential purpose: invitation')).toBeTruthy());
    expect(mockMembership).not.toHaveBeenCalled();
    expect(useHomeStore.getState().authTaskBlockingHome).toBe(true);
    fireEvent.press(screen.getByRole('button', { name: 'Finish credential setup' }));
    await waitFor(() => expect(screen.getByText('Credential purpose: recovery')).toBeTruthy());
    expect(mockMembership).not.toHaveBeenCalled();
    expect(useHomeStore.getState().authTaskBlockingHome).toBe(true);
    fireEvent.press(screen.getByRole('button', { name: 'Finish credential setup' }));
    await waitFor(() => expect(screen.getByTestId('registered-route-HomeAccess')).toBeTruthy());
    expect(mockMembership).toHaveBeenCalledTimes(1);
    expect(useHomeStore.getState().authTaskBlockingHome).toBe(false);
  });

  test('completion reads the current SDK session when sign-out precedes its event', async () => {
    mockNeedsPasswordRecoverySetup.mockResolvedValueOnce(true);
    const screen = render(<AppNavigator />);
    await waitFor(() => expect(screen.getByTestId('registered-route-PasswordRecovery')).toBeTruthy());
    mockGetSession.mockResolvedValueOnce({ data: { session: null }, error: null });
    fireEvent.press(screen.getByRole('button', { name: 'Finish credential setup' }));
    await waitFor(() => expect(screen.getByTestId('registered-route-Auth')).toBeTruthy());
    expect(useHomeStore.getState().authenticatedUserId).toBeNull();
    expect(mockMembership).not.toHaveBeenCalled();
    expect(screen.queryByTestId('registered-route-PasswordRecovery')).toBeNull();
  });

  test('an old credential completion cannot rehydrate a replacement signed-in account', async () => {
    mockNeedsPasswordRecoverySetup.mockResolvedValueOnce(true);
    const screen = render(<AppNavigator />);
    await waitFor(() => expect(screen.getByTestId('registered-route-PasswordRecovery')).toBeTruthy());
    const oldCompletion = screen.UNSAFE_getByType(PasswordRecoveryScreen).props.onComplete as () => void;
    await act(async () => { mockAuthChanged('SIGNED_OUT', null); });
    await act(async () => { mockAuthChanged('SIGNED_IN', sessionFor('bob')); });
    await waitFor(() => expect(useHomeStore.getState().activeHomeId).toBe('bob-home'));
    const epoch = useHomeStore.getState().sessionEpoch;
    const reads = mockGetSession.mock.calls.length;
    await act(async () => { oldCompletion(); });
    expect(mockGetSession).toHaveBeenCalledTimes(reads);
    expect(useHomeStore.getState().sessionEpoch).toBe(epoch);
    expect(screen.getByTestId('registered-route-Main')).toBeTruthy();
  });

  test('failure to read continuity after completion stays blocked until a scoped retry', async () => {
    mockNeedsPasswordRecoverySetup.mockResolvedValueOnce(true).mockRejectedValueOnce(new Error('Storage unavailable'));
    const screen = render(<AppNavigator />);
    await waitFor(() => expect(screen.getByTestId('registered-route-PasswordRecovery')).toBeTruthy());
    fireEvent.press(screen.getByRole('button', { name: 'Finish credential setup' }));
    await waitFor(() => expect(screen.getByText('Unable to verify account setup.')).toBeTruthy());
    expect(mockMembership).not.toHaveBeenCalled();
    expect(useHomeStore.getState().authTaskBlockingHome).toBe(true);
    fireEvent.press(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(screen.getByTestId('registered-route-Main')).toBeTruthy());
    expect(useHomeStore.getState().authTaskBlockingHome).toBe(false);
  });

  test('unreadable password recovery stays blocked and cannot silently become ordinary sign-in', async () => {
    mockNeedsPasswordRecoverySetup.mockRejectedValueOnce(new Error('Storage unavailable'));
    const screen = render(<AppNavigator />);
    await waitFor(() => expect(screen.getByText('Unable to verify account setup.')).toBeTruthy());
    expect(mockMembership).not.toHaveBeenCalled();
    expect(useHomeStore.getState().authTaskBlockingHome).toBe(true);
    expect(mockModelHomeSyncMount).not.toHaveBeenCalled();
  });

  test('an ambiguous recovery callback rechecks saved setup despite intentionally clearing home authority', async () => {
    const screen = render(<AppNavigator />);
    await waitFor(() => expect(screen.getByTestId('registered-route-Main')).toBeTruthy());
    let finish: (value: Session | null) => void = () => {};
    const authFlow = require('../services/authFlow') as typeof import('../services/authFlow');
    jest.spyOn(authFlow, 'completeAuthCallback').mockImplementationOnce(async (_url, onRecovery) => {
      onRecovery?.();
      return new Promise((resolve) => { finish = resolve; });
    });
    await act(async () => { deliverLink({ url: 'vantahome://auth-callback?code=recovery' }); });
    expect(screen.getByTestId('registered-route-PasswordRecovery')).toBeTruthy();
    expect(useHomeStore.getState().activeHomeId).toBeNull();
    expect(useHomeStore.getState().authTaskBlockingHome).toBe(true);
    mockNeedsPasswordRecoverySetup.mockResolvedValueOnce(true);
    await act(async () => { finish(null); });
    await waitFor(() => expect(mockNeedsPasswordRecoverySetup).toHaveBeenCalledTimes(2));
    expect(screen.getByTestId('registered-route-PasswordRecovery')).toBeTruthy();
    expect(screen.queryByTestId('registered-route-Main', { includeHiddenElements: true })).toBeNull();
    expect(mockMembership).toHaveBeenCalledTimes(1);
  });

  test('an old recovery callback cannot restart account preparation after switching people', async () => {
    const screen = render(<AppNavigator />);
    await waitFor(() => expect(screen.getByTestId('registered-route-Main')).toBeTruthy());
    let finish: (value: Session | null) => void = () => {};
    const authFlow = require('../services/authFlow') as typeof import('../services/authFlow');
    jest.spyOn(authFlow, 'completeAuthCallback').mockImplementationOnce(async (_url, onRecovery) => {
      onRecovery?.();
      return new Promise((resolve) => { finish = resolve; });
    });
    await act(async () => { deliverLink({ url: 'vantahome://auth-callback?code=recovery' }); });
    await act(async () => { mockAuthChanged('SIGNED_IN', sessionFor('bob')); });
    await waitFor(() => expect(useHomeStore.getState().activeHomeId).toBe('bob-home'));
    const epoch = useHomeStore.getState().sessionEpoch;
    await act(async () => { finish(null); });
    expect(useHomeStore.getState().sessionEpoch).toBe(epoch);
    expect(screen.getByTestId('registered-route-Main')).toBeTruthy();
    expect(screen.queryByTestId('registered-route-PasswordRecovery')).toBeNull();
    expect(mockNeedsPasswordRecoverySetup).toHaveBeenCalledTimes(2);
  });

  test('a slow enrollment check for another account cannot replace the current navigation', async () => {
    let finish: (value: boolean) => void = () => {};
    mockNeedsInvitationPasswordSetup.mockImplementationOnce(() => new Promise((resolve) => { finish = resolve; }));
    const screen = render(<AppNavigator />);
    await waitFor(() => expect(mockNeedsInvitationPasswordSetup).toHaveBeenCalledWith('alice'));
    await act(async () => { mockAuthChanged('SIGNED_IN', sessionFor('bob')); });
    await waitFor(() => expect(screen.getByTestId('registered-route-Main')).toBeTruthy());
    await act(async () => { finish(true); });
    expect(useHomeStore.getState().authenticatedUserId).toBe('bob');
    expect(screen.queryByTestId('registered-route-PasswordRecovery')).toBeNull();
  });

  test('password setup for a previous identity cannot follow a different signed-in account', async () => {
    const screen = render(<AppNavigator />);
    await waitFor(() => expect(mockFeedbackEnabled).toHaveBeenLastCalledWith(true));
    await act(async () => { mockAuthChanged('PASSWORD_RECOVERY', sessionFor('alice')); });
    expect(screen.getByTestId('registered-route-PasswordRecovery')).toBeTruthy();
    await act(async () => { mockAuthChanged('SIGNED_IN', sessionFor('bob')); });
    await waitFor(() => expect(useHomeStore.getState().activeMemberId).toBe('bob'));
    expect(screen.queryByTestId('registered-route-PasswordRecovery')).toBeNull();
    expect(screen.getByTestId('registered-route-Main')).toBeTruthy();
  });

  test("an unsolicited token callback cannot replace an existing account", async () => {
    render(<AppNavigator />);
    await waitFor(() =>
      expect(useHomeStore.getState().membershipReady).toBe(true),
    );
    await act(async () => {
      deliverLink({
        url: "vantahome://auth-callback#access_token=other&refresh_token=other",
      });
    });
    expect(mockSetSession).not.toHaveBeenCalled();
    expect(mockExchangeCode).not.toHaveBeenCalled();
    expect(useHomeStore.getState().authenticatedUserId).toBe("alice");
  });

  test("sign-out clears data immediately and sign-in installs only the new registry", async () => {
    render(<AppNavigator />);
    await waitFor(() =>
      expect(useHomeStore.getState().membershipReady).toBe(true),
    );
    expect(selectVisibleDevices(useHomeStore.getState())[0].id).toBe(
      "alice-camera",
    );
    expect(mockFeedbackEnabled).toHaveBeenLastCalledWith(true);
    await act(async () => {
      mockAuthChanged("SIGNED_OUT", null);
      expect(useHomeStore.getState().devices).toEqual([]);
      expect(useHomeStore.getState().profile.email).toBeUndefined();
    });
    expect(mockFeedbackEnabled).toHaveBeenLastCalledWith(false);
    await act(async () => {
      mockAuthChanged("SIGNED_IN", sessionFor("bob"));
    });
    await waitFor(() =>
      expect(useHomeStore.getState().activeMemberId).toBe("bob"),
    );
    expect(
      selectVisibleDevices(useHomeStore.getState()).map((device) => device.id),
    ).toEqual(["bob-camera"]);
    expect(mockFeedbackEnabled).toHaveBeenLastCalledWith(true);
    expect(deviceClient.resetSession).toHaveBeenCalledTimes(3);
  });

  test("a slow response for an old login cannot revive its household", async () => {
    let finish: (value: MembershipSyncResult) => void = () => {};
    mockMembership.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          finish = resolve;
        }),
    );
    render(<AppNavigator />);
    await waitFor(() => expect(mockMembership).toHaveBeenCalledWith("alice"));
    await act(async () => {
      mockAuthChanged("SIGNED_IN", sessionFor("bob"));
    });
    await waitFor(() =>
      expect(useHomeStore.getState().activeMemberId).toBe("bob"),
    );
    await act(async () => {
      finish(membershipFor("alice"));
    });
    expect(useHomeStore.getState().activeHomeId).toBe("bob-home");
  });

  test("failed membership leaves private content gated with a working retry", async () => {
    mockMembership.mockRejectedValueOnce(new Error("Offline"));
    const screen = render(<AppNavigator />);
    await waitFor(() =>
      expect(screen.getByText("Unable to verify home access.")).toBeTruthy(),
    );
    expect(screen.getByText("Retry")).toBeTruthy();
    expect(screen.getByText("Sign out")).toBeTruthy();
    expect(selectVisibleDevices(useHomeStore.getState())).toEqual([]);
    expect(mockFeedbackEnabled).toHaveBeenLastCalledWith(false);
    expect(mockFeedbackEnabled).not.toHaveBeenCalledWith(true);
    fireEvent.press(screen.getByText("Retry"));
    await waitFor(() => expect(mockFeedbackEnabled).toHaveBeenLastCalledWith(true));
    expect(screen.queryByText("Unable to verify home access.")).toBeNull();
  });

  test('Retry restarts a stalled verification and ignores the replaced response', async () => {
    let finishOld: (value: MembershipSyncResult | null) => void = () => {};
    mockMembership.mockImplementationOnce(() => new Promise((resolve) => { finishOld = resolve; }));
    const screen = render(<AppNavigator />);
    await waitFor(() => expect(screen.getByText('Verifying your home…')).toBeTruthy());
    expect(screen.getByTestId('home-verification-screen')).toBeTruthy();
    expect(mockModelHomeSyncMount).not.toHaveBeenCalled();
    fireEvent.press(screen.getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(screen.getByTestId('registered-route-Main')).toBeTruthy());
    await act(async () => { finishOld(null); });
    expect(screen.queryByTestId('home-verification-screen')).toBeNull();
    expect(screen.queryByTestId('registered-route-HomeAccess')).toBeNull();
    expect(mockMembership).toHaveBeenCalledTimes(2);
    expect(mockModelHomeSyncMount).toHaveBeenCalledTimes(1);
    expect(useHomeStore.getState().activeHomeId).toBe('alice-home');
  });

  test('verification sign-out prevents duplicate requests, exposes failure, and permits another attempt', async () => {
    let failSignOut: (error: Error) => void = () => {};
    mockMembership.mockRejectedValue(new Error('Offline'));
    mockSignOut.mockImplementationOnce(() => new Promise((_, reject) => { failSignOut = reject; }));
    const screen = render(<AppNavigator />);
    await waitFor(() => expect(screen.getByText('Unable to verify home access.')).toBeTruthy());
    // Invoke before React commits disabled buttons to exercise the synchronous tap guard.
    const { onSignOut: signOut, onRetry: retry } = screen.UNSAFE_getByType(CinematicArrival).props;
    act(() => { signOut(); signOut(); retry(); });
    await waitFor(() => expect(mockSignOut).toHaveBeenCalledTimes(1));
    expect(mockSignOut).toHaveBeenCalledWith({ scope: 'local' });
    expect(screen.getByText('Signing out…')).toBeTruthy();
    expect(mockMembership).toHaveBeenCalledTimes(1);
    expect(mockModelHomeSyncMount).not.toHaveBeenCalled();
    await act(async () => { failSignOut(new Error('Local session storage unavailable')); });
    expect(screen.getByText('Unable to sign out on this device. Please try again.')).toBeTruthy();
    expect(screen.queryByText('Signing out…')).toBeNull();
    mockSignOut.mockImplementationOnce(async () => {
      mockAuthChanged('SIGNED_OUT', null);
      return { error: null };
    });
    fireEvent.press(screen.getByRole('button', { name: 'Sign out' }));
    await waitFor(() => expect(screen.getByTestId('registered-route-Auth')).toBeTruthy());
    expect(screen.queryByTestId('home-verification-screen')).toBeNull();
    expect(mockSignOut).toHaveBeenCalledTimes(2);
    expect(mockFeedbackEnabled).not.toHaveBeenCalledWith(true);
  });

  test('a delayed sign-out session check cannot sign out a newly selected account', async () => {
    let finishSession: (value: { data: { session: Session } }) => void = () => {};
    mockMembership.mockRejectedValue(new Error('Offline'));
    const screen = render(<AppNavigator />);
    await waitFor(() => expect(screen.getByText('Unable to verify home access.')).toBeTruthy());
    mockGetSession.mockImplementationOnce(() => new Promise((resolve) => { finishSession = resolve; }));
    fireEvent.press(screen.getByRole('button', { name: 'Sign out' }));
    await waitFor(() => expect(mockGetSession).toHaveBeenCalledTimes(2));
    await act(async () => { mockAuthChanged('SIGNED_IN', sessionFor('bob')); });
    await waitFor(() => expect(mockMembership).toHaveBeenCalledWith('bob'));
    await act(async () => { finishSession({ data: { session: sessionFor('alice') } }); });
    expect(mockSignOut).not.toHaveBeenCalled();
    expect(screen.getByText('Sign out')).toBeTruthy();
    expect(screen.queryByText('Unable to sign out on this device. Please try again.')).toBeNull();
    expect(useHomeStore.getState().authenticatedUserId).toBe('bob');
    expect(screen.queryByTestId('registered-route-Main')).toBeNull();
  });

  test('a late sign-out error from the prior account does not enter the new verification screen', async () => {
    let failSignOut: (error: Error) => void = () => {};
    mockMembership.mockRejectedValue(new Error('Offline'));
    mockSignOut.mockImplementationOnce(() => new Promise((_, reject) => { failSignOut = reject; }));
    const screen = render(<AppNavigator />);
    await waitFor(() => expect(screen.getByText('Unable to verify home access.')).toBeTruthy());
    fireEvent.press(screen.getByRole('button', { name: 'Sign out' }));
    await waitFor(() => expect(mockSignOut).toHaveBeenCalledTimes(1));
    await act(async () => { mockAuthChanged('SIGNED_IN', sessionFor('bob')); });
    await waitFor(() => expect(mockMembership).toHaveBeenCalledWith('bob'));
    await act(async () => { failSignOut(new Error('Previous account storage failed')); });
    expect(screen.queryByText('Unable to sign out on this device. Please try again.')).toBeNull();
    expect(screen.getByText('Sign out')).toBeTruthy();
    expect(useHomeStore.getState().authenticatedUserId).toBe('bob');
    expect(mockFeedbackEnabled).not.toHaveBeenCalledWith(true);
  });

  test("account changes remount private screen state but ordinary home refresh does not", async () => {
    render(<AppNavigator />);
    await waitFor(() => expect(useHomeStore.getState().membershipReady).toBe(true));
    const mounts = mockNavigationMount.mock.calls.length;
    act(() => {
      useHomeStore.setState({ activeHomeId: null, membershipReady: false });
    });
    expect(mockFeedbackEnabled).toHaveBeenLastCalledWith(false);
    expect(mockNavigationMount).toHaveBeenCalledTimes(mounts);
    act(() => {
      useHomeStore.setState({ activeHomeId: "alice-home", membershipReady: true });
    });
    expect(mockFeedbackEnabled).toHaveBeenLastCalledWith(true);
    expect(mockNavigationMount).toHaveBeenCalledTimes(mounts);
    await act(async () => { mockAuthChanged("SIGNED_IN", sessionFor("bob")); });
    await waitFor(() => expect(useHomeStore.getState().activeMemberId).toBe("bob"));
    expect(mockNavigationMount.mock.calls.length).toBeGreaterThan(mounts);
  });
});
