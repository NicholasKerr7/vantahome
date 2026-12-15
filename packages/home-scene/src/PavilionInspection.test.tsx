// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { describe, expect, it, vi } from 'vitest';
import { PavilionInspection, showsPavilionMarker, usePavilionInspection } from './PavilionInspection';
import { PAVILION_EQUIPMENT } from './scene/pavilionLayout';

/** Stand in for projected controls, observing the same presentation contract as the canvas. */
function Probe() {
  const inspection = usePavilionInspection();
  return <output>{inspection ? Object.keys(PAVILION_EQUIPMENT)
    .filter((id) => showsPavilionMarker(inspection, id)).join(' ') : 'outside'}</output>;
}

describe('pavilion inspection', () => {
  it('shares the compact and wide lenses, survives temporary controls and resets when leaving the room', () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    const element = document.createElement('div');
    const root = createRoot(element);
    /** Use the same subtree so camera changes cannot pass through a scene remount. */
    function render(active: boolean, showControls = true) {
      act(() => root.render(<PavilionInspection active={active} showControls={showControls}><Probe /></PavilionInspection>));
    }
    /** Report only currently displayed device IDs, independent of language and icon artwork. */
    function shown() {
      return element.querySelector('output')!.textContent;
    }
    try {
      render(true);
      const initial = element.querySelector('output');
      expect(shown()).toBe(Object.keys(PAVILION_EQUIPMENT).join(' '));
      act(() => element.querySelector<HTMLButtonElement>('[aria-label="Water equipment"]')!.click());
      expect(shown()).toBe('utility-water utility-water-heater');
      const select = element.querySelector('select')!;
      expect(select.value).toBe('water');
      act(() => {
        select.value = 'backup';
        select.dispatchEvent(new Event('change', { bubbles: true }));
      });
      expect(shown()).toBe('utility-generator');
      render(true, false);
      expect(shown()).toBe('utility-generator');
      expect(element.querySelector('button')).toBeNull();
      render(true);
      act(() => element.querySelector<HTMLButtonElement>('[aria-label="Device markers"]')!.click());
      expect(shown()).toBe('');
      render(false);
      expect(shown()).toBe('outside');
      expect(element.querySelector('button')).toBeNull();
      render(true);
      expect(shown()).toBe(Object.keys(PAVILION_EQUIPMENT).join(' '));
      expect(element.querySelector('output')).toBe(initial);
    } finally {
      act(() => root.unmount());
      vi.unstubAllGlobals();
    }
  });
});
