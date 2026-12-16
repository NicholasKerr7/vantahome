import type { InteriorBuilder, Point } from './interiorBuilder';
import { caneChair, terraceSofa } from './terraceSeating';

const brass = '#c9924e';
const teak = '#935936';
const dark = '#4f3021';
const ivory = '#f1e5ce';
const marine = '#205455';
const clay = '#b65c38';
const stone = '#d9c7aa';

export const terraceShadows: [number, number, number, number, number, number][] = [
  [3.762, -10.896, 0.687, 0.408, 0.254, 0.73], [3.617, -7.804, 0.205, 0.201, 0.21, 0.59],
  [3.036, -8.303, 0.146, 0.146, 0.21, 0.61], [4.357, -7.664, 0.192, 0.195, 0.14, 0.61],
  [15.739, -11.032, 0.356, 1.134, 0.243, 0.73], [14.762, -11.032, 0.196, 0.283, 0.241, 0.61],
  [14.55, -12.592, 0.224, 0.224, 0.194, 0.65], [14.55, -9.472, 0.224, 0.224, 0.194, 0.65],
  [14.958, -14.761, 0.219, 0.219, 0.206, 0.61], [14.114, -15.147, 0.225, 0.225, 0.204, 0.62],
  [15.802, -14.375, 0.225, 0.225, 0.204, 0.62], [15.908, -15.49, 0.184, 0.184, 0.132, 0.76],
  [15.841, -8.589, 0.184, 0.184, 0.132, 0.76], [15.312, -7.626, 0.612, 0.175, 0.189, 0.64],
];

/** A splayed clay planter, with a recessed dark growing surface and a narrow turned brass collar. */
function planter(b: InteriorBuilder, x: number, z: number, h: number) {
  b.lathe('matte', marine, [x, 0.012, z],
    [[0, 0], [0.154, 0], [0.223, h * 0.71], [0.216, h], [0.191, h], [0.186, h - 0.06]], b.cutaway ? 12 : 24);
  b.drum('metal', brass, [x, h - 0.032, z], [0.441, 0.018, 0.441], 1, 0, 16);
  b.drum('matte', '#35271e', [x, h - 0.011, z], [0.384, 0.015, 0.384], 1, 0, 16);
  b.plant([x, h - 0.005, z], b.cutaway ? 0.42 : h * 1.57, b.cutaway ? 0.54 : 0.774);
}

/** A fluted teak pedestal and honed stone top for coffee, drinks or breakfast. */
function pedestal(b: InteriorBuilder, base: Point, radius: number, height: number, depthScale = 1) {
  const [x, y, z] = base;
  const width = radius * 1.034;
  const steps = b.cutaway ? 14 : 32;
  b.drum('metal', brass, [x, y + 0.021, z], [width, 0.042, width * depthScale], 1, 0, steps);
  b.drum('wood', teak, [x, y + height / 2 - 0.012, z], [width * 0.958, height - 0.046, width * depthScale * 0.958], 0.76, 0, steps);
  if (!b.cutaway) {
    for (let i = 0; i < steps; i++) {
      const angle = Math.PI * 2 * i / steps;
      const dx = width * 0.48 * Math.cos(angle), dz = width * 0.48 * depthScale * Math.sin(angle);
      b.rod('wood', '#ac6f42', [x + dx, y + 0.043, z + dz], [x + dx * 0.762, y + height - 0.056, z + dz * 0.762], 0.009, 5);
    }
  }
  b.lathe('stone', stone, [x, y + height, z],
    [[0, -0.058], [radius - 0.025, -0.058], [radius, -0.037], [radius, -0.01], [radius - 0.012, 0], [0, 0]],
    steps, [1, 1, depthScale]);
}

/** Suspend a turned opal globe and a double halo over the fixed centre of the breakfast table. */
function basketPendant(b: InteriorBuilder, x: number, z: number) {
  b.drum('metal', dark, [x, 2.504, z], [0.117, 0.049, 0.117]);
  b.rod('metal', dark, [x, 2.484, z], [x, 2.204, z], 0.009);
  b.oval('lamp', '#ffe0ac', [x, 2.032, z], [0.309, 0.29, 0.309]);
  for (const [y, radius] of [[2.19, 0.169], [2.071, 0.295], [1.865, 0.411]]) {
    b.lathe('wood', teak, [x, y, z], [[radius, -0.011], [radius + 0.014, -0.011],
      [radius + 0.014, 0.011], [radius, 0.011], [radius, -0.011]], 32);
  }
  b.drum('metal', brass, [x, 2.207, z], [0.342, 0.019, 0.342]);
  for (let i = 0; i < 28; i++) {
    const a = i * Math.PI / 14;
    const u = Math.cos(a), v = Math.sin(a);
    const joint: Point = [x + 0.302 * u, 2.071, z + 0.302 * v];
    b.rod('wood', '#d59757', [x + 0.177 * u, 2.19, z + 0.177 * v], joint, 0.009, 5);
    b.rod('wood', '#d59757', joint, [x + 0.417 * u, 1.87, z + 0.417 * v], 0.009, 5);
  }
}

/** An opposing pair of woven chairs faces along the table's diagonal, leaving the primary doors clear. */
function breakfast(b: InteriorBuilder) {
  const x = 14.958, z = -14.761;
  pedestal(b, [x, 0.012, z], 0.488, 0.732);
  for (const side of [-1, 1]) {
    b.local(x + side * 0.844, z + side * 0.386, -Math.PI / 2 * side - 0.429, () => caneChair(b, ivory, marine));
    if (b.cutaway) continue;
    const px = x + side * 0.261, pz = z + side * 0.112;
    b.drum('wood', '#ac8258', [px, 0.748, pz], [0.331, 0.007, 0.331]);
    b.drum('matte', ivory, [px, 0.759, pz], [0.217, 0.014, 0.217], 1.12);
    b.drum('matte', marine, [px, 0.802, pz], [0.085, 0.078, 0.085], 1.27);
    b.drum('matte', dark, [px, 0.843, pz], [0.093, 0.003, 0.093]);
    b.drum('pane', '#ccdedf', [px - side * 0.117, 0.818, pz + side * 0.208], [0.072, 0.149, 0.072]);
  }
  if (b.cutaway) return;
  basketPendant(b, x, z);
  b.lathe('matte', clay, [x, 0.744, z], [[0, 0], [0.062, 0], [0.081, 0.102], [0.037, 0.153], [0.037, 0.196]], 16);
  b.plant([x, 0.926, z], 0.206, 0.222);
}

/** Anchor the lounge on a deep teal flatweave rug and keep the west side open to all three entrances. */
function gardenSalon(b: InteriorBuilder) {
  const z = -11.032;
  b.box('rug', '#286263', [15.081, 0.015, z], [2.396, 0.009, 4.142]);
  for (const side of [-1, 1]) {
    for (const inset of [0.046, 0.081]) {
      b.box('rug', '#ceb987', [15.081, 0.02, z + side * (2.071 - inset)], [2.396 - inset * 2, 0.001, 0.012]);
      b.box('rug', '#ceb987', [15.081 + side * (1.198 - inset), 0.02, z], [0.012, 0.001, 4.129 - 2 * inset]);
    }
    b.local(14.55, z + side * 1.56, side < 0 ? 0.471 : Math.PI - 0.471, () => caneChair(b, marine, ivory));
  }
  b.local(15.739, z, -Math.PI / 2, () => terraceSofa(b));
  pedestal(b, [14.762, 0.02, z], 0.368, 0.363, 1.595);
  if (b.cutaway) return;
  b.box('fabric', marine, [14.75, 0.402, z + 0.251], [0.248, 0.038, 0.318], 0, 0.177);
  b.box('fabric', clay, [14.748, 0.439, z + 0.251], [0.213, 0.036, 0.271], 0, -0.156);
  b.lathe('metal', brass, [14.761, 0.383, z - 0.174],
    [[0, 0], [0.078, 0], [0.171, 0.077], [0.162, 0.082], [0.091, 0.029], [0, 0.029]], 24);
  for (let i = 0; i < 4; i++) {
    const a = i * Math.PI / 2;
    b.oval('matte', i % 2 ? '#bb672d' : '#bda24b', [14.761 + 0.074 * Math.sin(a), 0.462, z - 0.174 + 0.074 * Math.cos(a)], [0.106, 0.103, 0.098]);
  }
}

/** Finish the short end by the exercise room with a towel bench and a single planting. */
function recoveryBench(b: InteriorBuilder) {
  const x = 15.312, z = -7.626;
  for (const side of [-1, 1]) b.box('wood', teak, [x + side * 0.534, 0.201, z], [0.092, 0.376, 0.393]);
  b.box('wood', teak, [x, 0.397, z], [1.393, 0.082, 0.482], 0.022);
  b.box('fabric', marine, [x, 0.502, z], [1.327, 0.138, 0.454], 0.057);
  if (!b.cutaway) {
    for (let i = 0; i < 3; i++) {
      const y = 0.643 + (i === 2 ? 0.126 : 0);
      const dx = x + 0.312 + [0, 0.151, 0.075][i];
      b.drum('fabric', ivory, [dx, y, z], [0.144, 0.369, 0.144], 1, [Math.PI / 2, 0, 0], 16);
      b.drum('metal', brass, [dx, y, z], [0.145, 0.019, 0.145], 1, [Math.PI / 2, 0, 0], 16);
    }
  }
  planter(b, 15.841, -8.589, 0.461);
}

// The original rails stop at the corner post and leave the entire short return exposed.
/** Continue their horizontal rhythm across the open edge behind the reading chair. */
function balconyReturn(b: InteriorBuilder) {
  const iron = '#363a38';
  for (const x of [3.714, 4.758]) {
    b.box('metal', iron, [x, 0.528, -7.079], [0.044, 1.044, 0.044]);
    b.box('metal', brass, [x, 0.06, -7.079], [0.061, 0.104, 0.061]);
  }
  for (let i = 0; i < 6; i++) {
    b.box('metal', iron, [3.794, 0.14 + i * 0.175, -7.079], [1.939, 0.027, 0.027]);
  }
  b.box('wood', '#8d5434', [3.794, 1.052, -7.079], [1.945, 0.068, 0.1]);
}

/** Ribbed teak, a brass sun and a woven reading chair mark the narrower arrival balcony. */
function westLoggia(b: InteriorBuilder) {
  balconyReturn(b);
  b.local(3.762, -10.896, 0, () => terraceSofa(b, true));
  b.local(3.617, -7.804, -2.64, () => caneChair(b, marine, ivory));
  planter(b, 4.357, -7.664, 0.415);
  pedestal(b, [3.036, 0.012, -8.303], 0.193, 0.458);
  if (b.cutaway) return;
  // A low brass reading lamp sits on the drinks table, below the railing sightline.
  b.drum('metal', brass, [3.036, 0.483, -8.303], [0.111, 0.026, 0.111]);
  b.rod('metal', brass, [3.036, 0.496, -8.303], [3.036, 0.748, -8.303], 0.01);
  b.drum('lamp', ivory, [3.036, 0.687, -8.303], [0.169, 0.023, 0.169]);
  b.drum('metal', brass, [3.036, 0.731, -8.303], [0.198, 0.081, 0.198], 0.363);
  b.box('wood', dark, [3.815, 1.232, -11.544], [1.718, 2.438, 0.048]);
  for (let i = 0; i < 29; i++) {
    b.box('wood', teak, [3.815 + (i - 14) * 0.058, 1.232, -11.501], [0.039, 2.431, 0.039]);
  }
  const forward: Point = [Math.PI / 2, 0, 0];
  b.drum('lamp', '#f9ca79', [3.815, 1.584, -11.47], [0.92, 0.021, 0.92], 1, forward, 48);
  b.drum('metal', brass, [3.815, 1.584, -11.45], [0.895, 0.031, 0.895], 1, forward, 48);
  b.drum('matte', marine, [3.815, 1.584, -11.428], [0.848, 0.022, 0.848], 1, forward, 48);
  b.drum('metal', '#e2ae68', [3.815, 1.642, -11.41], [0.343, 0.026, 0.343], 1, forward, 40);
  for (let i = 0; i < 7; i++) {
    const v = -0.126 - i * 0.033;
    const halfSpan = Math.sqrt(0.155 - v * v);
    b.box('metal', '#dfa866', [3.815, 1.584 + v, -11.408], [halfSpan * 2, 0.013, 0.014]);
  }
}

/** The two upper decks keep their original railings, column axes, cedar soffits and moving leaves. */
export function addTerraceLiving(b: InteriorBuilder) {
  b.box('floor', '#cbbbb0', [14.579, 0.005, -11.584], [3.816, 0.01, 8.882]);
  b.box('parquet', '#ac7750', [3.733, 0.005, -9.3], [2.135, 0.01, 4.495]);
  for (const x of [12.793, 16.21]) b.box('metal', brass, [x, 0.011, -11.575], [0.015, 0.002, 8.811]);
  gardenSalon(b);
  breakfast(b);
  planter(b, 15.908, -15.49, 0.526);
  recoveryBench(b);
  westLoggia(b);
}
