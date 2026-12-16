import type { InteriorBuilder, Point } from './interiorBuilder';

const charcoal = '#282b2b';
const rubber = '#15191b';
const nickel = '#bdb8a8';
const bronze = '#bf8c54';
const saddle = '#865435';
const chalk = '#ded6c3';

/** Profile the graphite running deck with an inset slat belt, timber cheeks and swept handrails.
 * The runner looks along local +Z, leaving the opposite end open for mounting.
 */
export function addTreadmill(b: InteriorBuilder) {
  for (const side of [-1, 1]) {
    const x = side * 0.363;
    for (const z of [-0.769, 0.641]) {
      b.box('matte', rubber, [x, 0.048, z], [0.085, 0.062, 0.189], 0.018);
    }
    b.box('metal', charcoal, [x, 0.139, 0], [0.134, 0.152, 1.952], 0.051);
    b.box('wood', saddle, [side * 0.424, 0.137, 0], [0.023, 0.095, 1.87], 0.011);
    b.box('metal', bronze, [side * 0.436, 0.157, 0], [0.003, 0.006, 1.707]);
    b.box('matte', rubber, [x, 0.217, -0.153], [0.104, 0.013, 1.54], 0.006);
    b.rod('metal', charcoal, [x, 0.167, 0.756], [x, 1.092, 0.514], 0.041, 12);
    b.rod('metal', bronze, [x, 0.858, 0.575], [x, 0.889, 0.567], 0.043, 12);
    b.tube('matte', charcoal, [[x, 0.963, -0.179], [x, 1.012, 0.221],
      [x, 1.114, 0.496], [x * 0.82, 1.142, 0.593], [0, 1.145, 0.596]], 0.028);
    b.rod('metal', bronze, [x, 0.963, -0.191], [x, 0.964, -0.161], 0.029, 12);
    b.rod('metal', charcoal, [x, 1.048, 0.431], [side * 0.124, 1.048, 0.383], 0.027, 12);
    b.rod('metal', nickel, [x * 0.72, 1.048, 0.411], [x * 0.47, 1.048, 0.393], 0.028, 12);
  }
  b.box('matte', rubber, [0, 0.128, -0.117], [0.615, 0.128, 1.71], 0.051);
  for (let i = 0; i < 35; i++) {
    b.box('matte', '#33383a', [0, 0.196, -0.912 + i * 0.044], [0.575, 0.028, 0.041]);
  }
  b.box('matte', charcoal, [0, 0.209, 0.776], [0.675, 0.177, 0.401], 0.062);
  b.box('matte', charcoal, [0, 1.047, 0.391], [0.265, 0.07, 0.119], 0.031);
  b.drum('matte', '#af5039', [0, 1.089, 0.39], [0.049, 0.018, 0.049], 0.91, 0, 16);
  if (b.cutaway) return;
  // The smoked display is idle. The small calibration marks are engraved on the housing.
  b.rod('metal', charcoal, [0, 1.14, 0.596], [0, 1.364, 0.547], 0.052, 12);
  const pitch: Point = [0.328, 0, 0];
  b.box('metal', '#787464', [0, 1.401, 0.533], [0.596, 0.37, 0.044], 0.021, pitch);
  b.box('glass', '#172427', [0, 1.408, 0.511], [0.574, 0.343, 0.011], 0.005, pitch);
  for (let i = -3; i <= 3; i++) {
    b.box('matte', i === 0 ? bronze : nickel, [i * 0.031, 1.264, 0.452], [0.016, 0.004, 0.004], 0, pitch);
  }
}

/** Turn the crank, flywheel, axle and end caps about the bike's common transverse axis. */
function wheel(b: InteriorBuilder, x: number, y: number, z: number, diameter: number, depth: number, tint: string) {
  b.drum('metal', tint, [x, y, z], [diameter, depth, diameter], 1, [0, 0, Math.PI / 2], diameter > 0.22 ? 40 : 16);
}

/** An open X-frame studio bike with a copper-edged inertia wheel, opposing pedals and leather saddle. */
export function addCycle(b: InteriorBuilder) {
  b.box('metal', charcoal, [0, 0.112, 0], [0.112, 0.104, 1.063], 0.038);
  for (const z of [-0.482, 0.482]) {
    b.rod('metal', charcoal, [-0.272, 0.083, z], [0.272, 0.083, z], 0.043, 12);
    for (const x of [-0.241, 0.241]) b.drum('matte', rubber, [x, 0.042, z], [0.089, 0.05, 0.089], 0.89, 0, 12);
  }
  wheel(b, 0, 0.445, 0.365, 0.536, 0.082, bronze);
  wheel(b, 0, 0.445, 0.365, 0.501, 0.089, charcoal);
  wheel(b, 0, 0.445, 0.365, 0.369, 0.095, '#444c48');
  wheel(b, 0, 0.445, 0.365, 0.334, 0.1, rubber);
  wheel(b, 0, 0.445, 0.365, 0.083, 0.211, bronze);
  b.rod('metal', charcoal, [0, 0.134, -0.47], [0, 0.808, 0.202], 0.053, 12);
  b.rod('metal', chalk, [0, 0.115, 0.107], [0, 0.768, -0.312], 0.055, 12);
  b.rod('metal', nickel, [0, 0.731, -0.29], [0, 0.941, -0.425], 0.029, 12);
  b.rod('metal', nickel, [0, 0.793, 0.186], [0, 1.091, 0.244], 0.03, 12);
  b.rod('metal', bronze, [0, 0.935, -0.446], [0, 0.935, -0.309], 0.021, 10);
  b.oval('matte', saddle, [0, 0.986, -0.432], [0.201, 0.092, 0.202]);
  b.oval('matte', saddle, [0, 0.984, -0.338], [0.086, 0.071, 0.229]);
  b.drum('metal', bronze, [0, 0.667, -0.011], [0.064, 0.109, 0.064], 1.23, 0, 16);
  wheel(b, 0, 0.349, -0.087, 0.218, 0.185, charcoal);
  for (const side of [-1, 1]) {
    const x = side * 0.106;
    b.rod('metal', chalk, [x, 0.135, 0.484], [x, 0.445, 0.365], 0.022);
    b.rod('metal', chalk, [x, 0.445, 0.365], [side * 0.027, 0.758, 0.157], 0.024);
    wheel(b, x, 0.349, -0.087, 0.114, 0.028, bronze);
    b.rod('metal', nickel, [x, 0.349, -0.087], [x, 0.349 + side * 0.15, -0.087 - side * 0.067], 0.017);
    b.box('matte', rubber, [x * 1.48, 0.349 + side * 0.15, -0.087 - side * 0.067], [0.114, 0.028, 0.088], 0.012);
    b.tube('matte', rubber, [[0, 1.095, 0.244], [side * 0.191, 1.095, 0.244],
      [side * 0.225, 1.124, 0.286], [side * 0.217, 1.188, 0.466]], 0.019);
  }
  if (b.cutaway) return;
  b.rod('metal', charcoal, [0, 1.09, 0.244], [0, 1.293, 0.445], 0.021);
  b.box('metal', bronze, [0, 1.302, 0.43], [0.344, 0.221, 0.025], 0.012, [0.362, 0, 0]);
  b.box('glass', '#172427', [0, 1.307, 0.417], [0.324, 0.201, 0.006], 0, [0.362, 0, 0]);
}

/** Two cushion panels sit on a stitched saddle-leather pad with a recessed adjustment hinge. */
export function addBench(b: InteriorBuilder) {
  for (const side of [-1, 1]) {
    const x = side * 0.476;
    b.box('metal', charcoal, [x, 0.068, 0], [0.092, 0.098, 0.47], 0.032);
    b.rod('metal', charcoal, [x, 0.082, 0], [x * 0.68, 0.336, 0], 0.045, 10);
    for (const z of [-0.185, 0.185]) b.box('matte', rubber, [x, 0.032, z], [0.108, 0.025, 0.101], 0.012);
  }
  b.box('metal', charcoal, [0, 0.331, 0], [1.16, 0.073, 0.104], 0.019);
  for (const [x, length] of [[-0.205, 0.812], [0.417, 0.384]]) {
    b.box('wood', '#59402a', [x, 0.377, 0], [length, 0.038, 0.283], 0.015);
    b.box('fabric', saddle, [x, 0.431, 0], [length, 0.094, 0.352], 0.041);
    b.box('fabric', '#c99563', [x, 0.421, 0], [length + 0.002, 0.006, 0.354], 0.003);
  }
  wheel(b, 0.215, 0.331, 0, 0.061, 0.141, bronze);
}
