// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { deviceCardReading } from './dashboardCardPresentation';
import { getDevice } from './data';
import { DeviceControlSheet } from './DeviceControlSheet';
import { QuickDeviceControls } from './QuickDeviceControls';
import { EMPTY_SCENE_ACCESS, FULL_SCENE_ACCESS } from './sceneAccess';
import { createDefaultState, useHomeStore } from './state';

const lounge = 'lower-lounge-glass';
const bedroom = 'lower-bedroom-glass';
let container: HTMLDivElement;
let root: Root;

/** Read the same state used by the room renderer and quick controls. */
function devices() { return useHomeStore.getState().deviceStates; }

/** Press an absolute film mode through the real full-controls panel. */
function choose(label: string) {
  const button = [...container.querySelectorAll<HTMLButtonElement>('.privacy-glass-choices button')]
    .find((item) => item.textContent === label);
  expect(button, label).toBeDefined();
  act(() => button!.click());
}

/** Avoid leaking simulated role or power overrides between tests. */
function resetHome() {
  useHomeStore.setState({ ...createDefaultState(), access: FULL_SCENE_ACCESS, energyMode: 'local', powerPausedDeviceIds: [] });
}

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  Object.defineProperty(HTMLDialogElement.prototype, 'showModal', { configurable: true, value() {} });
  Object.defineProperty(HTMLDialogElement.prototype, 'close', { configurable: true, value() {} });
  resetHome();
  container = document.createElement('div');
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  delete (HTMLDialogElement.prototype as Partial<HTMLDialogElement>).showModal;
  delete (HTMLDialogElement.prototype as Partial<HTMLDialogElement>).close;
  resetHome();
  vi.unstubAllGlobals();
});

describe('Garden privacy glass', () => {
  it.each([lounge, bedroom])('changes only %s, keeping the other film and all openings unchanged', (id) => {
    const device = getDevice(id)!;
    useHomeStore.getState().setDeviceLevel('lower-bedroom-curtains', 40);
    useHomeStore.getState().setDeviceLevel('lower-lounge-door', 50);
    const before = devices();
    act(() => root.render(<DeviceControlSheet deviceId={id} onClose={vi.fn()} />));
    expect(container.querySelector('.device-sheet-primary')).toBeNull();
    expect(container.textContent).toContain(id === lounge ? 'Terrace door 50% open' : 'Curtains move separately');
    expect(container.querySelector('.privacy-glass-art')?.getAttribute('data-clear')).toBe('true');
    choose('Frosted');
    choose('Frosted');
    expect(container.querySelector('.privacy-glass-art')?.getAttribute('data-clear')).toBe('false');
    expect(container.querySelector('.device-sheet-state')?.textContent).toBe('Frosted');
    expect(deviceCardReading(device, devices()[id])).toEqual({ value: 'Frosted', caption: 'PDLC film' });
    expect(devices()).toEqual({ ...before, [id]: expect.objectContaining({ on: false }) });
    choose('Clear');
    expect(devices()[id].on).toBe(true);
    expect(container.querySelector('.device-sheet-state')?.textContent).toBe('Clear');
  });

  it('uses film commands on small screens without exposing a power switch or slider', () => {
    act(() => root.render(<QuickDeviceControls deviceId={bedroom} onClose={vi.fn()} onFullControls={vi.fn()} />));
    const button = container.querySelector<HTMLButtonElement>('.quick-device-toggle')!;
    expect(button.getAttribute('aria-label')).toBe('Frost glass in Garden bedroom');
    expect(container.querySelector('[role="switch"], input')).toBeNull();
    act(() => button.click());
    expect(button.textContent).toBe('Clear glass');
    expect(container.querySelector('#quick-device-state')?.textContent).toBe('Frosted');
    act(() => button.click());
    expect(devices()[bedroom].on).toBe(true);
  });

  it('distinguishes a saved Clear setting from visible frosting during an interruption', () => {
    useHomeStore.setState({ energy: undefined, powerPausedDeviceIds: [lounge], motionDisabled: true });
    act(() => root.render(<DeviceControlSheet deviceId={lounge} onClose={vi.fn()} />));
    expect(container.querySelector('.privacy-glass-stage')?.getAttribute('data-motion-disabled')).toBe('true');
    expect(container.querySelector('.privacy-glass-art')?.getAttribute('data-clear')).toBe('false');
    expect(container.querySelector('.privacy-glass-choices [aria-pressed="true"]')?.textContent).toBe('Clear');
    expect(container.textContent).toContain('Frosted · waiting for power');
    expect(deviceCardReading(getDevice(lounge)!, devices()[lounge], true).value).toBe('Frosted');
    act(() => useHomeStore.setState({ powerPausedDeviceIds: [] }));
    expect(container.querySelector('.privacy-glass-art')?.getAttribute('data-clear')).toBe('true');
  });

  it('lets a quick action keep the film frosted after power returns', () => {
    useHomeStore.setState({ energy: undefined, powerPausedDeviceIds: [bedroom] });
    act(() => root.render(<QuickDeviceControls deviceId={bedroom} onClose={vi.fn()} onFullControls={vi.fn()} />));
    const button = container.querySelector<HTMLButtonElement>('.quick-device-toggle')!;
    expect(button.textContent).toBe('Keep frosted');
    act(() => button.click());
    act(() => useHomeStore.setState({ powerPausedDeviceIds: [] }));
    expect(devices()[bedroom].on).toBe(false);
    expect(container.querySelector('#quick-device-state')?.textContent).toBe('Frosted');
    expect(button.textContent).toBe('Clear glass');
  });

  it('drops the door position and write access when only the film is visible', () => {
    useHomeStore.getState().setDeviceLevel('lower-lounge-door', 100);
    act(() => root.render(<DeviceControlSheet deviceId={lounge} onClose={vi.fn()} />));
    expect(container.textContent).toContain('Terrace door 100% open');
    act(() => useHomeStore.setState({ access: { ...EMPTY_SCENE_ACCESS, roomIds: ['lower-lounge'], deviceIds: [lounge] } }));
    expect(container.textContent).toContain('Film preview only');
    expect(container.textContent).not.toContain('100% open');
    expect(container.querySelectorAll('.privacy-glass-choices button:disabled')).toHaveLength(2);
    expect(container.textContent).toContain('View only');
    choose('Frosted');
    expect(devices()[lounge].on).toBe(true);
    act(() => useHomeStore.setState({ access: EMPTY_SCENE_ACCESS }));
    expect(container.querySelector('dialog')).toBeNull();
  });
});
