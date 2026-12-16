import React from 'react';
import { AccessibilityInfo, AppState, type AppStateStatus } from 'react-native';
import { act, cleanup, fireEvent, render } from '@testing-library/react-native';
import CinematicArrival, { ARRIVAL_FADE_MS, ARRIVAL_SLOW_MS } from './CinematicArrival';
import ArrivalFilm from './ArrivalFilm';

type MockPlayer = {
  play: jest.Mock;
  pause: jest.Mock;
  replaceAsync: jest.Mock;
  addListener: jest.Mock;
  emit: (name: string, payload?: unknown) => void;
  loop: boolean;
  muted: boolean;
  volume: number;
  allowsExternalPlayback: boolean;
  staysActiveInBackground: boolean;
  showNowPlayingNotification: boolean;
  keepScreenOnWhilePlaying: boolean;
  audioMixingMode: string;
};
const mockPlayers: MockPlayer[] = [];
const OPENING_POSTER = require('../../../assets/brand/motion/vantahome-arrival-poster.png');
const COMPLETED_POSTER = require('../../../assets/brand/motion/vantahome-arrival-hold.png');
const mockRevealCallbacks: Array<(finished: boolean) => void> = [];
const mockTiming = jest.fn((value: number, _config: unknown, complete?: (finished: boolean) => void) => {
  if (complete) mockRevealCallbacks.push(complete);
  return value;
});

jest.mock('expo-video', () => {
  const React = jest.requireActual<typeof import('react')>('react');
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return {
    VideoView: View,
    useVideoPlayer: (_source: unknown, setup: (player: MockPlayer) => void) => {
      const reference = React.useRef<MockPlayer | null>(null);
      if (!reference.current) {
        const listeners = new Map<string, Set<(event?: unknown) => void>>();
        reference.current = {
          play: jest.fn(), pause: jest.fn(), replaceAsync: jest.fn().mockResolvedValue(undefined),
          loop: false, muted: false, volume: 1, allowsExternalPlayback: true, staysActiveInBackground: true,
          showNowPlayingNotification: true, keepScreenOnWhilePlaying: true, audioMixingMode: '',
          addListener: jest.fn((name: string, callback: (event?: unknown) => void) => {
            const group = listeners.get(name) ?? new Set();
            group.add(callback); listeners.set(name, group);
            return { remove: () => group.delete(callback) };
          }),
          emit: (name, payload) => { for (const callback of listeners.get(name) ?? []) callback(payload); },
        };
        setup(reference.current);
        mockPlayers.push(reference.current);
      }
      return reference.current;
    },
  };
});

jest.mock('react-native-reanimated', () => {
  const mock = jest.requireActual('react-native-reanimated/mock');
  const React = jest.requireActual<typeof import('react')>('react');
  return {
    ...mock,
    useSharedValue: (value: number) => React.useRef({ value }).current,
    withTiming: (...args: Parameters<typeof mockTiming>) => mockTiming(...args),
    cancelAnimation: jest.fn(),
    runOnJS: (callback: (revision: number) => void) => callback,
  };
});

jest.mock('react-native-safe-area-context', () => {
  const { View } = jest.requireActual<typeof import('react-native')>('react-native');
  return { SafeAreaView: View, useSafeAreaInsets: () => ({ top: 59, right: 0, bottom: 34, left: 0 }) };
});

const appListeners = new Set<(state: AppStateStatus) => void>();
const motionListeners = new Set<(enabled: boolean) => void>();

/** Notify both the outer privacy overlay and its independently mounted entrance. */
function onAppChange(state: AppStateStatus) {
  AppState.currentState = state;
  appListeners.forEach((listener) => listener(state));
}

/** Mirror a system setting change across all active decorative layers. */
function onMotionChange(enabled: boolean) {
  motionListeners.forEach((listener) => listener(enabled));
}
let dimensions = { width: 430, height: 932, scale: 3, fontScale: 1 };

/** Settle motion policy and queued local media replacement independently of animation duration. */
async function settle(): Promise<void> {
  await act(async () => {
    for (let index = 0; index < 6; index += 1) await Promise.resolve();
  });
}

beforeEach(() => {
  jest.useFakeTimers();
  jest.clearAllMocks();
  mockPlayers.length = 0;
  mockRevealCallbacks.length = 0;
  AppState.currentState = 'active';
  dimensions = { width: 430, height: 932, scale: 3, fontScale: 1 };
  jest.spyOn(require('react-native') as typeof import('react-native'), 'useWindowDimensions').mockImplementation(() => dimensions);
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_event, listener) => {
    appListeners.add(listener);
    return { remove: () => appListeners.delete(listener) };
  });
  jest.spyOn(AccessibilityInfo, 'addEventListener').mockImplementation((_event, listener) => {
    const onChange = listener as unknown as (enabled: boolean) => void;
    motionListeners.add(onChange);
    return { remove: () => motionListeners.delete(onChange) } as unknown as ReturnType<typeof AccessibilityInfo.addEventListener>;
  });
  jest.spyOn(AccessibilityInfo, 'isReduceMotionEnabled').mockResolvedValue(false);
});

afterEach(() => {
  cleanup();
  appListeners.clear();
  motionListeners.clear();
  jest.restoreAllMocks();
  jest.useRealTimers();
});

test('keeps one silent player across account, access, and rendering, then loops its hold', async () => {
  const screen = render(<CinematicArrival status="preparing" />);
  await settle();
  const player = mockPlayers[0];
  expect(player.replaceAsync).toHaveBeenCalledTimes(1);
  expect(player).toMatchObject({ muted: true, volume: 0, allowsExternalPlayback: false, staysActiveInBackground: false, showNowPlayingNotification: false, keepScreenOnWhilePlaying: false });
  screen.rerender(<CinematicArrival status="checking" />);
  screen.rerender(<CinematicArrival status="rendering" />);
  await settle();
  expect(mockPlayers).toHaveLength(1);
  expect(player.replaceAsync).toHaveBeenCalledTimes(1);
  expect(screen.queryByRole('button')).toBeNull();
  act(() => player.emit('playToEnd'));
  await settle();
  expect(player.replaceAsync).toHaveBeenCalledTimes(2);
  expect(player.loop).toBe(true);
  act(() => player.emit('playToEnd'));
  await settle();
  expect(player.replaceAsync).toHaveBeenCalledTimes(2);
});

test('offers safe account controls during unavailable home verification without enabling device controls', async () => {
  const open = jest.fn();
  const screen = render(<CinematicArrival status="unavailable" onOpenSecurity={open} />);
  await settle();
  fireEvent.press(screen.getByText('Security & sessions'));
  expect(open).toHaveBeenCalledTimes(1);
  expect(screen.queryByText('Open device controls')).toBeNull();
  screen.rerender(<CinematicArrival status="unavailable" onOpenSecurity={open} signingOut />);
  fireEvent.press(screen.getByText('Security & sessions'));
  expect(open).toHaveBeenCalledTimes(1);
});

test('a slow membership check reveals account recovery while ordinary arrival stays quiet', async () => {
  const screen = render(<CinematicArrival status="checking" onOpenSecurity={jest.fn()} />);
  await settle();
  expect(screen.queryByText('Security & sessions')).toBeNull();
  act(() => { jest.advanceTimersByTime(ARRIVAL_SLOW_MS); });
  expect(screen.getByText('Security & sessions')).toBeTruthy();
});

test.each(['enter', 'hold'] as const)('readiness fades the current %s without switching clips or waiting for its ending', async (segment) => {
  const covered = jest.fn();
  const screen = render(<CinematicArrival status="rendering" onCoveredChange={covered} />);
  await settle();
  const player = mockPlayers[0];
  if (segment === 'hold') {
    act(() => player.emit('playToEnd'));
    await settle();
  }
  const replacements = player.replaceAsync.mock.calls.length;
  screen.rerender(<CinematicArrival status="ready" onCoveredChange={covered} />);
  expect(mockTiming).toHaveBeenLastCalledWith(0, expect.objectContaining({ duration: ARRIVAL_FADE_MS }), expect.any(Function));
  await settle();
  expect(player.replaceAsync).toHaveBeenCalledTimes(replacements);
  expect(screen.getByTestId('cinematic-arrival')).toBeTruthy();
  expect(covered).toHaveBeenLastCalledWith(true);
  act(() => mockRevealCallbacks.at(-1)?.(true));
  expect(screen.queryByTestId('cinematic-arrival')).toBeNull();
  expect(covered).toHaveBeenLastCalledWith(false);
});

test('a new access check cancels an in-flight reveal and remains fully opaque', async () => {
  const covered = jest.fn();
  const screen = render(<CinematicArrival status="rendering" onCoveredChange={covered} />);
  await settle();
  screen.rerender(<CinematicArrival status="ready" onCoveredChange={covered} />);
  const staleCompletion = mockRevealCallbacks.at(-1);
  screen.rerender(<CinematicArrival status="checking" onCoveredChange={covered} />);
  act(() => staleCompletion?.(true));
  expect(screen.getByTestId('cinematic-arrival')).toHaveStyle({ backgroundColor: '#050612', opacity: 1 });
  expect(covered).toHaveBeenLastCalledWith(true);
});

test('warm returns use a static poster and never replay or delay the introduction', async () => {
  const covered = jest.fn();
  const screen = render(<CinematicArrival status="checking" returning onCoveredChange={covered} />);
  await settle();
  expect(screen.getByRole('header', { name: 'VantaHome. Verifying home access…' })).toBeTruthy();
  expect(screen.getByTestId('arrival-accessible-status')).toHaveTextContent('Verifying home access…');
  expect(screen.getByTestId('arrival-poster', { includeHiddenElements: true }).props.source).toEqual(COMPLETED_POSTER);
  expect(mockPlayers).toHaveLength(0);
  screen.rerender(<CinematicArrival status="ready" onCoveredChange={covered} />);
  expect(screen.queryByTestId('cinematic-arrival')).toBeNull();
  expect(mockTiming).not.toHaveBeenCalled();
  expect(covered).toHaveBeenLastCalledWith(false);
});

test('normal launch shows only the wordmark beside artwork while retaining truthful screen-reader status', async () => {
  const screen = render(<CinematicArrival status="preparing" />);
  await settle();
  expect(screen.getAllByRole('header', { name: 'VantaHome. Preparing your account…' })).toHaveLength(1);
  expect(screen.queryByText('YOUR WORLD. CONNECTED.')).toBeNull();
  expect(screen.queryByText('Every detail, coming together.')).toBeNull();
  expect(screen.queryByText('A moment from home.')).toBeNull();
  expect(screen.getByTestId('arrival-accessible-status')).toHaveTextContent('Preparing your account…');
  expect(screen.getByTestId('arrival-accessible-status')).toHaveStyle({ position: 'absolute', width: 1, height: 1, overflow: 'hidden' });
  expect(screen.getByTestId('arrival-accessible-status').props.accessibilityLiveRegion).toBe('polite');
  screen.rerender(<CinematicArrival status="rendering" />);
  expect(screen.getByRole('header', { name: 'VantaHome. The 3D view is still preparing.' })).toBeTruthy();
  expect(screen.getByTestId('arrival-accessible-status')).toHaveTextContent('The 3D view is still preparing.');
  expect(screen.queryByRole('button')).toBeNull();
  act(() => jest.advanceTimersByTime(ARRIVAL_SLOW_MS));
  expect(screen.queryByRole('header')).toBeNull();
  expect(screen.queryByTestId('arrival-accessible-status')).toBeNull();
  expect(screen.getByText('The 3D view is still preparing.')).toHaveStyle({ fontSize: 20 });
});

test('the readiness glow shares the existing fade and disappears immediately on a renewed access check', async () => {
  const screen = render(<CinematicArrival status="rendering" />);
  await settle();
  expect(screen.queryByTestId('arrival-reveal-glow', { includeHiddenElements: true })).toBeNull();
  screen.rerender(<CinematicArrival status="ready" />);
  expect(screen.getByTestId('arrival-reveal-glow', { includeHiddenElements: true })).toBeTruthy();
  expect(mockTiming).toHaveBeenCalledTimes(1);
  expect(mockTiming).toHaveBeenLastCalledWith(0, expect.objectContaining({ duration: ARRIVAL_FADE_MS }), expect.any(Function));
  screen.rerender(<CinematicArrival status="checking" />);
  expect(screen.queryByTestId('arrival-reveal-glow', { includeHiddenElements: true })).toBeNull();
  expect(screen.getByTestId('cinematic-arrival')).toHaveStyle({ opacity: 1 });
});

test.each([
  { width: 430, height: 932, heightConstrained: false },
  { width: 768, height: 1024, heightConstrained: false },
  { width: 1180, height: 820, heightConstrained: true },
])('anchors the wordmark to the same 4:3 contain frame at $width × $height', async ({ width, height, heightConstrained }) => {
  dimensions = { ...dimensions, width, height };
  const screen = render(<CinematicArrival status="checking" />);
  await settle();
  expect(screen.getByTestId('arrival-artwork-frame')).toHaveStyle(heightConstrained
    ? { height: '100%', aspectRatio: 4 / 3 }
    : { width: '100%', aspectRatio: 4 / 3 });
  expect(screen.getByTestId('arrival-poster', { includeHiddenElements: true }).props.resizeMode).toBe('contain');
});

test.each(['animated', 'returning', 'reduced motion'] as const)('blends the media stage as hidden decoration during %s arrival', async (presentation) => {
  jest.mocked(AccessibilityInfo.isReduceMotionEnabled).mockResolvedValue(presentation === 'reduced motion');
  const screen = render(<CinematicArrival status="checking" returning={presentation === 'returning'} />);
  await settle();
  const blend = screen.getByTestId('arrival-stage-blend', { includeHiddenElements: true });
  expect(blend.props).toMatchObject({
    accessible: false, accessibilityElementsHidden: true,
    importantForAccessibility: 'no-hide-descendants', pointerEvents: 'none',
  });
  expect(blend).toHaveStyle({ width: '100%', height: '100%' });
  expect(mockPlayers).toHaveLength(presentation === 'animated' ? 1 : 0);
});

test('pauses in background and for reduced motion, without restarting the asset', async () => {
  const screen = render(<CinematicArrival status="checking" />);
  await settle();
  const player = mockPlayers[0];
  player.play.mockClear(); player.pause.mockClear();
  act(() => onAppChange('background'));
  expect(player.pause).toHaveBeenCalled();
  act(() => onAppChange('active'));
  expect(player.play).toHaveBeenCalledTimes(1);
  act(() => onMotionChange(true));
  expect(player.pause).toHaveBeenCalledTimes(2);
  expect(player.replaceAsync).toHaveBeenCalledTimes(1);
  screen.rerender(<CinematicArrival status="ready" />);
  expect(screen.queryByTestId('cinematic-arrival')).toBeNull();
});

test('initial reduced motion keeps the film still and never imposes a reveal delay', async () => {
  jest.mocked(AccessibilityInfo.isReduceMotionEnabled).mockResolvedValue(true);
  const screen = render(<CinematicArrival status="checking" />);
  await settle();
  expect(mockPlayers).toHaveLength(0);
  expect(screen.getByTestId('arrival-poster', { includeHiddenElements: true }).props.source).toEqual(COMPLETED_POSTER);
  screen.rerender(<CinematicArrival status="ready" />);
  expect(screen.queryByTestId('cinematic-arrival')).toBeNull();
  expect(mockTiming).not.toHaveBeenCalled();
});

test('keeps the shell while motion policy is unknown, then honors a newer reduced-motion preference', async () => {
  let resolveInitialPreference: ((reduced: boolean) => void) | undefined;
  jest.mocked(AccessibilityInfo.isReduceMotionEnabled).mockImplementation(() => new Promise<boolean>((resolve) => { resolveInitialPreference = resolve; }));
  const screen = render(<CinematicArrival status="checking" />);
  expect(screen.getByTestId('arrival-poster', { includeHiddenElements: true }).props.source).toEqual(OPENING_POSTER);
  expect(mockPlayers).toHaveLength(0);
  act(() => onMotionChange(true));
  expect(screen.getByTestId('arrival-poster', { includeHiddenElements: true }).props.source).toEqual(COMPLETED_POSTER);
  await act(async () => { resolveInitialPreference?.(false); });
  expect(screen.getByTestId('arrival-poster', { includeHiddenElements: true }).props.source).toEqual(COMPLETED_POSTER);
  expect(mockPlayers).toHaveLength(0);
});

test('slow context spans loading phases and never offers controls before verified rendering', async () => {
  const showControls = jest.fn();
  const screen = render(<CinematicArrival status="preparing" onShowControls={showControls} />);
  await settle();
  act(() => jest.advanceTimersByTime(5_000));
  screen.rerender(<CinematicArrival status="checking" onShowControls={showControls} />);
  act(() => jest.advanceTimersByTime(ARRIVAL_SLOW_MS - 5_000));
  expect(screen.getByText('Verifying home access…')).toBeTruthy();
  expect(screen.queryByRole('button', { name: 'Open device controls' })).toBeNull();
  screen.rerender(<CinematicArrival status="rendering" onShowControls={showControls} />);
  fireEvent.press(screen.getByRole('button', { name: 'Open device controls' }));
  expect(showControls).toHaveBeenCalledTimes(1);
});

test('failures show truthful recovery and disable duplicate actions while signing out', async () => {
  const retry = jest.fn();
  const signOut = jest.fn();
  const screen = render(<CinematicArrival status="unavailable" onRetry={retry} onSignOut={signOut} statusMessage="Unable to prepare this device." statusDescription="Try preparing your account again." />);
  await settle();
  expect(screen.getByText('Unable to prepare this device.')).toBeTruthy();
  expect(screen.getByText('Try preparing your account again.')).toBeTruthy();
  fireEvent.press(screen.getByRole('button', { name: 'Retry' }));
  fireEvent.press(screen.getByRole('button', { name: 'Sign out' }));
  expect(retry).toHaveBeenCalledTimes(1);
  expect(signOut).toHaveBeenCalledTimes(1);
  screen.rerender(<CinematicArrival status="unavailable" onRetry={retry} onSignOut={signOut} signingOut signOutError="Please try signing out again." />);
  expect(screen.getByRole('button', { name: 'Retry' })).toBeDisabled();
  expect(screen.getByRole('button', { name: 'Signing out…' })).toBeDisabled();
  expect(screen.getByRole('alert')).toHaveTextContent('Please try signing out again.');
  expect(mockPlayers).toHaveLength(0);
});

test('a video error falls back to still artwork and cannot trap a ready app', async () => {
  const screen = render(<CinematicArrival status="rendering" />);
  await settle();
  const player = mockPlayers[0];
  act(() => player.emit('statusChange', { status: 'error' }));
  expect(player.pause).toHaveBeenCalled();
  expect(screen.getByTestId('arrival-poster', { includeHiddenElements: true })).toBeTruthy();
  expect(screen.getByTestId('arrival-completed-poster', { includeHiddenElements: true }).props.source).toEqual(COMPLETED_POSTER);
  screen.rerender(<CinematicArrival status="ready" />);
  act(() => mockRevealCallbacks.at(-1)?.(true));
  expect(screen.queryByTestId('cinematic-arrival')).toBeNull();
});

test('poster load, error, inactive fast-path and timeout all release the native splash once', async () => {
  const ready = jest.fn();
  const screen = render(<CinematicArrival status="preparing" onPosterReady={ready} />);
  await settle();
  fireEvent(screen.getByTestId('arrival-poster', { includeHiddenElements: true }), 'load');
  fireEvent(screen.getByTestId('arrival-poster', { includeHiddenElements: true }), 'error');
  act(() => jest.advanceTimersByTime(1_500));
  expect(ready).toHaveBeenCalledTimes(1);
  screen.unmount();
  const inactiveReady = jest.fn();
  render(<CinematicArrival status="inactive" onPosterReady={inactiveReady} />);
  await settle();
  expect(inactiveReady).toHaveBeenCalledTimes(1);
  const timeoutReady = jest.fn();
  render(<CinematicArrival status="checking" onPosterReady={timeoutReady} />);
  await settle();
  act(() => jest.advanceTimersByTime(1_500));
  expect(timeoutReady).toHaveBeenCalledTimes(1);
});

test('native first-frame can arrive before source replacement resolves without hiding the film forever', async () => {
  const screen = render(<ArrivalFilm motionAllowed />);
  let completeReplacement: (() => void) | undefined;
  mockPlayers[0].replaceAsync.mockImplementation(() => new Promise<void>((resolve) => { completeReplacement = resolve; }));
  await settle();
  const video = screen.getByTestId('arrival-video', { includeHiddenElements: true });
  fireEvent(video, 'firstFrameRender');
  expect(screen.getByTestId('arrival-video', { includeHiddenElements: true })).not.toHaveStyle({ opacity: 0 });
  await act(async () => { completeReplacement?.(); });
  expect(mockPlayers[0].play).toHaveBeenCalled();
});

test('preloads the completed still and shows it until the hold clip renders its own first frame', async () => {
  const screen = render(<ArrivalFilm motionAllowed />);
  await settle();
  expect(screen.getByTestId('arrival-completed-poster', { includeHiddenElements: true })).toHaveStyle({ opacity: 0 });
  fireEvent(screen.getByTestId('arrival-video', { includeHiddenElements: true }), 'firstFrameRender');
  expect(screen.getByTestId('arrival-video', { includeHiddenElements: true })).not.toHaveStyle({ opacity: 0 });
  act(() => mockPlayers[0].emit('playToEnd'));
  await settle();
  expect(mockPlayers[0].replaceAsync).toHaveBeenCalledTimes(2);
  expect(screen.getByTestId('arrival-completed-poster', { includeHiddenElements: true })).not.toHaveStyle({ opacity: 0 });
  expect(screen.getByTestId('arrival-video', { includeHiddenElements: true })).toHaveStyle({ opacity: 0 });
  fireEvent(screen.getByTestId('arrival-video', { includeHiddenElements: true }), 'firstFrameRender');
  expect(screen.getByTestId('arrival-video', { includeHiddenElements: true })).not.toHaveStyle({ opacity: 0 });
});

test.each([{ width: 320, height: 568, fontScale: 2 }, { width: 1180, height: 820, fontScale: 1 }])('keeps recovery reachable with layout %p', async (viewport) => {
  dimensions = { ...dimensions, ...viewport };
  const screen = render(<CinematicArrival status="unavailable" onRetry={jest.fn()} onSignOut={jest.fn()} />);
  await settle();
  expect(screen.getByRole('button', { name: 'Retry' })).toHaveStyle({ minHeight: 48 });
  expect(screen.getByRole('button', { name: 'Sign out' })).toBeTruthy();
  expect(screen.getByTestId('arrival-poster', { includeHiddenElements: true }).props.resizeMode).toBe('contain');
});

test('manual entry replaces the film, hands off at readiness and shields any interrupted opening', async () => {
  const covered = jest.fn();
  const hidden = { includeHiddenElements: true };
  const screen = render(<CinematicArrival status="checking" entrance="checking" onCoveredChange={covered} />);
  await settle();
  expect(screen.getByTestId('entrance-closed', hidden)).toBeTruthy();
  expect(screen.queryByTestId('entrance-film', hidden)).toBeNull();
  expect(screen.getByRole('header', { name: 'Verifying home access…' })).toBeTruthy();
  expect(screen.queryByTestId('arrival-poster', hidden)).toBeNull();
  screen.rerender(<CinematicArrival status="rendering" entrance="admitted" onCoveredChange={covered} />);
  expect(screen.getByTestId('entrance-film', hidden)).toBeTruthy();
  expect(screen.getByText('Preparing your 3D view…')).toBeTruthy();
  expect(covered).toHaveBeenLastCalledWith(true);
  screen.rerender(<CinematicArrival status="ready" entrance="admitted" onCoveredChange={covered} />);
  expect(covered).toHaveBeenLastCalledWith(false);
  expect(screen.getByTestId('cinematic-arrival', hidden).props.pointerEvents).toBe('none');
  const previousReveal = mockRevealCallbacks.at(-1);
  screen.rerender(<CinematicArrival status="unavailable" entrance="unavailable" onCoveredChange={covered} />);
  act(() => previousReveal?.(true));
  expect(covered).toHaveBeenLastCalledWith(true);
  expect(screen.getByTestId('entrance-closed', hidden)).toBeTruthy();
  expect(screen.queryByTestId('entrance-open', hidden)).toBeNull();
  expect(screen.queryByTestId('entrance-film', hidden)).toBeNull();
  expect(screen.getByTestId('cinematic-arrival')).toHaveStyle({ opacity: 1 });
  expect(mockPlayers).toHaveLength(1);
});

test('verified slow rendering offers device controls, while failed checks expose only account actions', async () => {
  const controls = jest.fn();
  const retry = jest.fn();
  const security = jest.fn();
  const screen = render(<CinematicArrival status="unavailable" entrance="unavailable"
    onRetry={retry} onSignOut={jest.fn()} onOpenSecurity={security} onShowControls={controls} />);
  await settle();
  expect(screen.queryByText('Access verified')).toBeNull();
  expect(screen.queryByText('Open device controls')).toBeNull();
  fireEvent.press(screen.getByRole('button', { name: 'Security & sessions' }));
  fireEvent.press(screen.getByRole('button', { name: 'Retry' }));
  expect(security).toHaveBeenCalledTimes(1);
  expect(retry).toHaveBeenCalledTimes(1);
  screen.rerender(<CinematicArrival status="rendering" entrance="admitted" onShowControls={controls} />);
  act(() => jest.advanceTimersByTime(ARRIVAL_SLOW_MS));
  fireEvent.press(screen.getByRole('button', { name: 'Open device controls' }));
  expect(controls).toHaveBeenCalledTimes(1);
  expect(mockPlayers).toHaveLength(1);
});

test('motion preferences, recovery and backgrounding keep the entrance still without a timed delay', async () => {
  const hidden = { includeHiddenElements: true };
  const screen = render(<CinematicArrival status="rendering" entrance="still" />);
  await settle();
  expect(screen.getByTestId('entrance-open', hidden)).not.toHaveStyle({ opacity: 0 });
  screen.rerender(<CinematicArrival status="checking" entrance="checking" />);
  act(() => onAppChange('background'));
  screen.rerender(<CinematicArrival status="rendering" entrance="admitted" />);
  expect(screen.getByTestId('entrance-open', hidden)).not.toHaveStyle({ opacity: 0 });
  act(() => { onMotionChange(true); onAppChange('active'); });
  expect(screen.queryByTestId('entrance-film', hidden)).toBeNull();
  screen.rerender(<CinematicArrival status="ready" entrance="admitted" />);
  expect(screen.queryByTestId('cinematic-arrival', hidden)).toBeNull();
  expect(mockPlayers).toHaveLength(0);
});

test('an immediate admission can animate once a pending system motion preference resolves', async () => {
  let finishPreference!: (value: boolean) => void;
  const preference = new Promise<boolean>((resolve) => { finishPreference = resolve; });
  jest.mocked(AccessibilityInfo.isReduceMotionEnabled).mockReturnValue(preference);
  const hidden = { includeHiddenElements: true };
  const screen = render(<CinematicArrival status="rendering" entrance="admitted" />);
  expect(screen.queryByTestId('entrance-film', hidden)).toBeNull();
  await act(async () => finishPreference(false));
  expect(screen.getByTestId('entrance-film', hidden)).toBeTruthy();
  expect(mockPlayers).toHaveLength(1);
  act(() => mockPlayers[0].emit('statusChange', { status: 'error' }));
  expect(screen.queryByTestId('entrance-film', hidden)).toBeNull();
  expect(screen.getByTestId('entrance-open', hidden)).not.toHaveStyle({ opacity: 0 });
  expect(screen.getByText('Access verified')).toBeTruthy();
});

test('backgrounding during an opening settles the verified still without replay on resume', async () => {
  const hidden = { includeHiddenElements: true };
  const screen = render(<CinematicArrival status="rendering" entrance="admitted" />);
  await settle();
  const player = mockPlayers[0];
  expect(player.play).toHaveBeenCalledTimes(1);
  fireEvent(screen.getByTestId('entrance-film', hidden), 'firstFrameRender');
  act(() => onAppChange('background'));
  expect(screen.queryByTestId('entrance-film', hidden)).toBeNull();
  expect(screen.getByTestId('entrance-open', hidden)).not.toHaveStyle({ opacity: 0 });
  act(() => onAppChange('active'));
  await settle();
  expect(screen.queryByTestId('entrance-film', hidden)).toBeNull();
  expect(mockPlayers).toHaveLength(1);
  expect(player.play).toHaveBeenCalledTimes(1);
});

test('a late membership check cannot play the admission film while signing out', async () => {
  const screen = render(<CinematicArrival status="checking" entrance="checking" signingOut />);
  await settle();
  screen.rerender(<CinematicArrival status="rendering" entrance="admitted" signingOut />);
  expect(screen.getByText('Signing out…')).toBeTruthy();
  expect(screen.queryByText('Access verified')).toBeNull();
  expect(screen.queryByTestId('entrance-open', { includeHiddenElements: true })).toBeNull();
  expect(mockPlayers).toHaveLength(0);
});
