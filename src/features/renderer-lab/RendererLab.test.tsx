import { FULL_SCENE_ACCESS } from '../../../packages/home-scene/src/sceneAccess';
import React from "react";
import { Alert, AppState, type AppStateStatus } from "react-native";
import { requestEnergyReviewPrompt } from '../../../packages/home-scene/src/energyReviewPrompt';
import { act, cleanup, fireEvent, render } from "@testing-library/react-native";
import RendererLab from "./RendererLab";
import type { LabSurfaceProps } from "./protocol";
import { SimulationControlClient } from '../three-d-home/simulationControlClient';
import { createDefaultSimulationSnapshot, mergeSimulationChanges, parseSimulationRequest } from '../../../packages/home-scene/src/simulationBridgeProtocol';

let mockWebProps: LabSurfaceProps;
let mockNativeProps: LabSurfaceProps;
let mockMotionAllowed = true;
let mockNativeThrows = false;
let mockControls: SimulationControlClient;
let mockDimensions = { width: 402, height: 874, scale: 1, fontScale: 1 };
// Device sheets render asynchronously loaded fonts on a phone. These tests exercise their actions.
jest.mock('@expo/vector-icons', () => ({ Ionicons: require('react-native').View }));
jest.mock('react-native/Libraries/Utilities/useWindowDimensions', () => ({ __esModule: true, default: () => mockDimensions }));

jest.mock('../three-d-home/useSimulationControls', () => ({ useSimulationControls: () => {
  const { useSyncExternalStore } = require('react');
  const snapshot = useSyncExternalStore(mockControls.subscribe, mockControls.getSnapshot, mockControls.getSnapshot);
  return { ...snapshot, client: mockControls, reconnect: jest.fn() };
} }));

jest.mock("../../components/useDecorativeMotion", () => ({ useDecorativeMotion: () => mockMotionAllowed }));
jest.mock("./WebLabSurface", () => ({ __esModule: true, default: (props: LabSurfaceProps) => {
  mockWebProps = props;
  const Text = require("react-native").Text;
  return <Text testID="web-lab">Web scene</Text>;
} }));
jest.mock("./NativeLabSurface", () => ({ __esModule: true, default: (props: LabSurfaceProps) => {
  mockNativeProps = props;
  if (mockNativeThrows) throw new Error("Native SDK unavailable");
  const Text = require("react-native").Text;
  return <Text testID="native-lab">Native scene</Text>;
} }));

const appStateListeners = new Set<(state: AppStateStatus) => void>();

/** Notify the surface, simulation clock and open review together, like a native lifecycle change. */
function onAppState(state: AppStateStatus) {
  AppState.currentState = state;
  appStateListeners.forEach((listener) => listener(state));
}

beforeEach(() => {
  jest.useFakeTimers();
  AppState.currentState = "active";
  mockMotionAllowed = true;
  mockNativeThrows = false;
  mockDimensions = { width: 402, height: 874, scale: 1, fontScale: 1 };
  mockControls = new SimulationControlClient((deliver) => {
    let state = createDefaultSimulationSnapshot();
    state.deviceStates['master-blinds'] = { on: false, level: 0 };
    state.deviceStates['entry-gate'] = { on: false, level: 0 };
    for (const id of ['master-light', 'master-bedside-left', 'master-bedside-right']) state.deviceStates[id] = { on: true, level: 65 };
    return { dispose: jest.fn(), pauseSafety: jest.fn(), handleMessage: (input) => {
      const message = parseSimulationRequest(input);
      if (!message) return false;
      if (message.type === 'patch') state = mergeSimulationChanges(state, message.changes);
      deliver({ channel: 'vantahome-simulation', version: 1, type: 'snapshot', state, access: FULL_SCENE_ACCESS,
        ...(message.type === 'patch' ? { acknowledgedRequestId: message.requestId } : {}) });
      return true;
    } };
  });
  mockControls.connect();
  jest.spyOn(AppState, "addEventListener").mockImplementation((_event, listener) => {
    appStateListeners.add(listener);
    return { remove: () => { appStateListeners.delete(listener); } };
  });
});
afterEach(() => {
  cleanup();
  appStateListeners.clear();
  mockControls.dispose();
  jest.clearAllTimers();
  jest.useRealTimers();
  jest.restoreAllMocks();
});

test('the standalone Lab can clear a simulated incident and reopen full controls', () => {
  const screen = render(<RendererLab active />);
  fireEvent.press(screen.getByLabelText('Blinds full controls'));
  act(() => mockControls.runAction('family-smoke', 'smoke-test-alarm'));
  expect(screen.queryByLabelText('Close device controls')).toBeNull();
  fireEvent.press(screen.getByText('Acknowledge simulation'));
  fireEvent.press(screen.getByLabelText('Review emergency simulation'));
  fireEvent.press(screen.getByText('Clear simulated sources'));
  fireEvent.press(screen.getByText('Reset simulation incident'));
  expect(mockControls.getSnapshot().state.deviceStates['family-smoke'].settings?.fireIncidentActive).toBe(false);
  fireEvent.press(screen.getByLabelText('Blinds full controls'));
  expect(screen.getByLabelText('Close device controls')).toBeTruthy();
});

test('one foreground clock advances gate and energy across renderer switches without replaying time away', () => {
  const energy = jest.spyOn(mockControls, 'advanceEnergy');
  const screen = render(<RendererLab active />);
  act(() => {
    mockControls.setSetting('entry-gate', 'autoCloseDelaySec', 5);
    mockControls.setSetting('entry-gate', 'autoCloseEnabled', true);
    mockControls.runAction('entry-gate', 'gate-command-open');
  });
  fireEvent.press(screen.getByLabelText('Use Filament renderer'));
  act(() => jest.advanceTimersByTime(6000));
  expect(mockNativeProps.settings.gate).toBe(75);
  expect(energy).toHaveBeenCalledTimes(1);
  act(() => onAppState('background'));
  act(() => jest.advanceTimersByTime(30000));
  act(() => onAppState('active'));
  expect(mockNativeProps.settings.gate).toBe(75);
  expect(energy).toHaveBeenCalledTimes(1);
  act(() => jest.advanceTimersByTime(5000));
  expect(energy).toHaveBeenCalledTimes(2);
});

test('Lab presents power interruption reviews and cancels pending changes on background', () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => undefined);
  const cancel = jest.fn(), confirm = jest.fn();
  render(<RendererLab active />);
  act(() => requestEnergyReviewPrompt({ affectedDeviceIds: ['kitchen-fridge'], lostWatts: 180, key: 'lab' },
    { isCurrent: () => true, cancel, confirm }));
  expect(alert.mock.calls[0]?.[0]).toBe('Keep your home powered');
  act(() => onAppState('background'));
  expect(cancel).toHaveBeenCalledTimes(1);
  expect(confirm).not.toHaveBeenCalled();
});

test("starts with Three.js and keeps shared device settings across renderer switches", () => {
  const screen = render(<RendererLab active />);
  expect(screen.queryByTestId("native-lab")).toBeNull();
  act(() => mockWebProps.onEvent({ type: "ready" }));
  fireEvent.press(screen.getByLabelText("Lights"));
  fireEvent.press(screen.getByLabelText("Blinds"));
  expect(mockWebProps.settings.lights).toBe(false);
  expect(mockWebProps.settings.blinds).toBe(100);
  fireEvent.press(screen.getByLabelText("Use Filament renderer"));
  expect(screen.queryByTestId("web-lab")).toBeNull();
  expect(screen.getByTestId("native-lab")).toBeTruthy();
  expect(mockNativeProps.settings.lights).toBe(false);
  expect(mockNativeProps.settings.blinds).toBe(100);
  fireEvent.press(screen.getByLabelText('Lights'));
  expect(mockNativeProps.settings.lightStates?.ceiling?.on).toBe(true);
  expect(mockNativeProps.settings.lightStates?.left?.on).toBe(true);
  expect(mockNativeProps.settings.lightStates?.right?.on).toBe(true);
  fireEvent.press(screen.getByLabelText("Use Three.js renderer"));
  expect(mockWebProps.settings.blinds).toBe(100);
});

test("ignores stale ready and metrics events even after switching back to the same renderer", () => {
  const screen = render(<RendererLab active />);
  const oldWebEvent = mockWebProps.onEvent;
  fireEvent.press(screen.getByLabelText("Use Filament renderer"));
  fireEvent.press(screen.getByLabelText("Use Three.js renderer"));
  act(() => {
    oldWebEvent({ type: "ready" });
    oldWebEvent({ type: "metrics", frames: 500, p50: 20, p95: 80, slowFrames: 10 });
  });
  expect(screen.getByText("Preparing your home")).toBeTruthy();
  expect(screen.queryByText("80.0ms")).toBeNull();
  act(() => mockWebProps.onEvent({ type: "ready" }));
  expect(screen.queryByText("Preparing your home")).toBeNull();
});

test("unmounts inactive graphics and retains controls through background and resume", () => {
  const screen = render(<RendererLab active />);
  fireEvent.press(screen.getByLabelText("Lights"));
  const oldWebEvent = mockWebProps.onEvent;
  act(() => onAppState("background"));
  expect(screen.queryByTestId("web-lab")).toBeNull();
  act(() => oldWebEvent({ type: "error", message: "Stale failure" }));
  expect(screen.queryByText("Stale failure")).toBeNull();
  act(() => onAppState("active"));
  expect(screen.getByTestId("web-lab")).toBeTruthy();
  expect(mockWebProps.settings.lights).toBe(false);
  screen.rerender(<RendererLab active={false} />);
  expect(screen.queryByTestId("web-lab")).toBeNull();
});

test("times out an unready renderer and retries with fresh event ownership", () => {
  const screen = render(<RendererLab active />);
  const timedOutEvent = mockWebProps.onEvent;
  act(() => jest.advanceTimersByTime(90_000));
  expect(screen.getByText("Let’s reload the scene")).toBeTruthy();
  expect(screen.queryByTestId("web-lab")).toBeNull();
  act(() => timedOutEvent({ type: "ready" }));
  expect(screen.getByText("Let’s reload the scene")).toBeTruthy();
  fireEvent.press(screen.getByText("Retry"));
  expect(screen.getByTestId("web-lab")).toBeTruthy();
  act(() => mockWebProps.onEvent({ type: "ready" }));
  act(() => jest.advanceTimersByTime(90_000));
  expect(screen.queryByText("Let’s reload the scene")).toBeNull();
});

test("recovers from native initialization errors without losing the Three.js fallback", () => {
  const expectedError = jest.spyOn(console, "error").mockImplementation(() => undefined);
  const screen = render(<RendererLab active />);
  mockNativeThrows = true;
  fireEvent.press(screen.getByLabelText("Use Filament renderer"));
  expect(screen.getByText("Let’s reload the scene")).toBeTruthy();
  fireEvent.press(screen.getByText("Use Three.js"));
  expect(screen.getByTestId("web-lab")).toBeTruthy();
  expect(expectedError).toHaveBeenCalled();
});

test("respects reduced motion while keeping device controls and model selection available", () => {
  mockMotionAllowed = false;
  const screen = render(<RendererLab active />);
  expect(mockWebProps.settings.motion).toBe(false);
  act(() => mockWebProps.onEvent({ type: "select", device: "lights" }));
  expect(screen.getByText("Bedroom lighting")).toBeTruthy();
  fireEvent.press(screen.getByLabelText("Lights"));
  expect(mockWebProps.settings.lights).toBe(false);
  openAdvancedControls(screen, 'Blinds');
  expect(screen.getByLabelText("Close device controls")).toBeTruthy();
  expect(screen.queryByLabelText('View device routines')).toBeNull();
});

/** Each full-control console keeps its exact settings behind More. */
function openAdvancedControls(screen: ReturnType<typeof render>, device: 'Blinds' | 'Lights' | 'Gate'): void {
  const name = { Blinds: 'blinds', Lights: 'lighting', Gate: 'gate' }[device];
  fireEvent.press(screen.getByLabelText(`${device} full controls`));
  fireEvent.press(screen.getByLabelText(`More ${name} controls`));
}

/** Follow visible pagination so integration checks work before or after native layout measurement. */
function advanceControlPagesUntil(screen: ReturnType<typeof render>, isVisible: () => boolean): void {
  for (let page = 0; page < 30; page++) {
    if (isVisible()) return;
    const next = screen.getByLabelText('Next controls page');
    expect(next.props.accessibilityState.disabled).toBe(false);
    fireEvent.press(next);
  }
  expect(isVisible()).toBe(true);
}

test('full controls change one fixture and both engines receive its brightness and color', () => {
  const screen = render(<RendererLab active />);
  const left = mockWebProps.settings.lightStates?.left;
  openAdvancedControls(screen, 'Lights');
  fireEvent(screen.getByLabelText('Brightness'), 'valueChange', 25);
  expect(mockWebProps.settings.lightStates?.ceiling?.brightness).toBe(24);
  expect(mockWebProps.settings.lightStates?.left).toEqual(left);
  advanceControlPagesUntil(screen, () => Boolean(screen.queryByLabelText(/Color: .*Choose option/)));
  fireEvent.press(screen.getByLabelText(/Color: .*Choose option/));
  advanceControlPagesUntil(screen, () => Boolean(screen.queryByRole('radio', { name: /Ice/ })));
  fireEvent.press(screen.getByRole('radio', { name: /Ice/ }));
  expect(mockWebProps.settings.lightStates?.ceiling?.colorHex).toBe('#A0E9FF');
  expect(mockWebProps.settings.lightStates?.left).toEqual(left);
  fireEvent.press(screen.getByLabelText('Close device controls'));
  fireEvent.press(screen.getByLabelText('Use Filament renderer'));
  expect(mockNativeProps.settings.lightStates).toEqual(mockWebProps.settings.lightStates);
});

test('Lab keeps device preferences without linking to household routines', () => {
  const screen = render(<RendererLab active />);
  fireEvent.press(screen.getByLabelText('Property'));
  openAdvancedControls(screen, 'Gate');
  fireEvent.press(screen.getByRole('tab', { name: 'Modes' }));
  advanceControlPagesUntil(screen, () => Boolean(screen.queryByLabelText('Auto-open preference')));
  fireEvent.press(screen.getByLabelText('Auto-open preference'));
  expect(screen.queryByLabelText('View device routines')).toBeNull();
  fireEvent.press(screen.getByLabelText('Close device controls'));
  fireEvent.press(screen.getByLabelText('Gate'));
  expect(mockControls.getSnapshot().state.deviceStates['entry-gate']).toMatchObject({ on: true, level: 100, settings: { autoOpenEnabled: true } });
});

test("offers only implemented property controls and bounds the gate slider", () => {
  const screen = render(<RendererLab active />);
  fireEvent.press(screen.getByLabelText("Property"));
  expect(screen.queryByLabelText("Lights")).toBeNull();
  expect(screen.getByLabelText("Gate")).toBeTruthy();
  fireEvent(screen.getByLabelText("Gate opening"), "valueChange", 135);
  expect(mockWebProps.settings.gate).toBe(100);
  fireEvent(screen.getByLabelText("Gate opening"), "valueChange", -20);
  expect(mockControls.getSnapshot().state.deviceStates['entry-gate'].settings).toMatchObject({ gatePhase: 'closing', gateCloseTargetPercent: 0 });
  act(() => { for (let second = 0; second < 4; second++) mockControls.advanceSafety(1); });
  expect(mockWebProps.settings.gate).toBe(0);
});

test("previews each weather mode without scrolling and preserves weather across engines", () => {
  const screen = render(<RendererLab active />);
  fireEvent.press(screen.getByLabelText("Property"));
  fireEvent.press(screen.getByLabelText("Weather: Clear. Preview. Change weather"));
  fireEvent.press(screen.getByLabelText("Preview light rain"));
  expect(mockWebProps.settings).toMatchObject({ weather: "light", windSpeed: 8 });
  fireEvent.press(screen.getByLabelText("Weather: Light rain. Preview. Change weather"));
  fireEvent.press(screen.getByLabelText("Preview heavy rain"));
  expect(mockWebProps.settings.weather).toBe("heavy");
  fireEvent.press(screen.getByLabelText("Weather: Heavy rain. Preview. Change weather"));
  fireEvent.press(screen.getByLabelText("Preview thunderstorm"));
  expect(mockWebProps.settings).toMatchObject({ weather: "storm", windSpeed: 48 });
  fireEvent.press(screen.getByLabelText("Use Filament renderer"));
  expect(mockNativeProps.settings).toMatchObject({ weather: "storm", windSpeed: 48 });
  fireEvent.press(screen.getByLabelText("Turn scene motion off"));
  expect(mockNativeProps.settings).toMatchObject({ weather: "storm", motion: false });
  fireEvent.press(screen.getByLabelText("Weather: Thunderstorm. Preview. Change weather"));
  fireEvent.press(screen.getByLabelText("Preview clear"));
  expect(mockNativeProps.settings).toMatchObject({ weather: "clear", windSpeed: 0 });
});

test('rotating Lab keeps the inspector available without a household navigation context', () => {
  mockDimensions = { width: 320, height: 562, scale: 1, fontScale: 1 };
  const screen = render(<RendererLab active />);
  openAdvancedControls(screen, 'Blinds');
  mockDimensions = { width: 1194, height: 834, scale: 1, fontScale: 1 };
  screen.rerender(<RendererLab active />);
  expect(screen.queryByRole('tab', { name: 'Routines' })).toBeNull();
  expect(screen.getByLabelText('Close device controls')).toBeTruthy();
  expect(mockControls.getSnapshot().state.deviceStates['master-blinds'].settings?.scheduleEnabled).not.toBe(true);
});
