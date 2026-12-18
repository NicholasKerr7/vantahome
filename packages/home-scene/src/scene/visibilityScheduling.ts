import type { AmbientCadence } from './landscapeRendering';

type SceneFrameLoop = "always" | "demand" | "never";
type VisibilitySource = Pick<
  Document,
  "hidden" | "addEventListener" | "removeEventListener"
>;

const INTERACTION_MS = 3200;
const SETTLE_MS = 400;
const INPUT_EVENTS = ["pointerdown", "pointermove", "pointerup", "wheel", "keydown"];

/** Give gestures the full refresh rate, pace ambient motion and let static views sleep. */
export function bindSceneVisibilityScheduling(
  page: VisibilitySource,
  suspended: boolean,
  setFrameloop: (mode: SceneFrameLoop) => void,
  invalidate: () => void,
  reducedMotion = false,
  initialCadence: AmbientCadence = 'normal',
) {
  let idle = initialCadence;
  let frameMs = 0;
  let settleTimer: ReturnType<typeof setTimeout> | undefined;
  let ambientFrame: number | undefined;
  let nextPaint = 0;
  let activeUntil = 0;

  /** Align with the display clock and skip missed frames instead of playing catch-up. */
  function paceMotion(now: number) {
    if (now + 1 >= nextPaint) {
      invalidate();
      nextPaint = Math.max(nextPaint + frameMs, now + frameMs / 2);
    }
    ambientFrame = requestAnimationFrame(paceMotion);
  }

  /** A single deadline timer handles a whole drag, even with high-frequency pointer events. */
  function settle() {
    const remaining = activeUntil - performance.now();
    if (remaining > 0) {
      settleTimer = setTimeout(settle, Math.ceil(remaining));
      return;
    }
    settleTimer = undefined;
    setFrameloop("demand");
    scheduleAmbient();
  }

  /** Replace only the automatic paint loop, keeping the camera clock and gesture deadline. */
  function scheduleAmbient() {
    if (ambientFrame !== undefined) cancelAnimationFrame(ambientFrame);
    ambientFrame = undefined;
    if (!reducedMotion && idle !== 'still') {
      // At 20 fps the 50 ms wind step stays within the vegetation shader's limit.
      frameMs = 1000 / (idle === 'breeze' ? 20 : 30);
      nextPaint = performance.now() + frameMs;
      ambientFrame = requestAnimationFrame(paceMotion);
    }
  }

  /** Waking for weather, a device change or the tour must not simulate a user gesture. */
  function setCadence(next: AmbientCadence) {
    if (idle === next) return;
    idle = next;
    if (page.hidden || suspended || settleTimer !== undefined) return;
    scheduleAmbient();
    invalidate();
  }

  /** Cancel both kinds of pending work before hiding, resuming or unmounting. */
  function stopScheduling() {
    if (settleTimer !== undefined) clearTimeout(settleTimer);
    if (ambientFrame !== undefined) cancelAnimationFrame(ambientFrame);
    settleTimer = undefined;
    ambientFrame = undefined;
  }

  /** Ignore mouse hover. Touch, pen and mouse drags keep the camera responsive. */
  function interact(event?: Event) {
    if (page.hidden || suspended) return;
    if (event?.type === "pointermove" && !(event as PointerEvent).buttons) return;
    const duration = reducedMotion ? SETTLE_MS : INTERACTION_MS;
    activeUntil = performance.now() + duration;
    if (settleTimer !== undefined) return;
    stopScheduling();
    setFrameloop("always");
    invalidate();
    settleTimer = setTimeout(settle, duration);
  }

  /** Covered canvases can still redraw on asset arrival, resize or state invalidation. */
  function syncVisibility() {
    stopScheduling();
    if (page.hidden) setFrameloop("never");
    else if (suspended) {
      setFrameloop("demand");
      invalidate();
    } else if (idle !== 'normal') {
      activeUntil = 0;
      settle();
      invalidate();
    } else interact();
  }

  const inputOptions = { capture: true, passive: true };
  syncVisibility();
  page.addEventListener("visibilitychange", syncVisibility);
  if (!suspended) {
    for (const name of INPUT_EVENTS) page.addEventListener(name, interact, inputOptions);
  }
  /** Remove both timers and all event handlers when replacing a canvas binding. */
  function dispose() {
    stopScheduling();
    page.removeEventListener("visibilitychange", syncVisibility);
    for (const name of INPUT_EVENTS) page.removeEventListener(name, interact, inputOptions);
  }
  return { dispose, setCadence };
}
