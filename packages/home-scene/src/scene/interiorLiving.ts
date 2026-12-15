import { BufferGeometry, Float32BufferAttribute } from 'three';
import { getDevice } from '../data';
import type { InteriorBuilder, Point } from './interiorBuilder';

const walnut = '#714932';
const cocoa = '#452c23';
const brass = '#b98b54';
const linen = '#ddcdb9';
const forest = '#355349';
const tobacco = '#a35c3a';
const olive = '#69745b';

/** Thin woven borders sit below the front leaf's 20 mm sill throughout its sweep. */
function addLoungeRug(b: InteriorBuilder) {
  b.box('rug', '#867365', [7.7, 0.014, -9.041], [3.84, 0.004, 3.42]);
  b.box('rug', '#bbaa94', [7.7, 0.0165, -9.041], [3.764, 0.001, 3.344]);
  for (const side of [-1, 1]) {
    b.box('rug', '#907b62', [7.7 + side * 1.794, 0.0175, -9.041], [0.013, 0.001, 3.166]);
    b.box('rug', '#907b62', [7.7, 0.0175, -9.041 + side * 1.58], [3.598, 0.001, 0.012]);
  }
  // Narrow parallel bands turn under the nested tables like the outline of a bay.
  for (let i = 0; i < 4; i++) {
    const lane = i * 0.052;
    const y = 0.018;
    b.tube('rug', i % 2 ? '#d6c5aa' : '#907966', [
      [6.77 + lane, y, -7.47], [6.78 + lane, y, -7.93], [6.98 + lane, y, -8.32],
      [7.55, y, -8.57 + lane], [8.37, y, -8.48 + lane], [8.98, y, -8.55 + lane], [9.48, y, -9.00 + lane],
    ], 0.005);
  }
}

/** Two different cushion depths form the chaise while preserving the passage behind the sofa. */
function addSectional(b: InteriorBuilder) {
  for (const [x, width, depth] of [[7.328, 1.946, 1.016], [8.81, 1.006, 1.665]]) {
    const z = -10.545 + depth / 2;
    b.box('wood', cocoa, [x, 0.075, z], [width - 0.152, 0.116, depth - 0.147], 0.025);
    b.box('metal', brass, [x, 0.132, z], [width - 0.114, 0.015, depth - 0.101]);
    b.box('fabric', '#baaa93', [x, 0.20, z], [width, 0.142, depth], 0.067);
  }
  b.box('fabric', '#cbbca6', [7.834, 0.524, -10.45], [2.958, 0.605, 0.194], 0.087);
  b.box('fabric', linen, [6.464, 0.444, -10.049], [0.223, 0.448, 0.993], 0.094);
  b.box('fabric', linen, [9.205, 0.565, -10.106], [0.221, 0.219, 0.873], 0.099);
  // The chaise is a single uninterrupted cushion under its raised armrest.
  for (const [i, x] of [7.007, 7.878, 8.704].entries()) {
    const end = i === 2;
    b.box('fabric', '#e4d7c3', [end ? 8.81 : x, 0.367, end ? -9.631 : -9.954],
      [end ? 1.006 : 0.865, 0.217, end ? 1.489 : 0.839], 0.099);
    b.box('fabric', linen, [x, 0.69, -10.26], [end ? 0.804 : 0.864, 0.495, 0.242], 0.112, [-0.155, 0, 0]);
  }
  // Tilt the secondary pillows independently, anchored to the seat and back cushions.
  for (const [x, y, z, width, height, tint, yaw, roll] of [
    [6.796, 0.693, -10.016, 0.44, 0.454, forest, 0.28, -0.17],
    [7.099, 0.628, -9.905, 0.405, 0.315, tobacco, 0.13, -0.07],
    [8.84, 0.696, -10.012, 0.442, 0.45, '#b18458', -0.26, 0.14],
    [8.515, 0.61, -9.93, 0.515, 0.285, '#69725d', -0.085, 0.042],
  ] as const) {
    b.box('fabric', tint, [x, y, z], [width, height, 0.186], 0.088, [-0.28, yaw, roll]);
  }
}

/** Sweep a woven throw across the rounded chaise nose. The hem follows the folds down to its fringe. */
function addThrow(b: InteriorBuilder) {
  const profile = [
    [-9.446, 0.486], [-9.41, 0.486], [-9.39, 0.486], [-9.363, 0.486], [-9.352, 0.486],
    [-9.18, 0.486], [-8.976, 0.485], [-8.931, 0.473], [-8.893, 0.437], [-8.874, 0.384],
    [-8.867, 0.262], [-8.862, 0.224], [-8.861, 0.205], [-8.86, 0.18], [-8.858, 0.17], [-8.857, 0.144],
  ];
  const columns = 25;
  const points: number[] = [];
  const field: number[] = [], stripes: number[] = [];
  for (const [row, [z, y]] of profile.entries()) {
    for (let i = 0; i < columns; i++) {
      const u = i / (columns - 1);
      const t = Math.min(1, Math.max(0, (row - 6) / 3));
      const phase = 27 * u + 0.8 * Math.sin(row / 3) + 0.49 * Math.cos(9 * u);
      const fold = 0.01 * (1 + Math.sin(phase));
      const x = 8.512 + u * 0.585 + 0.024 * Math.cos(row / 4);
      const top = y + (1 - t) * fold + t * 0.008 * Math.cos(9 * u);
      const edge = z + t * fold + (row < 5 ? 0.055 * u : 0);
      points.push(x, top, edge);
      if (row === profile.length - 1 && i % 2 === 0) {
        b.rod('fabric', '#d5b78c', [x, top, edge], [x + 0.006, top - 0.057, edge + 0.006], 0.004, 5);
      }
      if (!i || !row) continue;
      const index = row * columns + i;
      const strip = [2, 4, 12, 14].includes(row) ? stripes : field;
      strip.push(index - columns - 1, index - 1, index, index - columns - 1, index, index - columns);
    }
  }
  for (const [indices, tint] of [[field, '#69755e'], [stripes, '#e8c794']] as const) {
    const fabric = new BufferGeometry();
    fabric.setAttribute('position', new Float32BufferAttribute(points, 3));
    fabric.setIndex(indices);
    b.mesh('fabric', tint, fabric);
  }
}

/** Sculpt a scalloped olive tub chair around a low, inset swivel foot. */
function addTubChair(b: InteriorBuilder) {
  const x = 6.41, z = -7.835, yaw = -0.52;
  b.drum('metal', '#493b30', [x, 0.065, z], [0.543, 0.096, 0.543]);
  b.drum('metal', brass, [x, 0.117, z], [0.582, 0.016, 0.582]);
  b.lathe('fabric', '#525b48', [x, 0.123, z], [
    [0, 0], [0.295, 0], [0.359, 0.021], [0.402, 0.119], [0.403, 0.171], [0.373, 0.208], [0, 0.208],
  ]);
  b.lathe('fabric', '#879074', [x, 0.319, z], [
    [0, 0], [0.312, 0], [0.352, 0.029], [0.359, 0.086], [0.338, 0.14], [0.278, 0.155], [0, 0.154],
  ]);
  const seam: Point[] = [];
  for (let i = -7; i <= 7; i++) {
    const a = yaw + i * 0.237;
    const height = 0.627 - 0.223 * (i / 7) ** 2;
    const sx = Math.sin(a), sz = Math.cos(a);
    b.box('fabric', olive, [x + 0.385 * sx, 0.235 + height / 2, z + 0.385 * sz],
      [0.133, height, 0.145], 0.058, [0.085, a, 0]);
    seam.push([x + 0.412 * sx, 0.23 + height, z + 0.412 * sz]);
  }
  b.tube('fabric', '#93977c', seam, 0.008);
  b.box('fabric', '#cfb898', [x - 0.096, 0.603, z + 0.163], [0.425, 0.284, 0.142], 0.07, [0.29, yaw, 0.053]);
  // A compact stitched ottoman leaves the center approach to the seating unobstructed.
  b.drum('wood', cocoa, [8.87, 0.061, -7.836], [0.499, 0.088, 0.499]);
  b.lathe('fabric', tobacco, [8.87, 0.102, -7.836], [
    [0, 0], [0.27, 0], [0.317, 0.036], [0.337, 0.184], [0.33, 0.226], [0.317, 0.235],
    [0.335, 0.254], [0.331, 0.301], [0.287, 0.353], [0, 0.37],
  ]);
}

/** Offset a honed oval and a taller walnut tray so their rims overlap but their feet never do. */
function addNestingTables(b: InteriorBuilder) {
  const x = 7.398, z = -8.961;
  b.drum('wood', cocoa, [x, 0.161, z], [0.619, 0.288, 0.418], 0.966, -0.16, 32);
  for (let i = 0; i < 28; i++) {
    const a = Math.PI * i / 14;
    const dx = 0.30 * Math.sin(a), dz = 0.204 * Math.cos(a);
    b.box('wood', walnut, [x + dx * 0.987 - dz * 0.159, 0.17, z + dz * 0.987 + dx * 0.159],
      [0.029, 0.246, 0.03], 0, a - 0.16);
  }
  b.drum('metal', brass, [x, 0.307, z], [0.758, 0.018, 0.47], 1, -0.16, 32);
  b.lathe('stone', '#d3bd9f', [x, 0.314, z], [
    [0, 0], [0.543, 0], [0.572, 0.021], [0.572, 0.062], [0.555, 0.075], [0, 0.075],
  ], 36, [1, 1, 0.727], -0.16);
  b.box('matte', forest, [7.196, 0.405, -8.953], [0.301, 0.032, 0.23], 0, -0.22);
  b.box('matte', '#bda687', [7.195, 0.434, -8.958], [0.266, 0.026, 0.207], 0, -0.09);
  b.lathe('metal', brass, [7.545, 0.389, -9.029], [[0, 0], [0.05, 0], [0.12, 0.06], [0.114, 0.066], [0.05, 0.017], [0, 0.017]]);
  const tray: Point = [8.02, 0.017, -8.571];
  b.lathe('wood', '#5b3626', tray, [
    [0, 0], [0.186, 0], [0.185, 0.023], [0.082, 0.072], [0.058, 0.354], [0.121, 0.4],
    [0.263, 0.418], [0.294, 0.437], [0.294, 0.461], [0.282, 0.462], [0.279, 0.444], [0, 0.444],
  ], 28);
  b.lathe('matte', '#34483f', [tray[0], 0.461, tray[2]],
    [[0, 0], [0.065, 0], [0.095, 0.073], [0.083, 0.126], [0.042, 0.165], [0.035, 0.216], [0.024, 0.216]]);
  b.plant([tray[0], 0.64, tray[2]], 0.29, 0.28);
}

/** Bring the same vertical wood rhythm to both solid sections flanking the suite passage. */
function addReededPanel(b: InteriorBuilder, start: number, count: number, height: number) {
  const pitch = 0.043;
  const y = 0.012 + height / 2;
  b.box('wood', '#39241d', [start + count * pitch / 2, y, -11.473], [count * pitch, height, 0.029]);
  for (let i = 0; i < count; i++) {
    b.box('wood', i % 3 ? walnut : '#795139', [start + (i + 0.5) * pitch, y, -11.445], [0.028, height, 0.033]);
  }
}

/** Mount the speaker on the reeded stile beside the bedroom, centred on its existing live controls. */
function wallSpeaker(b: InteriorBuilder) {
  const speaker = getDevice('living-speaker');
  if (!speaker) return;
  const [x, y, z] = speaker.position;
  b.box('metal', brass, [x, y - 0.013, z - 0.011], [0.211, 0.026, 0.196], 0.008);
  b.drum('matte', '#302d2b', [x, y + 0.125, z], [0.16, 0.25, 0.16]);
  for (let row = 0; row < 8; row++) {
    b.drum('metal', '#625d54', [x, y + 0.026 + row * 0.023, z], [0.162, 0.006, 0.162]);
  }
  b.drum('wood', walnut, [x, y + 0.247, z], [0.161, 0.01, 0.161]);
}

/** Hover the bookcase above the vacuum berth, with concealed light beneath the two display ledges. */
function addGallery(b: InteriorBuilder) {
  const height = b.cutaway ? 0.74 : 2.715;
  const x = 5.516;
  addReededPanel(b, 4.909, 28, height);
  b.box('wood', cocoa, [x, 0.538, -11.282], [1.171, 0.358, 0.36], 0.016);
  for (const side of [-1, 1]) {
    b.box('wood', '#81573e', [x + side * 0.287, 0.526, -11.097], [0.564, 0.299, 0.021], 0.006);
    b.box('metal', brass, [x + side * 0.153, 0.648, -11.078], [0.18, 0.011, 0.019]);
  }
  b.box('stone', '#c4aa8b', [x, 0.732, -11.253], [1.177, 0.03, 0.357], 0.009);
  addReededPanel(b, 7.737, 6, height);
  addReededPanel(b, 9.281, 7, b.cutaway ? 1.45 : height);
  b.box('stone', '#b8a38a', [8.636, height / 2 + 0.012, -11.469], [1.284, height, 0.041]);
  wallSpeaker(b);
  if (b.cutaway) return;
  b.art([8.638, 1.563, -11.447], 1.187, 1.538, 0, 0);
  for (const edge of [7.993, 9.279]) {
    b.box('metal', brass, [edge, 1.374, -11.439], [0.014, 2.698, 0.033]);
    b.box('lamp', '#f2cd92', [edge, 1.373, -11.421], [0.008, 2.622, 0.005]);
  }
  for (const y of [1.427, 2.259]) {
    b.box('wood', cocoa, [x, y, -11.302], [1.171, 0.047, 0.288], 0.009);
    b.box('lamp', '#e3bf86', [x, y - 0.025, -11.171], [1.12, 0.011, 0.023]);
  }
  for (const [i, color] of ['#cfb491', forest, '#a05b37', '#ac9278', '#bbaa92', '#4b453c'].entries()) {
    const h = 0.246 + (i * 7 % 5) * 0.019;
    const left = 5.115 + i * 0.046;
    b.box('matte', color, [left, 0.747 + h / 2, -11.24], [0.043, h, 0.181]);
    b.box('metal', brass, [left, 0.78, -11.148], [0.042, 0.009, 0.004]);
  }
  b.lathe('stone', '#d8c3a7', [5.79, 0.747, -11.263], [
    [0, 0], [0.097, 0], [0.133, 0.038], [0.139, 0.146], [0.09, 0.26],
    [0.049, 0.277], [0.049, 0.343], [0.037, 0.343], [0.036, 0.278],
  ]);
  // A free-standing bronze loop on a low stone plinth, seen in silhouette against the flutes.
  b.box('stone', '#bda68e', [x, 1.486, -11.262], [0.381, 0.073, 0.169], 0.009);
  const loop: Point[] = [];
  for (let i = 0; i < 14; i++) {
    const a = i * Math.PI / 7;
    loop.push([x + Math.sin(a) * 0.188 + 0.072 * Math.cos(a), 1.791 + 0.244 * Math.cos(a), -11.267 + 0.056 * Math.sin(2 * a)]);
  }
  b.tube('metal', '#bf854b', loop, 0.036, true);
}

/** Fit the sitting group to the original room, keeping the east aisle and entry swing open. */
export function addLivingRoom(b: InteriorBuilder) {
  addLoungeRug(b);
  addSectional(b);
  addThrow(b);
  addTubChair(b);
  addNestingTables(b);
  addGallery(b);
  b.lathe('stone', '#b8a088', [5.362, 0.012, -7.698], [
    [0, 0], [0.14, 0], [0.202, 0.075], [0.235, 0.265], [0.214, 0.422], [0.201, 0.432], [0.182, 0.432], [0.182, 0.397],
  ]);
  b.drum('matte', '#372620', [5.362, 0.404, -7.698], [0.367, 0.022, 0.367]);
  b.plant([5.362, 0.408, -7.698], 1.242, 0.786);
}
