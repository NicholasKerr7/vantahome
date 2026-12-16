import { Shape, ShapeGeometry } from 'three';
import { addFamilySeating } from './familySeating';
import type { InteriorBuilder, Point } from './interiorBuilder';

const walnut = '#774831';
const espresso = '#40291f';
const travertine = '#d8c2a3';
const champagne = '#c59761';
const opal = '#ffe4ac';
const clay = '#a74c32';
const jade = '#334943';

// Floor-local support patches aligned with the curved sofa feet, cabinet, chair and side tables.
export const familyShadows: [number, number, number, number, number, number][] = [
  [9.035, -10.174, 0.745, 0.395, 0.237, 0.71],
  [7.907, -10.027, 0.356, 0.395, 0.24, 0.7], [10.163, -10.027, 0.356, 0.395, 0.24, 0.7],
  [9.174, -8.783, 0.42, 0.191, 0.245, 0.71], [8.415, -8.695, 0.114, 0.114, 0.167, 0.73],
  [6.002, -8.232, 0.228, 0.228, 0.196, 0.74], [6.713, -8.183, 0.127, 0.127, 0.135, 0.79],
  [7.907, -7.406, 2.647, 0.151, 0.221, 0.68], [5.54, -10.924, 0.176, 0.176, 0.254, 0.78],
];

/** Lathed earthenware with a foot ring and narrow neck, scaled to each shelf. */
function vessel(b: InteriorBuilder, at: Point, tint: string, scale: number) {
  b.lathe('matte', tint, at, [
    [0, 0], [0.071, 0], [0.073, 0.014], [0.111, 0.067], [0.123, 0.143], [0.094, 0.204],
    [0.048, 0.227], [0.041, 0.276], [0.035, 0.276], [0.031, 0.211],
  ], 20, [scale, scale, scale]);
}

/** A continuous tambour cabinet follows the library and TV wall, ending before the exercise room. */
function credenza(b: InteriorBuilder) {
  const x = 7.91;
  b.box('wood', espresso, [x, 0.081, -7.368], [5.352, 0.138, 0.328]);
  b.box('metal', champagne, [x, 0.148, -7.39], [5.45, 0.014, 0.391]);
  b.box('wood', espresso, [x, 0.345, -7.383], [5.513, 0.388, 0.415], 0.019);
  for (let i = 0; i < 8; i++) {
    const door = x + (i - 3.5) * 0.686;
    for (let j = -8; j <= 8; j++) {
      b.box('wood', j % 5 ? walnut : '#89573b', [door + j * 0.04, 0.342, -7.599], [0.034, 0.353, 0.022]);
    }
    b.box('metal', champagne, [door + (i % 2 ? -0.301 : 0.301), 0.391, -7.625], [0.012, 0.174, 0.037]);
  }
  // The existing speaker sits on the 575 mm worktop, independently of the media screen.
  b.box('stone', travertine, [x, 0.555, -7.408], [5.551, 0.04, 0.472], 0.014);
  b.box('lamp', opal, [x, 0.53, -7.622], [5.452, 0.008, 0.009]);
}

/** Preserve the original dark glass and powered image. Only the backing and bezel are new. */
function cinemaWall(b: InteriorBuilder) {
  const x = 9.4;
  b.box('wood', espresso, [9.024, 1.502, -7.19], [3.31, 1.854, 0.045]);
  for (let i = 0; i < 54; i++) {
    b.box('wood', i % 3 ? walnut : '#885c41', [7.407 + i * 0.061, 1.502, -7.228], [0.039, 1.854, 0.032]);
  }
  b.box('lamp', opal, [x, 1.369, -7.251], [1.942, 1.551, 0.018], 0.008);
  b.box('stone', '#bda388', [x, 1.365, -7.272], [1.911, 1.529, 0.038], 0.018);
  b.box('metal', '#363133', [x, 1.18, -7.34], [0.798, 0.44, 0.107], 0.018);
  b.box('metal', '#171617', [x, 1.18, -7.38], [1.275, 0.736, 0.042], 0.015);
  for (const side of [-1, 1]) {
    b.box('metal', '#2a2726', [x + side * 0.627, 1.18, -7.413], [0.018, 0.729, 0.024]);
    b.box('metal', '#242224', [x, 1.18 + side * 0.357, -7.413], [1.239, 0.016, 0.024]);
  }
  // Single-piece shadow boxes hold the ceramics beside the display.
  for (const y of [1.129, 1.697, 2.267]) {
    b.box('wood', espresso, [7.901, y, -7.367], [0.807, 0.039, 0.296], 0.008);
    b.box('lamp', opal, [7.901, y - 0.024, -7.488], [0.751, 0.009, 0.013]);
  }
  vessel(b, [7.763, 1.149, -7.376], jade, 1.097);
  vessel(b, [8.021, 1.149, -7.376], travertine, 0.774);
  b.drum('stone', travertine, [7.91, 1.747, -7.385], [0.31, 0.061, 0.158]);
  const loop: Point[] = [];
  for (let i = 0; i < 16; i++) {
    const a = i * Math.PI / 8;
    loop.push([7.91 + 0.18 * Math.cos(a), 1.96 + 0.157 * Math.sin(a), -7.385 + 0.058 * Math.sin(a * 2)]);
  }
  b.tube('metal', champagne, loop, 0.031, true);
}

/** Bound volumes, lettered with slim foil bands, fill alternating parts of the open shelves. */
function volumes(b: InteriorBuilder, start: number, y: number, count: number) {
  const covers = [clay, travertine, '#968364', espresso, jade, '#be9064', '#ede3d6'];
  for (let k = 0; k < count; k++) {
    const x = start + k * 0.061;
    const h = 0.216 + (k * 7 % 5) * 0.019;
    b.box('fabric', covers[k % covers.length], [x, y + h / 2, -7.395], [0.06, h, 0.18]);
    b.box('metal', champagne, [x, y + h - 0.046, -7.486], [0.041, 0.007, 0.004]);
  }
}

/** Pair two vaulted walnut bays with recessed reading lights and alternating still lifes. */
function library(b: InteriorBuilder) {
  b.box('wood', espresso, [6.267, 1.502, -7.19], [2.218, 1.854, 0.049]);
  for (const [i, x] of [5.73, 6.805].entries()) {
    const arch = new Shape();
    arch.moveTo(-0.494, 0.577);
    arch.lineTo(-0.494, 1.846);
    arch.absarc(0, 1.846, 0.494, Math.PI, 0, true);
    arch.lineTo(0.494, 0.577);
    arch.closePath();
    b.mesh('matte', '#9d7455', new ShapeGeometry(arch, 24).translate(x, 0, -7.218));
    const trim: Point[] = [];
    for (let k = 0; k <= 20; k++) {
      const a = k * Math.PI / 20;
      trim.push([x + 0.486 * Math.cos(a), 1.846 + 0.486 * Math.sin(a), -7.235]);
    }
    b.tube('lamp', opal, trim, 0.009);
    for (const y of [1.028, 1.456, 1.884]) {
      b.box('wood', walnut, [x, y, -7.369], [1.04, 0.04, 0.306], 0.008);
      b.box('metal', champagne, [x, y, -7.524], [1.032, 0.01, 0.004]);
      b.box('lamp', opal, [x, y - 0.024, -7.49], [0.962, 0.008, 0.011]);
    }
    volumes(b, x - 0.421, 1.048, i ? 8 : 5);
    volumes(b, x + (i ? -0.065 : -0.032), 1.476, i ? 5 : 8);
    vessel(b, [x + 0.285, 1.048, -7.376], i ? clay : travertine, 1.059);
    vessel(b, [x - 0.283, 1.476, -7.38], i ? jade : clay, 0.944);
    b.lathe('metal', champagne, [x, 1.904, -7.371], [
      [0, 0], [0.082, 0], [0.08, 0.026], [0.163, 0.057], [0.176, 0.089], [0.168, 0.09], [0.08, 0.044], [0, 0.043],
    ], 24, [1.23, 1, 0.81]);
  }
  for (const x of [5.193, 6.267, 7.341]) b.box('wood', walnut, [x, 1.502, -7.369], [0.047, 1.852, 0.303]);
}

/** Echo the library arches and continue a brass wave across three panels over the sofa. */
function tidePanels(b: InteriorBuilder, x: number) {
  const panels = [jade, '#d7b38b', '#964934'];
  panels.forEach((color, panel) => {
    const cx = x + (panel - 1) * 0.858;
    b.box('wood', espresso, [cx, 1.553, -11.441], [0.807, 1.173, 0.046], 0.007);
    b.box('metal', champagne, [cx, 1.553, -11.414], [0.793, 1.159, 0.009]);
    b.box('matte', '#efdfc7', [cx, 1.553, -11.405], [0.774, 1.14, 0.01]);
    const arch = new Shape();
    arch.moveTo(-0.333, -0.515);
    arch.lineTo(-0.333, 0.176);
    arch.absarc(0, 0.176, 0.333, Math.PI, 0, true);
    arch.lineTo(0.333, -0.515);
    arch.closePath();
    b.mesh('matte', color, new ShapeGeometry(arch, 18).translate(cx, 1.553, -11.397));
    if (panel === 1) {
      b.drum('metal', '#eac586', [cx, 1.766, -11.39], [0.358, 0.01, 0.358], 1, [Math.PI / 2, 0, 0], 48);
    }
    // A shallow paper silhouette catches light separately from its five raised bronze contours.
    const sea = new Shape();
    sea.moveTo(-0.333, -0.515);
    for (let row = 0; row < 5; row++) {
      const line: Point[] = [];
      for (let i = 0; i <= 12; i++) {
        const u = i * 0.0555 - 0.333;
        const v = 0.148 * Math.sin((cx + u - x) * 3.48 + 0.22) - 0.164 - row * 0.04;
        line.push([cx + u, 1.553 + v, -11.375]);
        if (!row) sea.lineTo(u, v);
      }
      b.tube('metal', '#ecc786', line, 0.005);
    }
    sea.lineTo(0.333, -0.515);
    sea.closePath();
    b.mesh('matte', '#203737', new ShapeGeometry(sea).translate(cx, 1.553, -11.381));
  });
}

/** A layered coastal relief and paired opal sconces sit to the east of the master doorway. */
function gallery(b: InteriorBuilder) {
  const x = 10.388;
  b.box('wood', espresso, [x, 1.226, -11.523], [3.579, 2.425, 0.053]);
  b.box('fabric', '#b89d80', [x, 1.226, -11.485], [2.92, 2.352, 0.036]);
  tidePanels(b, x);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      b.box('wood', walnut, [x + side * (1.49 + i * 0.052), 1.226, -11.481], [0.034, 2.42, 0.046]);
    }
    const sx = x + side * 1.627;
    b.box('metal', champagne, [sx, 1.536, -11.408], [0.099, 0.91, 0.107], 0.035);
    b.drum('lamp', opal, [sx, 1.536, -11.342], [0.071, 0.831, 0.071]);
  }
  b.art([6.395, 1.413, -11.546], 1.412, 1.495, 0, 1);
}

/** Keep full-height millwork out of the floor plan, including the media wall and library. */
export function addFamilyLounge(b: InteriorBuilder) {
  addFamilySeating(b);
  credenza(b);
  volumes(b, 5.432, 0.575, 9);
  volumes(b, 6.436, 0.575, 6);
  vessel(b, [7.084, 0.575, -7.403], clay, 0.904);
  vessel(b, [7.867, 0.575, -7.386], '#dac6a3', 1.036);
  b.plant([7.867, 0.852, -7.386], 0.255, 0.296);
  vessel(b, [5.54, 0.012, -10.924], jade, 2.012);
  b.plant([5.54, 0.544, -10.924], 1.246, 0.866);
  if (b.cutaway) return;
  cinemaWall(b);
  library(b);
  gallery(b);
}
