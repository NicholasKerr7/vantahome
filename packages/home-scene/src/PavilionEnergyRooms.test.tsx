// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { PavilionEnergyRooms } from './PavilionEnergyRooms';
import { scenePresentationMessage, SCENE_PRESENTATION_CHANNEL } from './scenePresentation';

/** Dispatch real preference notifications while keeping frame timing deterministic. */
class MotionPreference extends EventTarget { matches = false; }
let root: Root; let container: HTMLDivElement; let media: MotionPreference;
let hidden = false; let width = 200; let height = 44; let contentWidth = 500;
let resize: () => void; let frames: Map<number, FrameRequestCallback>; let frameId = 0;
const rooms = [{ roomId: 'living', kw: 0.067, requestedKw: 0.067, waitingCount: 0, deviceCount: 1 },
  { roomId: 'utility', kw: 3.35, requestedKw: 3.35, waitingCount: 0, deviceCount: 1 }];

/** Simulate an actual visible overflow track rather than depending on jsdom layout. */
function render(reducedMotion = false): HTMLDivElement {
  act(() => root.render(<PavilionEnergyRooms rooms={rooms} reducedMotion={reducedMotion} formatPower={(kw) => `${kw} kW`} />));
  return container.querySelector<HTMLDivElement>('.pavilion-energy-destinations')!;
}

/** Step foreground frames independently from the pause timers. */
function advance(ms: number): void {
  act(() => { for (let elapsed = 0; elapsed < ms; elapsed += 16) {
    vi.advanceTimersByTime(Math.min(16, ms - elapsed));
    const callbacks = [...frames.values()]; frames.clear();
    callbacks.forEach((callback) => callback(performance.now()));
  } });
}

/** Preserve browser pointer types for touch-versus-hover behavior. */
function pointer(type: string, pointerType = 'touch'): Event {
  const event = new Event(type); Object.defineProperty(event, 'pointerType', { value: pointerType }); return event;
}

beforeEach(() => {
  vi.useFakeTimers(); vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  hidden = false; width = 200; height = 44; contentWidth = 500; frameId = 0; frames = new Map(); media = new MotionPreference();
  vi.stubGlobal('matchMedia', () => media);
  vi.spyOn(document, 'hidden', 'get').mockImplementation(() => hidden);
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockImplementation(() => width);
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockImplementation(() => height);
  vi.spyOn(HTMLElement.prototype, 'scrollWidth', 'get').mockImplementation(() => contentWidth);
  vi.stubGlobal('ResizeObserver', class { constructor(callback: () => void) { resize = callback; } observe() {} disconnect() {} });
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => { frames.set(++frameId, callback); return frameId; });
  vi.stubGlobal('cancelAnimationFrame', (id: number) => frames.delete(id));
  container = document.createElement('div'); document.body.append(container); root = createRoot(container);
});
afterEach(() => { act(() => root.unmount()); container.remove(); vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.useRealTimers(); });

test('glides with an opening pause, reads each room once and reverses without a reset jump', () => {
  contentWidth = 220; const track = render();
  advance(1600); expect(track.scrollLeft).toBe(0);
  advance(1000); expect(track.scrollLeft).toBeGreaterThan(10);
  advance(500); expect(track.scrollLeft).toBe(20);
  advance(1000); expect(track.scrollLeft).toBe(20);
  advance(1600); expect(track.scrollLeft).toBeLessThan(20);
  expect(container.querySelectorAll('.pavilion-energy-destination')).toHaveLength(rooms.length);
  expect(JSON.stringify(rooms)).toContain('3.35');
});

test('explicit pause stays stopped until resumed and keeps the current offset', () => {
  const track = render(); advance(3000); const position = track.scrollLeft;
  act(() => container.querySelector<HTMLButtonElement>('button')!.click());
  expect(container.querySelector('button')?.getAttribute('aria-label')).toBe('Resume automatic room scrolling');
  advance(10000); expect(track.scrollLeft).toBe(position); expect(frames.size).toBe(0);
  act(() => container.querySelector<HTMLButtonElement>('button')!.click());
  advance(3000); expect(track.scrollLeft).toBeGreaterThan(position);
});

test('touch and momentum own the scroll surface until a quiet interval has passed', () => {
  const track = render(); advance(3000);
  act(() => { track.dispatchEvent(pointer('pointerenter')); track.dispatchEvent(pointer('pointerdown')); });
  track.scrollLeft = 100; advance(7000); expect(track.scrollLeft).toBe(100);
  act(() => window.dispatchEvent(pointer('pointerup'))); advance(4000);
  act(() => { track.scrollLeft = 140; track.dispatchEvent(new Event('scroll')); });
  advance(4000); expect(track.scrollLeft).toBe(140);
  advance(2000); expect(track.scrollLeft).toBeGreaterThan(140);
});

test('mouse hover and keyboard navigation remain stationary without swallowing native input', () => {
  const track = render(); advance(3000); const position = track.scrollLeft;
  act(() => track.dispatchEvent(pointer('pointerenter', 'mouse'))); advance(7000); expect(track.scrollLeft).toBe(position);
  act(() => track.dispatchEvent(pointer('pointerleave', 'mouse'))); advance(6000); expect(track.scrollLeft).toBeGreaterThan(position);
  const event = new KeyboardEvent('keydown', { key: 'ArrowRight', cancelable: true });
  act(() => track.dispatchEvent(event)); const keyed = track.scrollLeft;
  advance(7000); expect(track.scrollLeft).toBe(keyed); expect(event.defaultPrevented).toBe(false);
  act(() => track.dispatchEvent(new Event('blur'))); advance(6000); expect(track.scrollLeft).toBeGreaterThan(keyed);
});

test('system and app reduced motion disable automation while preserving the manual region', () => {
  const track = render(true); advance(5000); expect(track.scrollLeft).toBe(0); expect(container.querySelector('button')).toBeNull();
  render(false); advance(3000); expect(track.scrollLeft).toBeGreaterThan(0);
  act(() => { media.matches = true; media.dispatchEvent(new Event('change')); });
  const position = track.scrollLeft; advance(5000); expect(track.scrollLeft).toBe(position); expect(frames.size).toBe(0);
  expect(track.tabIndex).toBe(0); expect(track.getAttribute('role')).toBe('region');
});

test('background and host suspension stop all motion without replaying elapsed time', () => {
  vi.stubGlobal('ReactNativeWebView', {});
  const track = render(); advance(3000); const position = track.scrollLeft;
  act(() => track.dispatchEvent(pointer('pointerdown')));
  act(() => { hidden = true; document.dispatchEvent(new Event('visibilitychange')); });
  advance(60000); expect(track.scrollLeft).toBe(position); expect(frames.size).toBe(0);
  act(() => { hidden = false; document.dispatchEvent(new Event('visibilitychange')); }); advance(1900);
  expect(track.scrollLeft - position).toBeLessThan(3);
  expect(track.scrollLeft).toBeGreaterThan(position);
  act(() => window.dispatchEvent(new CustomEvent(SCENE_PRESENTATION_CHANNEL, { detail: scenePresentationMessage(true) })));
  const suspended = track.scrollLeft; advance(10000); expect(track.scrollLeft).toBe(suspended); expect(frames.size).toBe(0);
});

test('fitting or CSS-hidden content schedules no loop and room reading refreshes retain position', () => {
  contentWidth = 100; const track = render(); advance(5000); expect(frames.size).toBe(0); expect(container.querySelector('button')).toBeNull();
  contentWidth = 500; act(() => resize()); advance(1000); expect(track.scrollLeft).toBeGreaterThan(0);
  const position = track.scrollLeft; render(); expect(track.scrollLeft).toBe(position);
  height = 0; act(() => resize()); advance(5000); expect(track.scrollLeft).toBe(position); expect(frames.size).toBe(0);
  act(() => root.render(null)); expect(vi.getTimerCount()).toBe(0); expect(frames.size).toBe(0);
});
