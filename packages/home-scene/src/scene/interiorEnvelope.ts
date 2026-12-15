import type { InteriorBuilder } from './interiorBuilder';

const bronze = '#9f794a';
const walnut = '#624333';
const opal = '#ebd8b3';

/** A shallow shadow line and a recessed diffuser keep the fan and service fittings clear. */
function ceilingReveal(b: InteriorBuilder, x: number, z: number, width: number, depth: number) {
  for (const sign of [-1, 1]) {
    const edgeX = x + sign * width / 2, edgeZ = z + sign * depth / 2;
    b.box('wood', walnut, [x, 2.773, edgeZ], [width + 0.092, 0.046, 0.092]);
    b.box('wood', walnut, [edgeX, 2.773, z], [0.092, 0.046, depth - 0.092]);
    b.box('metal', bronze, [x, 2.747, edgeZ], [width + 0.092, 0.006, 0.038]);
    b.box('metal', bronze, [edgeX, 2.747, z], [0.038, 0.006, depth - 0.038]);
    b.box('lamp', opal, [x, 2.742, edgeZ], [width - 0.035, 0.005, 0.014]);
    b.box('lamp', opal, [edgeX, 2.742, z], [0.014, 0.005, depth - 0.035]);
  }
}

/** Full-height timber casing outside the moving leaves, with a slim metal reveal at the lintel. */
function portal(b: InteriorBuilder, x: number, z: number) {
  for (const sign of [-1, 1]) {
    b.box('wood', walnut, [x, 1.032, z + sign * 0.928], [0.067, 2.041, 0.08]);
  }
  b.box('wood', walnut, [x, 2.091, z], [0.067, 0.082, 1.936]);
  b.box('metal', bronze, [x, 2.044, z], [0.059, 0.012, 1.776]);
}

/** Finish the authored pendants in place. All luminous inserts belong to the existing lamp circuit. */
export function finishCeiling(b: InteriorBuilder, zone: 'living' | 'kitchen' | 'dining') {
  if (b.cutaway) return;
  if (zone === 'living') {
    ceilingReveal(b, 7.62, -9.282, 4.91, 3.85);
    portal(b, 4.902, -9.3215);
    for (let rib = 0; rib < 40; rib++) {
      const angle = rib * Math.PI / 20;
      b.box('wood', walnut, [9.1 + 0.328 * Math.sin(angle), 2.181, -10.2 + 0.328 * Math.cos(angle)],
        [0.023, 0.257, 0.026], 0, angle);
    }
    for (const y of [2.048, 2.314]) b.drum('metal', bronze, [9.1, y, -10.2], [0.685, 0.015, 0.685], 1, 0, 48);
  } else if (zone === 'dining') {
    ceilingReveal(b, 12.47, -8.746, 3.44, 2.77);
    portal(b, 14.45, -8.596);
    // A row of opal lenses extends the existing rectangular brass canopy over the long table.
    for (const step of [-2, -1, 0, 1, 2]) {
      const x = 12.4 + step * 0.185;
      b.drum('metal', bronze, [x, 2.071, -8.65], [0.068, 0.035, 0.068]);
      b.oval('lamp', opal, [x, 2.012, -8.65], [0.158, 0.15, 0.158]);
    }
  } else {
    ceilingReveal(b, 14.628, -12.48, 2.65, 2.74);
  }
}
