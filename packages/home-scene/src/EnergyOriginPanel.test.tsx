// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { beforeEach, afterEach, expect, test, vi } from 'vitest';
import { EnergyOriginPanel } from './EnergyOriginPanel';
import { EnergyController } from './EnergyControlPanel';
import { getDevice } from './data';
import { createDefaultState, useHomeStore } from './state';
import { createEnergyRuntime, advanceEnergySimulation } from './energySimulation';
import { FULL_SCENE_ACCESS } from './sceneAccess';
import { formatSolarShare, originRingSegments } from './energyOriginPresentation';
import { readEnergyProvenance } from './energyProvenance';

let container: HTMLDivElement; let root: Root;

/** Start with a prospective daylight record, never a hard-coded percentage. */
function runtime() {
  const states = createDefaultState().deviceStates;
  for (const state of Object.values(states)) state.on = false;
  states['utility-battery'].on = true; states['utility-solar'] = { on: true, level: 100 };
  states['utility-energy'].settings = { gridAvailable: true };
  states['kitchen-fridge'].on = true;
  return advanceEnergySimulation(createEnergyRuntime(states), states, false, 5);
}

/** Exercise visible browser buttons rather than internal component state setters. */
function click(text: string): void {
  const button = [...container.querySelectorAll('button')].find((node) => node.textContent === text)!;
  expect(button).toBeTruthy(); act(() => button.click());
}

beforeEach(() => {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true);
  container = document.createElement('div'); document.body.append(container); root = createRoot(container);
  useHomeStore.setState({ ...createDefaultState(), access: FULL_SCENE_ACCESS, energy: null });
});
afterEach(() => { act(() => root.unmount()); container.remove(); vi.unstubAllGlobals(); });

test('source tabs are read-only and distinguish supplied, stored and imported energy', () => {
  const energy = runtime(); const before = JSON.stringify(energy);
  act(() => root.render(<EnergyOriginPanel runtime={energy} canView paused={false} />));
  expect(container.textContent).toContain('99% annual goal');
  expect(container.textContent).toContain('Unknown origin');
  click('Stored energy'); expect(container.textContent).toContain('proportional mix');
  click('Accounting'); expect(container.textContent).toContain('JPS imported');
  expect(container.textContent).toContain('Losses are not modeled');
  click('Home supply'); expect(container.textContent).toContain('via battery');
  expect(JSON.stringify(energy)).toBe(before);
});

test('revoking whole-home visibility immediately removes source history', () => {
  const energy = runtime();
  act(() => root.render(<EnergyOriginPanel runtime={energy} canView paused={false} />));
  act(() => root.render(<EnergyOriginPanel runtime={energy} canView={false} paused={false} />));
  expect(container.textContent).toContain('Whole-home energy access');
  expect(container.textContent).not.toContain('Unknown origin');
  expect(container.querySelector('svg')).toBeNull();
});

test('empty and paused histories never imply live or annual measurement', () => {
  act(() => root.render(<EnergyOriginPanel canView paused={false} />));
  expect(container.textContent).toContain('Start energy simulation');
  const energy = createEnergyRuntime(createDefaultState().deviceStates);
  act(() => root.render(<EnergyOriginPanel runtime={energy} canView paused={false} />));
  expect(container.textContent).toContain('No energy delivered yet');
  expect(container.querySelector('.energy-origin-headline strong')?.textContent).toBe('—');
  act(() => root.render(<EnergyOriginPanel runtime={energy} canView paused pauseReason="Household tracking paused" />));
  expect(container.textContent).toContain('Tracking paused');
  expect(container.textContent).toContain('Household tracking paused');
});

test('unserved demand is visible alongside the solar share, not only inside accounting', () => {
  const energy = runtime();
  energy.provenance = { ...energy.provenance!, unservedKwh: 0.02 };
  act(() => root.render(<EnergyOriginPanel runtime={energy} canView paused={false} />));
  expect(container.querySelector('.energy-origin-warning')?.textContent).toContain('20 Wh unserved');
});

test('Sources in the full console opens without changing requested state or runtime', () => {
  const energy = runtime(); useHomeStore.setState({ energy });
  const before = JSON.stringify(useHomeStore.getState().deviceStates);
  const device = getDevice('utility-energy')!;
  act(() => root.render(<EnergyController device={device} current={useHomeStore.getState().deviceStates[device.id]} />));
  click('Sources'); expect(container.querySelector('.energy-origin-panel')).not.toBeNull();
  expect(container.querySelector('.energy-grid-actions')).toBeNull();
  click('Power flow'); click('Sources');
  expect(useHomeStore.getState().energy).toBe(energy);
  expect(JSON.stringify(useHomeStore.getState().deviceStates)).toBe(before);
});

test('solar headline never rounds an under-target share up and empty rings do not invent proportions', () => {
  expect(formatSolarShare(98.999)).toBe('98.9%');
  expect(formatSolarShare(null)).toBe('—');
  const summary = readEnergyProvenance(createEnergyRuntime(createDefaultState().deviceStates));
  expect(originRingSegments(summary, false)).toEqual([]);
  expect(originRingSegments(summary, true)).toMatchObject([{ id: 'unknown', length: 100, offset: 0 }]);
});
