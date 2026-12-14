// @vitest-environment jsdom
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { PavilionEnergyDisplay, formatPavilionPower } from './PavilionEnergyDisplay';
import type { PavilionEnergyFlow } from './scene/pavilionEnergyFlow';

/** A small sensor and a waiting load must remain visible without fabricated supply. */
function fixture(): PavilionEnergyFlow {
  return {
    sources: [
      { id: 'solar', kw: 3.002, active: true, direction: 'to-bus' },
      { id: 'battery', kw: 3, active: true, direction: 'from-bus' },
      { id: 'grid', kw: 0, active: false, direction: 'idle' },
      { id: 'generator', kw: 0, active: false, direction: 'idle' },
    ],
    rooms: [
      { roomId: 'living', kw: 0.002, requestedKw: 0.002, waitingCount: 0, deviceCount: 1 },
      { roomId: 'utility', kw: 0, requestedKw: 3, waitingCount: 1, deviceCount: 1 },
    ],
    homeKw: 0.002, requestedKw: 3.002, unservedKw: 3, batteryPercent: 60,
  };
}

describe('pavilion energy readout', () => {
  it('retains useful units and never invents a missing reading', () => {
    expect(formatPavilionPower(0.002)).toBe('2 W');
    expect(formatPavilionPower(0.32)).toBe('320 W');
    expect(formatPavilionPower(5.2)).toBe('5.20 kW');
    expect(formatPavilionPower(0)).toBe('0.00 kW');
    expect(formatPavilionPower(undefined)).toBe('—');
    expect(formatPavilionPower(NaN)).toBe('—');
  });

  it('explains charging, idle sources and requested-but-unserved room demand', () => {
    const markup = renderToStaticMarkup(<PavilionEnergyDisplay flow={fixture()} unavailableReason="" onInspect={() => undefined} />);
    expect(markup).toContain('SIMULATION');
    expect(markup).toContain('Storage: 3.00 kW, Charging. Open controls.');
    expect(markup).toContain('JPS: 0.00 kW, Idle. Open controls.');
    expect(markup).toContain('Living room');
    expect(markup).toContain('2 W');
    expect(markup).toContain('1 waiting');
    expect(markup).toContain('3.00 kW of requested demand is waiting');
  });

  it('removes all source and room readings when authority is paused', () => {
    const markup = renderToStaticMarkup(<PavilionEnergyDisplay flow={null} unavailableReason="Shared-home power flow is not connected yet." onInspect={() => undefined} />);
    expect(markup).toContain('Shared-home power flow is not connected yet.');
    expect(markup).not.toContain('pavilion-energy-sources');
    expect(markup).not.toContain('Living room');
    expect(markup).not.toContain('kW');
  });

  it('opens the matching controller for inspection without mutating the flow', () => {
    vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
    vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener() {}, removeEventListener() {} }));
    const container = document.createElement('div');
    const root = createRoot(container);
    const flow = fixture();
    const before = JSON.stringify(flow);
    const inspect = vi.fn();
    try {
      act(() => root.render(<PavilionEnergyDisplay flow={flow} unavailableReason="" onInspect={inspect} />));
      for (const button of container.querySelectorAll<HTMLButtonElement>('button')) act(() => button.click());
      expect(inspect.mock.calls.flat()).toEqual(['utility-energy', 'utility-solar', 'utility-battery', 'utility-energy', 'utility-generator']);
      expect(JSON.stringify(flow)).toBe(before);
    } finally {
      act(() => root.unmount());
      vi.unstubAllGlobals();
    }
  });
});
