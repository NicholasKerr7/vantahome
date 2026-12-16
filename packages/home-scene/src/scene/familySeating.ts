import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { addSwivelChair } from './interiorDecor';
import type { InteriorBuilder, Point } from './interiorBuilder';
import { readingPillow } from './primaryBed';

const cream = '#ecdeca';
const sand = '#c0a78a';
const cognac = '#a45332';
const umber = '#463027';
const bronze = '#bd935c';
const olive = '#495444';

// The seat, plinth and back follow one arc. The outer corners turn toward the screen
// without closing the path between the primary suite and the terrace doors.
const sweep = 0.18;

/** Convert the sofa pattern's polar measurements to the upper floor plan. */
function onArc(angle: number, y: number, radius: number): Point {
  return [9.035 + Math.sin(angle) * radius, y, -5.965 - Math.cos(angle) * radius];
}

/** Bend a rounded upholstered segment around the same axis as the adjoining modules. */
function segment(b: InteriorBuilder, colour: string, angle: number, radius: number,
  y: number, height: number, depth: number, corner: number, plinth = false) {
  const width = radius * sweep - (plinth ? 0.021 : 0.006);
  const form = new RoundedBoxGeometry(width, height, depth, b.cutaway ? 1 : 2, corner);
  const positions = form.getAttribute('position');
  const normals = form.getAttribute('normal');
  for (let i = 0; i < positions.count; i++) {
    const a = angle + positions.getX(i) / radius;
    positions.setXYZ(i, ...onArc(a, y + positions.getY(i), radius - positions.getZ(i)));
    // Rotate the factory normals, preserving the smooth bevel across duplicated triangle vertices.
    const nx = normals.getX(i), nz = normals.getZ(i);
    normals.setXYZ(i, nx * Math.cos(a) - nz * Math.sin(a), normals.getY(i), nx * Math.sin(a) + nz * Math.cos(a));
  }
  b.mesh(plinth ? 'wood' : 'fabric', colour, form);
}

/** Four wedge cushions float over a continuous recessed plinth with a contrast welt. */
function crescentSofa(b: InteriorBuilder) {
  for (const index of [-1.5, -0.5, 0.5, 1.5]) {
    const a = index * sweep;
    segment(b, umber, a, 4.218, 0.082, 0.134, 0.875, 0.025, true);
    segment(b, sand, a, 4.217, 0.193, 0.158, 1.078, 0.058);
    segment(b, cream, a, 4.097, 0.351, 0.211, 0.866, 0.094);
    segment(b, '#d3baa0', a, 4.642, 0.502, 0.678, 0.244, 0.11);
    segment(b, '#e4d2ba', a, 4.445, 0.678, 0.518, 0.234, 0.113);
    if (!b.cutaway) {
      const seam: Point[] = [];
      for (let i = -3; i <= 3; i++) seam.push(onArc(a + i * 0.021, 0.365, 3.661));
      b.tube('fabric', '#be9f7d', seam, 0.005);
    }
  }
  for (const side of [-1, 1]) {
    const arm = side * 0.337;
    b.box('fabric', sand, onArc(arm, 0.539, 4.106), [0.198, 0.228, 0.827], 0.095, -arm);
    const corner = side * 0.259;
    readingPillow(b, side < 0 ? cognac : olive, onArc(corner, 0.675, 4.184),
      [0.452, 0.472, 0.192], -corner * 1.42, side * 0.143);
    readingPillow(b, side < 0 ? '#c1985f' : cognac, onArc(side * 0.188, 0.599, 4.079),
      [0.474, 0.301, 0.177], -side * 0.18, -side * 0.063);
  }
  readingPillow(b, '#8d6c52', onArc(-0.022, 0.591, 4.213), [0.638, 0.294, 0.19], 0.04, 0.02);
}

/** A honed oval top carries a bronze fruit bowl and two linen-bound books. */
function centreTable(b: InteriorBuilder) {
  const x = 9.174, z = -8.783;
  b.drum('wood', umber, [x, 0.151, z], [0.986, 0.262, 0.49], 0.92, 0, 44);
  b.drum('metal', bronze, [x, 0.283, z], [1.119, 0.018, 0.616], 1, 0, 44);
  b.lathe('stone', '#ceb89a', [x, 0.289, z], [
    [0, 0], [0.341, 0], [0.369, 0.007], [0.383, 0.033], [0.383, 0.076], [0.372, 0.09], [0, 0.09],
  ], 44, [1.755, 1, 1]);
  for (let i = 0; i < 2; i++) {
    const y = 0.397 + 0.036 * i;
    const yaw = i ? 0.166 : -0.074;
    b.box('fabric', i ? olive : umber, [x + 0.213, y, z], [0.326, 0.036, 0.247], 0, yaw);
    b.box('matte', cream, [x + 0.213, y, z + 0.003], [0.32, 0.025, 0.246], 0, yaw);
  }
  b.lathe('metal', bronze, [x - 0.221, 0.379, z], [
    [0, 0], [0.088, 0], [0.086, 0.017], [0.055, 0.028], [0.147, 0.061], [0.181, 0.094],
    [0.18, 0.103], [0.172, 0.103], [0.141, 0.071], [0.07, 0.047], [0, 0.047],
  ], 32);
  for (const [dx, dz, hue] of [[0, 0.046, '#b56b2f'], [0.05, -0.03, '#ce873c'], [-0.041, -0.028, '#938343']] as const) {
    b.oval('matte', hue, [x - 0.221 + dx, 0.477, z + dz], [0.086, 0.087, 0.086]);
  }
  // The smaller walnut pedestal tucks under the stone edge without crossing its base.
  b.drum('metal', bronze, [8.415, 0.039, -8.695], [0.263, 0.039, 0.263]);
  b.lathe('wood', umber, [8.415, 0.058, -8.695], [
    [0, 0], [0.13, 0], [0.098, 0.168], [0.108, 0.298], [0.212, 0.372], [0.259, 0.386], [0.259, 0.418], [0, 0.418],
  ], 30);
}

/** An elliptical border echoes the seating arc. Keep the open ends clear of the terrace route. */
function arcRug(b: InteriorBuilder) {
  for (const [i, colour] of ['#624d3b', '#d3bc96', '#8f7054', '#d9c6a5', '#a88660', '#bda78c'].entries()) {
    const inset = [0, 0.055, 0.121, 0.144, 0.183, 0.198][i];
    b.drum('rug', colour, [8.988, 0.014 + i * 0.0009, -9.412], [4.37 - inset, 0.004, 3.18 - inset], 1, 0, 60);
  }
}

/** Fit the media grouping and a compact reading chair facing out from the west library. */
export function addFamilySeating(b: InteriorBuilder) {
  arcRug(b);
  crescentSofa(b);
  centreTable(b);
  addSwivelChair(b, 6.002, -8.232, -0.415, ['#733e2b', '#c57952', cognac, '#d5ac73']);
  b.drum('metal', bronze, [6.713, 0.028, -8.183], [0.354, 0.032, 0.354], 1, 0, 32);
  b.drum('wood', umber, [6.713, 0.263, -8.183], [0.156, 0.441, 0.156], 0.73);
  b.drum('stone', cream, [6.713, 0.499, -8.183], [0.511, 0.034, 0.511], 1, 0, 36);
  b.drum('metal', bronze, [6.713, 0.522, -8.183], [0.204, 0.012, 0.204]);
  b.lathe('matte', '#685642', [6.713, 0.528, -8.183], [
    [0, 0], [0.044, 0], [0.06, 0.038], [0.067, 0.099], [0.062, 0.099], [0.057, 0.083], [0, 0.083],
  ]);
  b.tube('matte', '#685642', [[6.764, 0.551, -8.183], [6.811, 0.583, -8.183], [6.77, 0.608, -8.183]], 0.009);
}
