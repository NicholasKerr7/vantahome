import { useLayoutEffect, useRef, useState, type RefObject } from 'react';
import { subscribeScenePresentation } from './scenePresentation';

const SPEED_PX_PER_SECOND = 18;
const END_PAUSE_MS = 1800;
const INTERACTION_PAUSE_MS = 5000;

/** Move the existing overflow surface gently, yielding to native gestures and presentation lifecycle. */
export function useAutomaticRoomScroll(track: RefObject<HTMLDivElement | null>, content: RefObject<HTMLDivElement | null>, paused: boolean, reducedMotion: boolean) {
  const [available, setAvailable] = useState(false);
  const direction = useRef(1);

  useLayoutEffect(() => {
    const element = track.current;
    const items = content.current;
    if (!element || !items) return;
    const media = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame: number | null = null;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let suspended = false;
    let hovered = false;
    let touching = false;
    let keyboardFocus = element.matches(':focus-visible');
    let manual = false;
    let maximum = 0;
    let position = element.scrollLeft;
    let lastTime = 0;
    let resumeAt = performance.now() + END_PAUSE_MS;

    /** Stop work immediately; no frame loop remains alive during pauses or hidden presentation. */
    function stop(): void {
      if (frame !== null) cancelAnimationFrame(frame);
      if (timer !== null) clearTimeout(timer);
      frame = timer = null;
      element!.removeAttribute('data-auto-scrolling');
    }

    /** Avoid layout polling: observers refresh visibility and available horizontal distance. */
    function measure(): void {
      maximum = element!.clientHeight > 0 ? Math.max(0, element!.scrollWidth - element!.clientWidth) : 0;
      setAvailable(maximum > 1 && !reducedMotion && !media.matches);
      update();
    }

    /** Integrate bounded foreground time without React renders or jumping back to the first room. */
    function tick(time: number): void {
      frame = null;
      const seconds = Math.min(0.05, Math.max(0, time - lastTime) / 1000);
      lastTime = time;
      position = Math.max(0, Math.min(maximum, position + direction.current * SPEED_PX_PER_SECOND * seconds));
      element!.scrollLeft = position;
      if ((direction.current > 0 && position >= maximum) || (direction.current < 0 && position <= 0)) {
        direction.current *= -1;
        resumeAt = time + END_PAUSE_MS;
        update();
      } else frame = requestAnimationFrame(tick);
    }

    /** Resume from the user's current offset only after all pause reasons have cleared. */
    function update(): void {
      stop();
      if (paused || reducedMotion || media.matches || document.hidden || suspended || hovered || touching || keyboardFocus || maximum <= 1) return;
      const delay = resumeAt - performance.now();
      if (delay > 0) { timer = setTimeout(update, delay); return; }
      manual = false;
      position = Math.max(0, Math.min(maximum, element!.scrollLeft));
      if (position >= maximum) direction.current = -1;
      if (position <= 0) direction.current = 1;
      lastTime = performance.now();
      element!.setAttribute('data-auto-scrolling', 'true');
      frame = requestAnimationFrame(tick);
    }

    /** Let touch momentum, wheel scrolling and keyboard movement settle before automatic playback. */
    function interact(): void { manual = true; resumeAt = performance.now() + INTERACTION_PAUSE_MS; update(); }
    /** Only mouse/pen hover suspends playback; a touch should not leave a sticky hover state. */
    function enter(event: PointerEvent): void { if (event.pointerType !== 'touch') { hovered = true; update(); } }
    /** Leave a short reading pause when the pointer exits. */
    function leave(): void { hovered = false; interact(); }
    /** Native scrolling owns the gesture; no pointer capture or default prevention is needed. */
    function down(): void { touching = true; interact(); }
    /** A release outside the strip must also free the automatic playback. */
    function up(): void { if (touching) { touching = false; interact(); } }
    /** Programmatic scroll events never postpone their own playback. */
    function scrolled(): void { if (manual) interact(); }
    /** Keyboard users can read and navigate the stationary region until focus leaves it. */
    function focus(): void { keyboardFocus = element!.matches(':focus-visible'); update(); }
    /** Retain a reading pause after keyboard focus moves elsewhere. */
    function blur(): void { keyboardFocus = false; interact(); }
    /** Keyboard input remains native and pauses even if focus-visible is unavailable. */
    function key(): void { keyboardFocus = true; interact(); }
    /** Background time is never replayed as a large position jump. */
    function visibility(): void {
      // A lock/background transition can swallow the matching pointer release.
      if (document.hidden || suspended) { touching = false; hovered = false; }
      resumeAt = performance.now() + END_PAUSE_MS;
      update();
    }

    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null;
    observer?.observe(element); observer?.observe(items);
    const unsubscribe = subscribeScenePresentation(window, (value) => { suspended = value; visibility(); });
    element.addEventListener('pointerenter', enter);
    element.addEventListener('pointerleave', leave);
    element.addEventListener('pointerdown', down, { passive: true });
    element.addEventListener('wheel', interact, { passive: true });
    element.addEventListener('scroll', scrolled, { passive: true });
    element.addEventListener('focus', focus);
    element.addEventListener('blur', blur);
    element.addEventListener('keydown', key);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    window.addEventListener('resize', measure);
    media.addEventListener('change', measure);
    document.addEventListener('visibilitychange', visibility);
    measure();
    return () => {
      stop(); observer?.disconnect(); unsubscribe();
      element.removeEventListener('pointerenter', enter);
      element.removeEventListener('pointerleave', leave);
      element.removeEventListener('pointerdown', down);
      element.removeEventListener('wheel', interact);
      element.removeEventListener('scroll', scrolled);
      element.removeEventListener('focus', focus);
      element.removeEventListener('blur', blur);
      element.removeEventListener('keydown', key);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      window.removeEventListener('resize', measure);
      media.removeEventListener('change', measure);
      document.removeEventListener('visibilitychange', visibility);
    };
  }, [track, content, paused, reducedMotion]);
  return available;
}
