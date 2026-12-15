import type { InteriorBuilder, Point } from './interiorBuilder';

export const brass = '#c29759';
export const porcelain = '#eee7d9';
export const walnut = '#75492f';
const espresso = '#463124';
const towel = '#eee5cf';

/** A pump neck, amber bottle and ivory label fit inside both the shower niche and the towel console. */
export function toiletry(b: InteriorBuilder, [x, y, z]: Point, tint: string, height: number) {
  b.drum('glass', tint, [x, y + height / 2, z], [0.067, height, 0.067], 1, 0, 12);
  b.drum('matte', '#f5dbad', [x, y + height * 0.46, z], [0.068, height * 0.44, 0.068], 1, 0, 12);
  b.drum('metal', brass, [x, y + height + 0.014, z], [0.03, 0.029, 0.03], 0.75, 0, 8);
  b.box('metal', espresso, [x - 0.009, y + height + 0.031, z], [0.046, 0.007, 0.012]);
}

/** Wrap a contrasting band round a rolled hand towel, with a recessed end seam visible from the entry. */
function rolledTowel(b: InteriorBuilder, [x, y, z]: Point, tint: string) {
  const across: Point = [0, 0, -Math.PI / 2];
  b.drum('fabric', tint, [x, y, z], [0.128, 0.242, 0.128], 1, across, 16);
  b.drum('fabric', '#ac9167', [x, y, z], [0.13, 0.035, 0.13], 1, across, 16);
  for (const sign of [-1, 1]) {
    b.drum('fabric', '#a99b7f', [x + sign * 0.122, y, z], [0.082, 0.004, 0.082], 1, across, 16);
    b.drum('fabric', tint, [x + sign * 0.124, y, z], [0.069, 0.004, 0.069], 1, across, 16);
  }
}

/** Set the teak caddy directly across the stone rim, with slats and a small lidded bath-salt jar. */
function bathBridge(b: InteriorBuilder) {
  const x = 3.60, z = -13.533;
  for (const side of [-1, 1]) {
    b.box('wood', espresso, [x, 0.634, z + side * 0.104], [0.852, 0.038, 0.024], 0.005);
  }
  for (let i = -10; i <= 10; i++) {
    b.box('wood', i % 4 ? walnut : '#895735', [x + i * 0.04, 0.637, z], [0.034, 0.022, 0.188]);
  }
  rolledTowel(b, [3.489, 0.712, z], towel);
  b.drum('matte', '#344e46', [3.782, 0.694, z], [0.108, 0.092, 0.108]);
  b.drum('metal', brass, [3.782, 0.744, z], [0.111, 0.009, 0.111]);
  b.drum('wood', walnut, [3.782, 0.754, z], [0.093, 0.012, 0.093]);
}

/** A continuous hollow profile turns from the stone plinth over the rolled rim and down into the bath. */
export function soakingBath(b: InteriorBuilder) {
  const x = 3.60, z = -13.873;
  b.drum('metal', '#765133', [x, 0.036, z], [0.593, 0.048, 1.256], 0.96, 0, 40);
  b.lathe('matte', porcelain, [x, 0, z], [
    [0, 0.058], [0.287, 0.058], [0.31, 0.066], [0.328, 0.091], [0.354, 0.151],
    [0.392, 0.318], [0.414, 0.513], [0.417, 0.595], [0.415, 0.608], [0.408, 0.616],
    [0.384, 0.616], [0.378, 0.61], [0.375, 0.599], [0.363, 0.414], [0.313, 0.212],
    [0.285, 0.155], [0.25, 0.129], [0, 0.129],
  ], 48, [1, 1, 2.035]);
  b.drum('water', '#b9e1dc', [x, 0.487, z], [0.741, 0.006, 1.508], 1, 0, 48);
  // The floor filler clears the bath at its widest point and curves back above the inner bowl.
  b.drum('metal', brass, [4.04, 0.024, -14.42], [0.122, 0.024, 0.122]);
  b.drum('metal', brass, [4.04, 0.373, -14.42], [0.046, 0.69, 0.046]);
  b.tube('metal', brass, [[4.04, 0.716, -14.42], [4.04, 0.812, -14.42],
    [3.994, 0.88, -14.42], [3.915, 0.906, -14.42], [3.84, 0.882, -14.42], [3.8, 0.805, -14.42]], 0.02);
  b.rod('metal', brass, [4.04, 0.69, -14.42], [4.04, 0.69, -14.348], 0.026);
  b.rod('metal', brass, [4.04, 0.685, -14.35], [4.04, 0.797, -14.339], 0.008);
  bathBridge(b);
}

/** Conceal the cistern below the existing window sill, keeping the front of the pan clear of the tub. */
export function waterCloset(b: InteriorBuilder) {
  b.box('stone', '#b4a58d', [3.54, 0.529, -15.864], [0.947, 1.034, 0.183]);
  b.box('stone', '#d7c6a9', [3.54, 1.059, -15.852], [0.947, 0.03, 0.206], 0.006);
  b.box('metal', brass, [3.58, 0.85, -15.764], [0.228, 0.131, 0.018], 0.007);
  for (const sign of [-1, 1]) {
    const d = sign > 0 ? 0.047 : 0.072;
    b.drum('metal', '#8b663c', [3.58 + sign * 0.049, 0.85, -15.751], [d, 0.011, d], 1, [Math.PI / 2, 0, 0]);
  }
  b.box('matte', '#d7d1c5', [3.58, 0.292, -15.697], [0.335, 0.241, 0.166], 0.039);
  b.lathe('matte', porcelain, [3.58, 0, -15.529], [
    [0, 0.136], [0.086, 0.136], [0.112, 0.151], [0.143, 0.195], [0.175, 0.29],
    [0.184, 0.372], [0.183, 0.399], [0, 0.399],
  ], 28, [1, 1, 1.42]);
  b.drum('matte', '#aaa193', [3.58, 0.401, -15.521], [0.349, 0.008, 0.502], 1, 0, 28);
  b.drum('matte', porcelain, [3.58, 0.417, -15.521], [0.377, 0.028, 0.523], 0.988, 0, 32);
}

/** Tuck a floating linen console into the short return beside the dressing-room portal. */
export function linenConsole(b: InteriorBuilder) {
  const x = 4.775, z = -15.455;
  for (const y of [0.254, 0.545]) {
    b.box('wood', walnut, [x, y, z], [0.39, 0.04, 0.843], 0.006);
  }
  for (const side of [-1, 1]) {
    b.box('wood', walnut, [x, 0.405, z + side * 0.403], [0.389, 0.295, 0.036]);
  }
  b.box('wood', espresso, [4.955, 0.405, z], [0.029, 0.278, 0.817]);
  for (const offset of [-2, -1, 0, 1, 2]) {
    rolledTowel(b, [4.727, 0.338, z + 0.143 * offset], offset % 2 ? '#acb7a0' : towel);
  }
  b.box('wood', espresso, [x, 0.688, z], [0.39, 0.249, 0.843]);
  for (let rib = -14; rib <= 14; rib++) {
    b.box('wood', rib % 3 ? walnut : '#865a3c', [4.573, 0.688, z + 0.028 * rib], [0.023, 0.232, 0.022]);
  }
  b.box('metal', brass, [4.574, 0.806, z], [0.025, 0.012, 0.838]);
  b.box('stone', '#e0cdb1', [4.763, 0.838, z], [0.414, 0.052, 0.866], 0.008);
  b.lathe('matte', '#49594e', [4.789, 0.864, -15.675], [
    [0, 0], [0.061, 0], [0.089, 0.09], [0.057, 0.173], [0.042, 0.175], [0.038, 0.154],
  ], 20);
  b.plant([4.789, 1.013, -15.675], 0.381, 0.345);
  toiletry(b, [4.705, 0.864, -15.219], '#934722', 0.127);
  toiletry(b, [4.764, 0.864, -15.312], '#2d4841', 0.156);
  if (b.cutaway) return;
  b.box('lamp', '#ffebbb', [4.628, 0.517, z], [0.021, 0.01, 0.751]);
  const face: Point = [0, 0, Math.PI / 2];
  for (const [finish, color, at, diameter] of [
    ['lamp', '#f6dfab', 4.947, 0.814], ['metal', brass, 4.923, 0.779], ['mirror', '#9aacaa', 4.905, 0.741],
  ] as const) {
    b.drum(finish, color, [at, 1.641, z], [diameter, 0.027, diameter], 1, face, 40);
  }
}
