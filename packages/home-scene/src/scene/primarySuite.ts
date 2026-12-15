import type { InteriorBuilder } from './interiorBuilder';
import { addSwivelChair } from './interiorDecor';
import { addPrimaryBed } from './primaryBed';
import { addPrimaryGallery } from './primaryGallery';

const walnut = '#714631';
const bronze = '#c4975d';
const stone = '#cfb99c';
const forest = '#25473e';

/** A slim floating console opposite the bed leaves a clear route past the foot bench and entry. */
function suiteConsole(b: InteriorBuilder) {
  const x = 9.72, z = -11.952;
  b.box('wood', '#39251e', [x, 0.597, z], [1.81, 0.214, 0.398], 0.02);
  for (const side of [-1, 1]) {
    b.box('wood', walnut, [x + side * 0.449, 0.599, z - 0.203], [0.884, 0.183, 0.021], 0.008);
    b.box('metal', bronze, [x + side * 0.423, 0.644, z - 0.224], [0.231, 0.012, 0.025]);
  }
  b.box('stone', stone, [x, 0.731, z], [1.877, 0.054, 0.449], 0.015);
  b.lathe('matte', forest, [9.13, 0.758, -11.979], [
    [0, 0], [0.089, 0], [0.116, 0.126], [0.108, 0.201], [0.044, 0.271], [0.047, 0.316], [0.036, 0.316], [0.034, 0.274],
  ]);
  b.plant([9.13, 1.043, -11.979], 0.406, 0.523);
  b.lathe('metal', bronze, [10.284, 0.758, -11.979], [
    [0, 0], [0.059, 0], [0.166, 0.051], [0.168, 0.06], [0.152, 0.056], [0.05, 0.016], [0, 0.016],
  ]);
  if (b.cutaway) return;
  b.box('stone', '#b8a188', [x, 1.282, -11.751], [2.121, 2.525, 0.046]);
  for (const side of [-1, 1]) {
    const edge = x + side * 0.886;
    for (let i = -3; i <= 3; i++) {
      b.box('wood', i % 2 ? '#734c37' : '#865b44', [edge + i * 0.045, 1.28, -11.797], [0.036, 2.532, 0.045]);
    }
    b.box('lamp', '#f6dfb1', [x + side * 0.716, 1.598, -11.782], [0.012, 1.495, 0.013]);
  }
  // Recess the smoked mirror just inside the illuminated bronze bezel.
  for (const [finish, tint, radius, depth] of [
    ['wood', '#3d2821', 0.56, -11.795], ['lamp', '#f2c799', 0.546, -11.808],
    ['metal', bronze, 0.528, -11.823], ['mirror', '#87938e', 0.51, -11.835],
  ] as const) {
    b.drum(finish, tint, [x, 1.576, depth], [2 * radius, 0.021, 2 * radius], 1, [Math.PI / 2, 0, 0], 64);
  }
}

/** Reading corner and palm stay inside the terrace jamb and outside the entry and dressing door swings. */
function readingCorner(b: InteriorBuilder) {
  addSwivelChair(b, 11.77, -12.36, 0.69, ['#173c36', '#476960', '#2c514a', '#89a498']);
  b.lathe('metal', bronze, [11.06, 0.012, -12.43], [
    [0, 0], [0.159, 0], [0.16, 0.019], [0.075, 0.044], [0.019, 0.107], [0.019, 0.474], [0.146, 0.508], [0, 0.508],
  ]);
  b.drum('stone', stone, [11.06, 0.536, -12.43], [0.462, 0.034, 0.462], 1, 0, 32);
  b.box('fabric', '#8f4c33', [11.061, 0.566, -12.43], [0.148, 0.026, 0.213], 0.005, 0.28);
  b.box('matte', '#decfb0', [11.062, 0.566, -12.43], [0.149, 0.018, 0.209], 0, 0.28);
  b.box('metal', bronze, [11.056, 0.58, -12.456], [0.074, 0.003, 0.012], 0, 0.28);
  b.lathe('stone', '#bb9d79', [7.86, 0.012, -15.36], [
    [0, 0], [0.16, 0], [0.211, 0.061], [0.229, 0.279], [0.197, 0.451], [0.183, 0.453], [0.179, 0.414],
  ]);
  b.drum('matte', '#372620', [7.86, 0.431, -15.36], [0.37, 0.014, 0.37]);
  b.plant([7.86, 0.427, -15.36], 1.256, 0.844);
  if (!b.cutaway) {
    b.art([11.733, 1.569, -11.749], 0.86, 1.211, Math.PI, 1);
    b.art([7.463, 1.521, -14.714], 0.752, 1.148, Math.PI / 2, 0);
  }
}

/** Align the floor, hanging fabric, furniture and service cutouts to the measured suite. */
export function addPrimarySuite(b: InteriorBuilder) {
  addPrimaryBed(b);
  addPrimaryGallery(b);
  suiteConsole(b);
  readingCorner(b);
  if (b.cutaway) return;
  // Recessed timber skirting stops at every jamb, including the double terrace opening.
  for (const [x, start, end] of [
    [7.474, -16.535, -14.17], [7.474, -13.19, -11.745],
    [12.46, -16.535, -14.956], [12.46, -12.992, -11.745],
  ]) {
    b.box('wood', '#644431', [x, 0.049, (start + end) / 2], [0.034, 0.074, end - start]);
  }
  for (const [start, end] of [[7.457, 7.595], [8.585, 8.66], [10.78, 12.476]]) {
    b.box('wood', '#644431', [(start + end) / 2, 0.049, -11.76], [end - start, 0.074, 0.03]);
  }
  // Match the width of the original jambs, leaving the existing moving leaves and handles intact.
  for (const [x, z, width, yaw] of [
    [8.09, -11.762, 0.871, 0], [7.481, -13.681, 0.871, Math.PI / 2], [12.455, -13.974, 1.849, Math.PI / 2],
  ]) {
    for (const sign of [-1, 1]) {
      const offset = sign * (width / 2 + 0.026);
      b.box('wood', walnut, [x + offset * Math.cos(yaw), 1.027, z - offset * Math.sin(yaw)], [0.066, 2.03, 0.055], 0, yaw);
    }
    b.box('wood', walnut, [x, 2.074, z], [width + 0.118, 0.064, 0.055], 0, yaw);
    b.box('metal', bronze, [x, 2.039, z], [width, 0.006, 0.049], 0, yaw);
  }
}

const coffers = {
  master: [9.966, -14.145, 4.361, 3.835],
  dressing: [6.215, -13.79, 1.356, 2.789],
  spa: [4.015, -13.853, 1.297, 3.372],
} as const;

/** Recessed ceiling trims follow the upper storey's lower soffit and miss the smoke alarm and fan. */
export function finishSuiteCeiling(b: InteriorBuilder, zone: keyof typeof coffers) {
  if (b.cutaway) return;
  const [x, z, width, depth] = coffers[zone];
  for (const side of [-1, 1]) {
    const edgeX = x + side * width / 2, edgeZ = z + side * depth / 2;
    b.box('wood', '#543927', [x, 2.568, edgeZ], [width + 0.082, 0.05, 0.082]);
    b.box('wood', '#543927', [edgeX, 2.568, z], [0.082, 0.05, depth - 0.082]);
    b.box('lamp', '#f1cd99', [x, 2.54, edgeZ], [width + 0.012, 0.008, 0.012]);
    b.box('lamp', '#f1cd99', [edgeX, 2.54, z], [0.012, 0.008, depth - 0.012]);
  }
}
