jest.mock('../../home-voice/useForegroundAssistantVoice', () => ({ useForegroundAssistantVoice: jest.fn(() => ({ enabled: false, stop: jest.fn() })) }));
import React from 'react';
import { useForegroundAssistantVoice } from '../../home-voice/useForegroundAssistantVoice';
import { AppFeedback } from '../../../services/appFeedback';
import { ArrivalContext, useArrivalCoordinator } from '../../arrival/ArrivalContext';
import { AppState } from 'react-native';
import { act, fireEvent, render } from '@testing-library/react-native';
import ThreeDHomeScreen from '../../../screens/ThreeDHomeScreen';
import type { SceneSurfaceProps } from '../protocol';
import { CommandActivityContext } from '../../../components/command-feedback/CommandActivityContext';
import { SCENE_RETENTION_MS } from '../useRetainedScene';
import { useHomeStore } from '../../../store/useHomeStore';

const mockGoBack = jest.fn();
const mockNavigate = jest.fn();
const mockDispatch = jest.fn();
const mockReconnectShared = jest.fn(async () => true);
jest.mock('../../household-sync/useHouseholdSync', () => ({ reconnectHouseholdSimulation: () => mockReconnectShared() }));
let mockFocused = true;
let mockStatus: SceneSurfaceProps['onStatus'];
let mockSceneProps: SceneSurfaceProps;
const originalAppState = AppState.currentState;
jest.mock('@react-navigation/native', () => ({ ...jest.requireActual('@react-navigation/native'), useNavigation: () => ({ goBack: mockGoBack, navigate: mockNavigate, dispatch: mockDispatch }), useIsFocused: () => mockFocused }));
jest.mock('react-native-safe-area-context', () => ({ SafeAreaView: require('react-native').View, useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }) }));
jest.mock('@expo/vector-icons/Ionicons', () => require('react-native').View);
jest.mock('@expo/vector-icons', () => ({ Ionicons: require('react-native').View }));
// Decorative motion has separate lifecycle coverage; keep navigation tests synchronous.
jest.mock('../../../components/useDecorativeMotion', () => ({ useDecorativeMotion: () => false }));
jest.mock('../SceneSurface', () => ({ __esModule: true, default: (props: SceneSurfaceProps) => {
  const Text = require('react-native').Text;
  mockStatus = props.onStatus;
  mockSceneProps = props;
  return <Text testID="scene-surface">Packaged scene</Text>;
} }));

beforeEach(() => { AppState.currentState = 'active'; mockFocused = true; mockGoBack.mockClear(); mockNavigate.mockClear(); mockDispatch.mockClear(); mockReconnectShared.mockClear(); jest.useFakeTimers(); });
afterEach(() => { AppState.currentState = originalAppState; jest.useRealTimers(); jest.restoreAllMocks(); });

test('keeps the simulation boundary and main feature menu available during load', () => {
  const screen = render(<ThreeDHomeScreen />);
  expect(screen.getByLabelText('VantaHome. Simulation, no real device control')).toBeTruthy();
  expect(screen.getByText('Opening your property…')).toBeTruthy();
  expect(screen.queryByLabelText('Back to dashboard')).toBeNull();
  fireEvent.press(screen.getByLabelText('Scenes'));
  expect(mockDispatch).toHaveBeenCalledWith(expect.objectContaining({ type: 'NAVIGATE', payload: { name: 'Main', params: { screen: 'Scenes', pop: true }, pop: true } }));
  act(() => mockStatus('ready'));
  expect(screen.queryByText('Opening your property…')).toBeNull();
});

test('keeps one header and sends weather actions only after the current scene is ready', () => {
  const screen = render(<ThreeDHomeScreen />);
  expect(screen.getAllByTestId('unified-home-header')).toHaveLength(1);
  fireEvent.press(screen.getByLabelText(/Property time and weather:/));
  expect(mockSceneProps.chromeCommand).toBeUndefined();
  act(() => mockStatus('ready'));
  act(() => mockSceneProps.onChromeSnapshot?.({ locationName: 'Property', localTime: '12:05 PM', tempC: 25, weatherCode: 0, weatherStatus: 'live',
    isNight: false, motionDisabled: false, systemReducedMotion: false, idleEnabled: true, preferenceError: false }));
  fireEvent.press(screen.getByLabelText(/Property time and weather:/));
  expect(mockSceneProps.chromeCommand).toMatchObject({ id: 1, command: { type: 'open-environment' } });
  act(() => mockStatus('error'));
  fireEvent.press(screen.getByLabelText('Retry 3D Home'));
  expect(mockSceneProps.chromeCommand).toBeUndefined();
  expect(screen.getByLabelText('Open home assistant')).toBeTruthy();
  expect(screen.getByLabelText(/Open account:/)).toBeTruthy();
});

test('opens integrations and household tools from the home menu', () => {
  const screen = render(<ThreeDHomeScreen />);
  fireEvent.press(screen.getByLabelText('Open home menu'));
  fireEvent.press(screen.getByText('Connections'));
  fireEvent.press(screen.getByLabelText('Integrations'));
  expect(mockNavigate).toHaveBeenCalledWith('Integrations');
  fireEvent.press(screen.getByLabelText('Open home menu'));
  fireEvent.press(screen.getByText('House'));
  for (let page = 0; page < 3 && !screen.queryByLabelText('Household'); page += 1) {
    fireEvent.press(screen.getByLabelText('Next menu destinations'));
  }
  fireEvent.press(screen.getByLabelText('Household'));
  expect(mockNavigate).toHaveBeenCalledWith('Profile', { section: 'household' });
});
test('ignores late header and status callbacks from a replaced renderer', () => {
  const screen = render(<ThreeDHomeScreen />);
  const oldSurface = mockSceneProps;
  act(() => mockStatus('error'));
  fireEvent.press(screen.getByLabelText('Retry 3D Home'));
  act(() => mockStatus('ready'));
  const snapshot = { locationName: 'Current property', localTime: '12:05 PM', tempC: 25, weatherCode: 0, weatherStatus: 'live' as const,
    isNight: false, motionDisabled: false, systemReducedMotion: false, idleEnabled: true, preferenceError: false };
  act(() => mockSceneProps.onChromeSnapshot?.(snapshot));
  act(() => {
    oldSurface.onChromeSnapshot?.({ ...snapshot, locationName: 'Old property' });
    oldSurface.onStatus('error');
  });
  expect(screen.getByText('Current property')).toBeTruthy();
  expect(screen.queryByText('Old property')).toBeNull();
  fireEvent.press(screen.getByLabelText(/Property time and weather:/));
  expect(mockSceneProps.chromeCommand?.command).toEqual({ type: 'open-environment' });
});

test('healthy save cycles leave the retained scene untouched and clear any previous warning', () => {
  const screen = render(<ThreeDHomeScreen />);
  act(() => mockStatus('ready'));
  const original = mockSceneProps;
  for (const status of ['saving', 'saved', 'syncing', 'shared'] as const) {
    act(() => mockSceneProps.onSaveStatus?.(status));
    expect(mockSceneProps).toBe(original);
  }
  act(() => mockSceneProps.onSaveStatus?.('error'));
  expect(screen.getByText(/couldn’t be completed/)).toBeTruthy();
  act(() => mockSceneProps.onSaveStatus?.('saved'));
  expect(screen.queryByText(/couldn’t be completed/)).toBeNull();
});

test('a failed scene request never claims its changes were applied', () => {
  const screen = render(<ThreeDHomeScreen />);
  act(() => mockStatus('ready'));
  act(() => mockSceneProps.onSaveStatus?.('error'));
  expect(screen.getByText('A change couldn’t be completed or saved. Review your controls and try again.')).toBeTruthy();
  expect(screen.queryByText(/Changes work for this session/)).toBeNull();
  expect(screen.getByLabelText('Open home assistant')).toBeTruthy();
});

test.each(['offline', 'conflict'] as const)('%s shared controls retain graphics and reconnect without replaying arrival', async (saveStatus) => {
  const screen = render(<ThreeDHomeScreen />);
  act(() => mockStatus('ready'));
  const surface = screen.getByTestId('scene-surface');
  act(() => mockSceneProps.onSaveStatus?.(saveStatus));
  expect(screen.getByText(saveStatus === 'offline'
    ? 'Shared simulation is offline. Last synced settings are shown; controls are paused.'
    : 'Shared settings changed on another device. Reconnect to review the latest state before trying again.')).toBeTruthy();
  await act(async () => { fireEvent.press(screen.getByLabelText('Reconnect house controls')); });
  expect(mockReconnectShared).toHaveBeenCalledTimes(1);
  expect(screen.getByTestId('scene-surface')).toBe(surface);
  expect(screen.queryByText('Opening your property…')).toBeNull();
  act(() => mockSceneProps.onSaveStatus?.('shared'));
  expect(screen.queryByLabelText('Reconnect house controls')).toBeNull();
  expect(screen.getByLabelText('Open home assistant')).toBeTruthy();
});

test('shared connection failure releases the arrival shield without destroying paused graphics', () => {
  const publish = jest.fn();
  const context = { register: () => ({ publish, release: jest.fn() }), initialArrivalComplete: false };
  const screen = render(<ArrivalContext.Provider value={context}><ThreeDHomeScreen /></ArrivalContext.Provider>);
  const surface = screen.getByTestId('scene-surface');
  act(() => mockSceneProps.onSaveStatus?.('offline'));
  expect(publish).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'error' }));
  act(() => jest.advanceTimersByTime(90_000));
  expect(screen.getByTestId('scene-surface')).toBe(surface);
  expect(screen.queryByText('The 3D view couldn’t load')).toBeNull();
  expect(screen.getByLabelText('Reconnect house controls')).toBeTruthy();
});
test('pauses covered graphics without replacing the loaded scene and resumes on dismissal', () => {
  const screen = render(<ThreeDHomeScreen />);
  act(() => mockStatus('ready'));
  const loadedSurface = screen.getByTestId('scene-surface');
  expect(mockSceneProps.suspended).toBe(false);
  fireEvent.press(screen.getByLabelText('Open home menu'));
  expect(mockSceneProps.suspended).toBe(true);
  expect(screen.getByTestId('scene-surface')).toBe(loadedSurface);
  fireEvent.press(screen.getByLabelText('Close home menu'));
  expect(mockSceneProps.suspended).toBe(false);
  expect(screen.queryByText('Opening your property…')).toBeNull();
});
test('keeps the loaded scene paused until the global command activity dialog closes', () => {
  const launcher = { open: jest.fn(), count: 0, visible: false };
  const screen = render(<CommandActivityContext.Provider value={launcher}><ThreeDHomeScreen /></CommandActivityContext.Provider>);
  act(() => mockStatus('ready'));
  const loadedSurface = screen.getByTestId('scene-surface');
  screen.rerender(<CommandActivityContext.Provider value={{ ...launcher, visible: true }}><ThreeDHomeScreen /></CommandActivityContext.Provider>);
  expect(mockSceneProps.suspended).toBe(true);
  expect(screen.getByTestId('scene-surface')).toBe(loadedSurface);
  screen.rerender(<CommandActivityContext.Provider value={launcher}><ThreeDHomeScreen /></CommandActivityContext.Provider>);
  expect(mockSceneProps.suspended).toBe(false);
  expect(screen.getByTestId('scene-surface')).toBe(loadedSurface);
  expect(screen.queryByText('Opening your property…')).toBeNull();
});
test('recovers from renderer errors and slow loads with a fresh scene', () => {
  const screen = render(<ThreeDHomeScreen />);
  act(() => mockStatus('error'));
  expect(screen.queryByTestId('scene-surface')).toBeNull();
  fireEvent.press(screen.getByLabelText('Retry 3D Home'));
  expect(screen.getByTestId('scene-surface')).toBeTruthy();
  act(() => jest.advanceTimersByTime(90_000));
  expect(screen.getByText('The 3D view couldn’t load')).toBeTruthy();
});
test('preserves a paused scene during short background visits and releases graphics after a bounded absence', () => {
  const listeners: ((state: string) => void)[] = [];
  const remove = jest.fn();
  jest.spyOn(AppState, 'addEventListener').mockImplementation((type, listener) => {
    if (type === 'change') listeners.push(listener as (state: string) => void);
    return { remove };
  });
  const screen = render(<ThreeDHomeScreen />);
  act(() => mockStatus('ready'));
  const scene = screen.getByTestId('scene-surface');
  act(() => listeners.forEach((listener) => listener('inactive')));
  expect(screen.getByTestId('scene-surface')).toBe(scene);
  act(() => listeners.forEach((listener) => listener('background')));
  expect(mockSceneProps.suspended).toBe(true);
  expect(screen.getByTestId('scene-surface')).toBe(scene);
  act(() => listeners.forEach((listener) => listener('active')));
  expect(mockSceneProps.suspended).toBe(false);
  expect(screen.getByTestId('scene-surface')).toBe(scene);
  expect(screen.queryByText('Opening your property…')).toBeNull();
  mockFocused = false;
  screen.rerender(<ThreeDHomeScreen />);
  expect(mockSceneProps.suspended).toBe(true);
  expect(screen.getByTestId('scene-surface')).toBe(scene);
  act(() => jest.advanceTimersByTime(SCENE_RETENTION_MS));
  expect(screen.queryByTestId('scene-surface')).toBeNull();
  screen.unmount();
  expect(remove).toHaveBeenCalledTimes(3);
});

test('a long tab visit reloads inside Home after initial arrival and ignores the released renderer', () => {
  let arrival!: ReturnType<typeof useArrivalCoordinator>;
  /** Exercise the real coordinator and screen retention together, without starting native graphics. */
  function HomeArrivalHarness() {
    arrival = useArrivalCoordinator('owner:home:1');
    return <ArrivalContext.Provider value={arrival.context}><ThreeDHomeScreen /></ArrivalContext.Provider>;
  }
  const screen = render(<HomeArrivalHarness />);
  expect(arrival.initialArrivalComplete).toBe(false);
  expect(arrival.scene?.status).toBe('loading');
  expect(screen.queryByTestId('property-arrival')).toBeNull();
  act(() => mockStatus('ready'));
  expect(arrival.initialArrivalComplete).toBe(true);
  const firstSurface = screen.getByTestId('scene-surface');
  const releasedProps = mockSceneProps;

  mockFocused = false;
  screen.rerender(<HomeArrivalHarness />);
  expect(screen.getByTestId('scene-surface')).toBe(firstSurface);
  act(() => jest.advanceTimersByTime(SCENE_RETENTION_MS + 1));
  expect(screen.queryByTestId('scene-surface')).toBeNull();
  expect(arrival.scene).toBeNull();

  mockFocused = true;
  screen.rerender(<HomeArrivalHarness />);
  expect(arrival.initialArrivalComplete).toBe(true);
  expect(arrival.scene?.status).toBe('loading');
  expect(screen.getByTestId('property-arrival')).toBeTruthy();
  expect(screen.getByTestId('scene-surface')).not.toBe(firstSurface);
  fireEvent.press(screen.getByLabelText('Scenes'));
  expect(mockDispatch).toHaveBeenCalledWith(expect.objectContaining({ type: 'NAVIGATE', payload: { name: 'Main', params: { screen: 'Scenes', pop: true }, pop: true } }));

  act(() => releasedProps.onStatus('ready'));
  expect(arrival.scene?.status).toBe('loading');
  expect(screen.getByTestId('property-arrival')).toBeTruthy();
  act(() => mockStatus('error'));
  expect(screen.getByText('The 3D view couldn’t load')).toBeTruthy();
  fireEvent.press(screen.getByLabelText('Retry 3D Home'));
  expect(arrival.initialArrivalComplete).toBe(true);
  expect(screen.getByTestId('property-arrival')).toBeTruthy();
  act(() => mockStatus('ready'));
  expect(screen.queryByTestId('property-arrival')).toBeNull();
});

test('a same-account recheck retains paused graphics and closes the native menu until fresh verification', () => {
  const original = useHomeStore.getState();
  const verified = { ...original, accountUserId: 'warm-person', authenticatedUserId: 'warm-person', accountHomeId: 'warm-home',
    activeHomeId: 'warm-home', activeMemberId: 'warm-person', membershipReady: true,
    household: [{ id: 'warm-person', name: 'Person', role: 'Owner' as const, status: 'home' as const }] };
  useHomeStore.setState(verified);
  const screen = render(<ThreeDHomeScreen />);
  act(() => mockStatus('ready'));
  const scene = screen.getByTestId('scene-surface');
  fireEvent.press(screen.getByLabelText('Open home menu'));
  expect(screen.getByLabelText('Close home menu')).toBeTruthy();
  act(() => { useHomeStore.setState({ membershipReady: false, household: [], activeMemberId: '', activeHomeId: null }); });
  expect(screen.queryByLabelText('Close home menu')).toBeNull();
  expect(screen.getByTestId('scene-surface')).toBe(scene);
  expect(mockSceneProps.suspended).toBe(true);
  act(() => { useHomeStore.setState(verified); });
  expect(screen.getByTestId('scene-surface')).toBe(scene);
  expect(mockSceneProps.suspended).toBe(false);
  expect(screen.queryByText('Opening your property…')).toBeNull();
  screen.unmount();
  useHomeStore.setState(original, true);
});


test('cache failure releases arrival for retry without unmounting or timing out the paused renderer', () => {
  const publish = jest.fn();
  const context = { register: () => ({ publish, release: jest.fn() }), initialArrivalComplete: false };
  const screen = render(<ArrivalContext.Provider value={context}><ThreeDHomeScreen /></ArrivalContext.Provider>);
  const surface = screen.getByTestId('scene-surface');
  act(() => { mockSceneProps.onSaveStatus?.('load-error'); });
  expect(publish).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'error' }));
  expect(screen.getByText('Saved controls are temporarily unavailable. Retry to restore them.')).toBeTruthy();
  expect(screen.getByLabelText('Reconnect house controls')).toBeTruthy();
  act(() => jest.advanceTimersByTime(90_000));
  expect(screen.getByTestId('scene-surface')).toBe(surface);
  expect(screen.queryByText('The 3D view couldn’t load')).toBeNull();
  fireEvent.press(screen.getByLabelText('Reconnect house controls'));
  expect(screen.queryByText('Saved controls are temporarily unavailable. Retry to restore them.')).toBeNull();
  expect(publish).toHaveBeenLastCalledWith(expect.objectContaining({ status: 'loading' }));
});

test('a Member can cancel a routine edit without a wake interruption or a stale Guest request reopening it', async () => {
  const original = useHomeStore.getState();
  const member = { id: 'person', userId: 'person', name: 'Person', role: 'Member', status: 'home' } as const;
  useHomeStore.setState({
    accountUserId: member.id, authenticatedUserId: member.id, activeMemberId: member.id, membershipReady: true,
    accountHomeId: 'house', activeHomeId: 'house', household: [member], memberPermissionOverrides: [],
    roomMembers: [{ memberId: member.id, roomIds: ['room'] }],
    rooms: [{ id: 'room', modelRoomId: 'living', name: 'Living room' }],
    devices: [{ id: 'registered', name: 'Pendant', kind: 'light', roomId: 'room',
      modelDeviceId: 'living-light', simulationOnly: true, isOn: false }],
    realtime: { enabled: true, useMqtt: false, wsUrl: '' }, rules: [], scenes: [],
    flows: [{ id: 'evening', name: 'After dinner', simulationOnly: true, enabled: true,
      triggers: [{ type: 'time', hour: 19, minute: 0 }], conditions: [],
      actions: [{ type: 'set-brightness', deviceId: 'registered', brightness: 30 }] }],
  });
  const saved = useHomeStore.getState().flows;
  const alert = jest.spyOn(AppFeedback, 'alert').mockImplementation(() => undefined);
  const screen = render(<ThreeDHomeScreen />);
  try {
    act(() => mockStatus('ready'));
    const loadedSurface = screen.getByTestId('scene-surface');
    const open = mockSceneProps.onDeviceRoutines!;
    const voice = jest.mocked(useForegroundAssistantVoice);
    expect(voice.mock.lastCall?.[0].allowed).toBe(true);
    await act(async () => open('living-light'));
    fireEvent.press(await screen.findByLabelText('Edit After dinner'));
    fireEvent.changeText(screen.getByLabelText('Routine name'), 'Discard me');
    expect(voice.mock.lastCall?.[0].allowed).toBe(false);
    expect(mockSceneProps.suspended).toBe(true);
    fireEvent.press(screen.getByLabelText('Go back'));
    expect(voice.mock.lastCall?.[0].allowed).toBe(false);
    expect(screen.getByLabelText('Edit After dinner')).toBeTruthy();
    expect(useHomeStore.getState().flows).toBe(saved);
    fireEvent.press(screen.getByLabelText('Go back'));
    expect(voice.mock.lastCall?.[0].allowed).toBe(true);
    expect(mockSceneProps.suspended).toBe(false);
    expect(screen.getByTestId('scene-surface')).toBe(loadedSurface);

    act(() => open('living-light'));
    fireEvent.press(screen.getByLabelText('Edit After dinner'));
    expect(screen.getByLabelText('Routine name').props.value).toBe('After dinner');
    act(() => { useHomeStore.setState({ household: [{ ...member, role: 'Guest' }] }); });
    expect(screen.queryByLabelText('Routine name')).toBeNull();
    expect(screen.queryByLabelText('Routines')).toBeNull();
    act(() => open('living-light'));
    expect(alert).toHaveBeenCalledWith('Routines unavailable', expect.any(String));
    expect(screen.queryByLabelText('Edit After dinner')).toBeNull();
    expect(useHomeStore.getState().flows).toBe(saved);
  } finally {
    screen.unmount();
    useHomeStore.setState(original, true);
  }
});
