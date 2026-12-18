import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { bindSceneVisibilityScheduling } from "./visibilityScheduling";

/** Exercise the real subscription lifecycle without mounting a WebGL renderer. */
function visibilitySource(hidden = false) {
  const events = new EventTarget();
  const page = {
    hidden,
    addEventListener: events.addEventListener.bind(events),
    removeEventListener: events.removeEventListener.bind(events),
  };
  return {
    page,
    events,
    /** Deliver the same event the browser emits after a visibility transition. */
    change(next: boolean) {
      page.hidden = next;
      events.dispatchEvent(new Event("visibilitychange"));
    },
  };
}

describe("scene visibility scheduling", () => {
  it("keeps a visible covered canvas on demand, permitting resize and asset invalidations", () => {
    const source = visibilitySource();
    const setFrameloop = vi.fn();
    const invalidate = vi.fn();
    const { dispose } = bindSceneVisibilityScheduling(
      source.page,
      true,
      setFrameloop,
      invalidate,
    );
    expect(setFrameloop.mock.calls).toEqual([["demand"]]);
    expect(invalidate).toHaveBeenCalledTimes(1);
    source.change(true);
    expect(setFrameloop).toHaveBeenLastCalledWith("never");
    expect(invalidate).toHaveBeenCalledTimes(1);
    source.change(false);
    expect(setFrameloop).toHaveBeenLastCalledWith("demand");
    expect(invalidate).toHaveBeenCalledTimes(2);
    dispose();
  });

  it("restores continuous rendering after dismissal without retaining the old covered listener", () => {
    const source = visibilitySource();
    const setFrameloop = vi.fn();
    const invalidate = vi.fn();
    const { dispose: dismiss } = bindSceneVisibilityScheduling(
      source.page,
      true,
      setFrameloop,
      invalidate,
    );
    dismiss();
    const { dispose } = bindSceneVisibilityScheduling(
      source.page,
      false,
      setFrameloop,
      invalidate,
    );
    expect(setFrameloop.mock.calls).toEqual([["demand"], ["always"]]);
    source.change(true);
    source.change(false);
    expect(setFrameloop.mock.calls).toEqual([
      ["demand"],
      ["always"],
      ["never"],
      ["always"],
    ]);
    expect(invalidate).toHaveBeenCalledTimes(3);
    dispose();
    source.change(true);
    expect(setFrameloop).toHaveBeenCalledTimes(4);
  });

  it("does not start a frame while mounting or changing coverage in a hidden document", () => {
    const source = visibilitySource(true);
    const setFrameloop = vi.fn();
    const invalidate = vi.fn();
    const { dispose: covered } = bindSceneVisibilityScheduling(
      source.page,
      true,
      setFrameloop,
      invalidate,
    );
    covered();
    const { dispose } = bindSceneVisibilityScheduling(
      source.page,
      false,
      setFrameloop,
      invalidate,
    );
    expect(setFrameloop.mock.calls).toEqual([["never"], ["never"]]);
    expect(invalidate).not.toHaveBeenCalled();
    source.change(false);
    expect(setFrameloop).toHaveBeenLastCalledWith("always");
    expect(invalidate).toHaveBeenCalledTimes(1);
    dispose();
  });
});

describe("idle scene pacing", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    // A 60 Hz display, advanced deterministically without a live browser.
    vi.stubGlobal("requestAnimationFrame", (paint: FrameRequestCallback) =>
      setTimeout(() => paint(performance.now()), 1000 / 60));
    vi.stubGlobal("cancelAnimationFrame", clearTimeout);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  it("paces ambient frames, wakes on a drag, extends the active window and stops on hide", () => {
    const { page, events, change } = visibilitySource();
    const mode = vi.fn();
    const paint = vi.fn();
    const { dispose } = bindSceneVisibilityScheduling(page, false, mode, paint);
    vi.advanceTimersByTime(3400);
    expect(mode).toHaveBeenLastCalledWith("demand");
    paint.mockClear();
    vi.advanceTimersByTime(2000);
    expect(paint.mock.calls.length).toBeGreaterThanOrEqual(59);
    expect(paint.mock.calls.length).toBeLessThanOrEqual(61);
    events.dispatchEvent(new Event("pointermove"));
    expect(mode).toHaveBeenLastCalledWith("demand");
    events.dispatchEvent(new Event("pointerdown"));
    vi.advanceTimersByTime(3100);
    events.dispatchEvent(Object.assign(new Event("pointermove"), { buttons: 1 }));
    vi.advanceTimersByTime(2500);
    expect(mode).toHaveBeenLastCalledWith("always");
    vi.advanceTimersByTime(900);
    expect(mode).toHaveBeenLastCalledWith("demand");
    change(true);
    expect(mode).toHaveBeenLastCalledWith("never");
    expect(vi.getTimerCount()).toBe(0);
    change(false);
    expect(mode).toHaveBeenLastCalledWith("always");
    dispose();
    expect(vi.getTimerCount()).toBe(0);
    mode.mockClear();
    events.dispatchEvent(new Event("wheel"));
    expect(mode).not.toHaveBeenCalled();
  });

  it("sleeps with reduced motion while remaining responsive to zoom and keyboard input", () => {
    const { page, events } = visibilitySource();
    const mode = vi.fn();
    const paint = vi.fn();
    const { dispose } = bindSceneVisibilityScheduling(page, false, mode, paint, true);
    for (const name of ["wheel", "keydown", "pointerup"]) {
      vi.advanceTimersByTime(1500);
      expect(mode).toHaveBeenLastCalledWith("demand");
      expect(vi.getTimerCount()).toBe(0);
      paint.mockClear();
      vi.advanceTimersByTime(10000);
      expect(paint).not.toHaveBeenCalled();
      events.dispatchEvent(new Event(name));
      expect(mode).toHaveBeenLastCalledWith("always");
      expect(paint).toHaveBeenCalledTimes(1);
    }
    dispose();
  });

  it.each(["still", "breeze"] as const)("keeps %s responsive to gestures, backgrounding and cleanup", (idle) => {
    const { page, events, change } = visibilitySource();
    const mode = vi.fn();
    const paint = vi.fn();
    const { dispose } = bindSceneVisibilityScheduling(page, false, mode, paint, false, idle);
    expect(mode).toHaveBeenLastCalledWith("demand");
    paint.mockClear();
    vi.advanceTimersByTime(2000);
    const expected = idle === "still" ? 0 : 40;
    expect(Math.abs(paint.mock.calls.length - expected)).toBeLessThanOrEqual(idle === "still" ? 0 : 1);
    events.dispatchEvent(new Event("pointerdown"));
    expect(mode).toHaveBeenLastCalledWith("always");
    vi.advanceTimersByTime(3300);
    expect(mode).toHaveBeenLastCalledWith("demand");
    change(true);
    expect(mode).toHaveBeenLastCalledWith("never");
    expect(vi.getTimerCount()).toBe(0);
    change(false);
    expect(mode).toHaveBeenLastCalledWith("demand");
    dispose();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("starts the tour at its ambient rate without triggering a gesture or interrupting a drag", () => {
    const { page, events, change } = visibilitySource();
    const mode = vi.fn();
    const paint = vi.fn();
    const binding = bindSceneVisibilityScheduling(page, false, mode, paint, false, "still");
    binding.setCadence("normal");
    paint.mockClear();
    vi.advanceTimersByTime(2000);
    expect(Math.abs(paint.mock.calls.length - 60)).toBeLessThanOrEqual(1);
    expect(mode.mock.calls).toEqual([["demand"]]);
    events.dispatchEvent(new Event("pointerdown"));
    binding.setCadence("still");
    vi.advanceTimersByTime(3000);
    expect(mode).toHaveBeenLastCalledWith("always");
    vi.advanceTimersByTime(300);
    expect(mode).toHaveBeenLastCalledWith("demand");
    expect(vi.getTimerCount()).toBe(0);
    change(true);
    paint.mockClear();
    binding.setCadence("breeze");
    expect(paint).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
    binding.dispose();
  });

  it("never starts animation for an input over a covered scene", () => {
    const { page, events } = visibilitySource();
    const mode = vi.fn();
    const { dispose } = bindSceneVisibilityScheduling(page, true, mode, vi.fn());
    events.dispatchEvent(new Event("pointerdown"));
    vi.advanceTimersByTime(6000);
    expect(mode.mock.calls).toEqual([["demand"]]);
    expect(vi.getTimerCount()).toBe(0);
    dispose();
  });
});
