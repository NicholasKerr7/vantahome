import type { Object3D } from 'three';
import site from '../site-layout.json';
import { fitLandingRails } from './landingRails';
import { cedarScreen, fascia, lantern, stoneField } from './houseMasonry';
import { BRASS, GRAPHITE, LIMESTONE, SHADOW, type HouseTrim } from './houseTrim';

/** Recess a warm timber ceiling behind the stone fascia. The slots light with the arrival path. */
function soffit(trim: HouseTrim, left: number, right: number, start: number, end: number, y: number) {
  const width = right - left, length = end - start;
  const centre = (start + end) / 2;
  const boards = Math.ceil(width / 0.2);
  const step = width / boards;
  trim.block('wood', SHADOW, [(left + right) / 2, y - 0.02, centre], [width, 0.043, length]);
  for (let i = 0; i < boards; i++) {
    trim.block('wood', i % 3 ? '#865133' : '#925a36', [left + (i + 0.5) * step, y - 0.047, centre],
      [step - 0.012, 0.026, length]);
  }
  for (const x of [left + 0.32, right - 0.32]) {
    trim.block('metal', GRAPHITE, [x, y - 0.064, centre], [0.092, 0.016, length - 0.46]);
    trim.block('lamp', '#d9c4a3', [x, y - 0.074, centre], [0.04, 0.009, length - 0.51]);
  }
}

/** Stone sleeves cover the old thin white supports without moving the handrail or supporting slab. */
function pier(trim: HouseTrim, x: number, z: number, bottom: number, top: number, entry: boolean) {
  const side = entry ? 0.434 : 0.383;
  const face = entry ? 'west' : 'east';
  const plane = x + (entry ? -side : side) / 2;
  const h = top - bottom;
  trim.block('stone', LIMESTONE, [x, bottom + h / 2, z], [side, h, side]);
  for (const y of [bottom + 0.109, top - 0.099]) {
    trim.block('metal', GRAPHITE, [x, y, z], [side + 0.022, 0.205, side + 0.022]);
    trim.block('metal', BRASS, [x, y + (y < bottom + 0.5 ? 0.106 : -0.106), z], [side + 0.025, 0.021, side + 0.025]);
  }
  trim.panel(face, plane, z - 0.133, z + 0.133, bottom + 0.22, top - 0.21, 0.018, 'metal', SHADOW);
  for (const offset of [-0.082, 0, 0.082]) {
    trim.panel(face, plane, z + offset - 0.034, z + offset + 0.034, bottom + 0.23, top - 0.22, 0.031, 'wood', '#a0663e', 0.018);
  }
}

/** A recessed threshold, floating tread and full-height frame finish the walk to the front veranda. */
export function addEntryVeranda(trim: HouseTrim) {
  // Keep the top of the landing fixed and clear the walkout ceiling below it.
  trim.block('stone', '#685b50', [3.68, -0.1725, -9.26], [2.14, 0.335, 4.63]);
  trim.block('stone', '#d9cbb2', [3.625, -0.029, -9.26], [2.21, 0.08, 4.64]);
  trim.block('stone', '#cbbcaa', [2.229, -0.14, -9.23], [0.774, 0.065, 2.58]);
  const landing = site.paths[0].elevation;
  trim.gradient('floor', [1.84, landing + 0.004, -9.23], 0.92, 2.58, 'contact', 0.53);
  trim.block('metal', SHADOW, [1.895, -0.201, -9.23], [0.04, 0.065, 2.43]);
  trim.block('lamp', '#dac19c', [1.868, -0.192, -9.23], [0.023, 0.022, 2.36]);
  // Recess the base and lip of each planter to frame the door without reducing its clear width.
  for (const z of [-10.786, -7.752]) {
    trim.gradient('floor', [3.18, 0.016, z], 1.36, 1.36, 'contact', 0.76);
    trim.block('stone', SHADOW, [3.18, 0.054, z], [0.556, 0.087, 0.596]);
    trim.block('stone', '#454344', [3.18, 0.365, z], [0.62, 0.545, 0.661]);
    trim.block('metal', BRASS, [3.18, 0.648, z], [0.623, 0.026, 0.664]);
    trim.block('stone', GRAPHITE, [3.18, 0.671, z], [0.62, 0.024, 0.661]);
    trim.block('stone', '#30251f', [3.18, 0.685, z], [0.559, 0.008, 0.597]);
  }
  for (const z of [-11.475, -7.02]) {
    pier(trim, 2.65, z, -0.01, 2.774, true);
    pier(trim, 2.65, z, 2.943, 5.51, true);
    const jamb = z < -10 ? -10.75 : -7.87;
    stoneField(trim, 'west', 4.724, jamb - 0.464, jamb + 0.464, 0.018, 2.728);
    lantern(trim, 'west', 4.637, jamb, 1.49);
    trim.gradient('floor', [3.57, 0.018, jamb], 2.28, 1.78, 'pool', 0.63);
  }
  // Frame only the jambs and transom. The custom leaf turns with the existing front-door hinge.
  for (const z of [-10.288, -8.45]) trim.panel('west', 4.724, z, z + 0.094, 0.009, 2.13, 0.11, 'metal', GRAPHITE);
  trim.panel('west', 4.724, -10.287, -8.357, 2.008, 2.133, 0.11, 'metal', GRAPHITE);
  cedarScreen(trim, 'west', 4.724, -10.28, -8.364, 2.14, 2.725);
  soffit(trim, 2.49, 4.718, -11.494, -6.953, 2.791);
  soffit(trim, 2.49, 4.812, -11.56, -6.97, 5.537);
  trim.block('wood', '#8d5434', [2.65, 3.998, -9.25], [0.1, 0.068, 4.43]);
  trim.block('metal', BRASS, [2.65, 3.958, -9.25], [0.084, 0.016, 4.43]);
  cedarScreen(trim, 'west', 2.575, -11.208, -10.415, 2.952, 5.484, true);
  for (const top of [2.946, 5.69]) {
    fascia(trim, 'west', 2.636, -11.74, -6.745, top, 0.328);
    fascia(trim, 'rear', -6.875, 2.633, 4.81, top, 0.13);
  }
  for (const z of [-10.775, -7.836]) lantern(trim, 'west', 4.81, z, 4.46);
  fascia(trim, 'west', 4.81, -6.9, -4.58, 5.69);
  trim.gradient('west', [4.802, 4.885, -9.26], 4.45, 1.18, 'shade', 0.53);
  trim.gradient('floor', [1.45, landing + 0.008, -9.23], 1.6, 2.58, 'pool', 0.55);
}

/** Carry the entry palette across the long upper garden terrace and sheltered kitchen landing. */
export function addGardenVeranda(trim: HouseTrim, source: Object3D) {
  for (const z of [-16.02, -13, -10.05, -7.1]) pier(trim, 16.5, z, 2.943, 5.51, false);
  for (const top of [2.946, 5.69]) {
    fascia(trim, 'east', 16.606, top > 5 ? -16.413 : -16.443, -6.82, top, 0.228);
    fascia(trim, 'rear', -6.975, 14.55, 16.608, top, 0.155);
  }
  fascia(trim, 'road', -16.134, 12.65, 16.607, 5.69, 0.279);
  // This 0.54 m return is open in the original mesh, exposing the store and closet from the garden.
  trim.block('stone', '#b5aa9b', [14.552, 1.222, -6.648], [0.152, 3.148, 0.564]);
  cedarScreen(trim, 'east', 14.628, -6.923, -6.373, 0, 2.702);
  fascia(trim, 'east', 14.629, -6.935, -6.491, 2.946);
  soffit(trim, 12.663, 16.538, -16.133, -7.136, 5.53);
  soffit(trim, 14.636, 16.55, -10.43, -7.072, 2.792);
  cedarScreen(trim, 'east', 16.605, -15.79, -14.804, 2.95, 5.466, true);
  cedarScreen(trim, 'east', 16.682, -14.118, -13.707, 0.01, 2.7);
  stoneField(trim, 'east', 16.682, -12.967, -12.616, 0.01, 2.7);
  lantern(trim, 'east', 16.769, -12.791, 1.64);
  trim.block('wood', '#925935', [16.5, 4.008, -11.562], [0.102, 0.075, 8.98]);
  trim.block('wood', '#925935', [14.57, 4.008, -16.026], [3.858, 0.075, 0.1]);
  trim.block('wood', '#925935', [15.52, 4.008, -7.101], [1.951, 0.075, 0.1]);
  fitLandingRails(source, trim.block, 1.101);
  trim.block('stone', '#83776a', [16.568, -0.174, -8.741], [0.198, 0.346, 3.455]);
  for (const z of [-14.55, -11.51, -8.57]) {
    trim.gradient('floor', [15.358, 2.96, z], 2.9, 3.24, 'pool', 0.38);
  }
  for (const z of [-12.14, -15.405]) lantern(trim, 'east', 12.65, z, 4.46);
  lantern(trim, 'east', 14.629, -9.944, 1.52);
  trim.gradient('east', [12.656, 4.83, -11.59], 8.97, 1.304, 'shade', 0.55);
}
