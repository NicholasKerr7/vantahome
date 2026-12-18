import type { FixtureGeometry, VectorTuple } from './deviceGeometry';

/** Reuse fitted appliance bodies in Blender, adding only the illuminated display at its bezel. */
function display(position: VectorTuple, size: VectorTuple): FixtureGeometry {
  return { parts: [{ name: 'panel', position, size, shape: 'box', rotation: [0, 0, 0], material: 'screen', role: 'display' }] };
}

/** Share the existing calibrated equipment. Empty assemblies are operable meshes in the lower GLB. */
export function lowerFixtures(library: Record<string, FixtureGeometry>): Record<string, FixtureGeometry> {
  const fitted = { parts: [] };
  const hardware: Record<string, FixtureGeometry> = {
    'lower-lounge-light': library['bedroom-3-light'],
    'lower-lounge-tv': fitted,
    'lower-lounge-speaker': display([0, 0.03, 0.063], [0.09, 0.006, 0.004]),
    'lower-lounge-ac': library['bedroom-3-ac'],
    'lower-lounge-smoke': library['bedroom-3-smoke'],
    'lower-lounge-door': fitted,
    'lower-lounge-glass': fitted,
    'lower-kitchen-light': library['laundry-light'],
    'lower-kitchen-fridge': display([0.09, 1.46, 0.295], [0.12, 0.072, 0.005]),
    'lower-kitchen-washer': display([-0.075, 0.774, 0.311], [0.15, 0.035, 0.004]),
    'lower-kitchen-stove': library['kitchen-stove'],
    'lower-kitchen-smoke': library['bedroom-3-smoke'],
    'lower-kitchen-door': fitted,
    'lower-kitchen-window': fitted,
    'lower-bedroom-curtains': fitted,
    'lower-bedroom-glass': fitted,
  };
  for (const room of ['lower-bedroom', 'lower-guest']) {
    hardware[room + '-light'] = library[room === 'lower-bedroom' ? 'bedroom-3-light' : 'laundry-light'];
    hardware[room + '-bedside'] = fitted;
    hardware[room + '-ac'] = library['bedroom-3-ac'];
    hardware[room + '-smoke'] = library['bedroom-3-smoke'];
    hardware[room + '-door'] = fitted;
  }
  for (const room of ['lower-ensuite', 'lower-bath']) {
    hardware[room + '-light'] = library['bath-1-light'];
    hardware[room + '-fan'] = library['bath-1-fan'];
    hardware[room + '-door'] = fitted;
  }
  return hardware;
}
