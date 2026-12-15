import { getDevice } from '../data';
import { guestFinish, type GuestBedroomId, type GuestFinish } from './guestFinishes';
import { addGuestHeadboard } from './guestBedArt';
import type { InteriorBuilder, Point } from './interiorBuilder';
import { fabricGrid, readingPillow } from './primaryBed';

// The centre of the head wall is the origin. Each mattress extends into the room along local +Z.
export const guestBedAxes: Record<GuestBedroomId, [x: number, z: number, yaw: number]> = {
  'bedroom-1': [1.6, -16.064, 0],
  'bedroom-2': [12.574, -14.42, -Math.PI / 2],
  'bedroom-3': [5.2, -0.076, Math.PI],
  'bedroom-4': [10.352, -4.82, Math.PI / 2],
  'bedroom-5': [5.15, -0.183, Math.PI],
};

/** Recess a floating platform over a woven border, leaving the southeast door's floor clearance. */
function platform(b: InteriorBuilder, id: GuestBedroomId, palette: GuestFinish) {
  const { soft, accent, bronze, ivory, wood } = palette;
  const halfWidth = id === 'bedroom-4' ? 1.325 : 1.461;
  const rug = id === 'bedroom-2' || id === 'bedroom-5' ? soft : '#c6b59b';
  b.box('rug', wood, [0, 0.0145, 1.531], [2 * halfWidth, 0.005, 2.626]);
  b.box('rug', rug, [0, 0.018, 1.531], [2 * halfWidth - 0.026, 0.002, 2.6]);
  for (const side of [-1, 1]) {
    for (const [inset, width, tint] of [[0.047, 0.024, ivory], [0.081, 0.01, accent], [0.136, 0.008, ivory]] as const) {
      b.box('rug', tint, [side * (halfWidth - inset), 0.0196, 1.53], [width, 0.001, 2.62 - 2 * inset]);
      b.box('rug', tint, [0, 0.0196, 1.53 + side * (1.31 - inset)], [2 * (halfWidth - inset) - width, 0.001, width]);
    }
    for (let k = 0; k < 3; k++) {
      const x = side * (halfWidth - 0.215 - k * 0.083);
      b.box('rug', k === 1 ? accent : ivory, [x, 0.0197, 2.51], [0.046, 0.001, 0.046], 0, Math.PI / 4);
    }
  }
  b.box('wood', '#362820', [0, 0.086, 1.25], [1.482, 0.134, 1.91], 0.025);
  b.box('metal', bronze, [0, 0.155, 1.25], [1.66, 0.016, 2.132], 0.007);
  b.box('fabric', accent, [0, 0.239, 1.25], [1.681, 0.154, 2.16], 0.053);
  b.box('fabric', ivory, [0, 0.435, 1.242], [1.576, 0.255, 2.034], 0.07);
}

// Across the duvet, horizontal offset and fall from the crown. Use more samples at the turned edge.
const edge = [[0.714, 0.008], [0.767, 0.018], [0.798, 0.042], [0.824, 0.099], [0.839, 0.236], [0.844, 0.368]];
const widthProfile = [
  ...edge.slice().reverse().map(([x, y]) => [-x, y]),
  ...Array.from({ length: 23 }, (_, i) => [(i - 11) * 0.059, 0]),
  ...edge,
];
const footProfile = [
  ...Array.from({ length: 18 }, (_, i) => [0.206 + i * 0.112, 0]),
  [2.183, 0.009], [2.235, 0.03], [2.28, 0.078], [2.309, 0.143], [2.33, 0.27], [2.338, 0.355],
];

/** Drape the duvet and the throw on the same surface so the two layers stay in contact. */
function fold(column: number, z: number, footFall: number, throwLayer = false): Point {
  const [x, drop] = widthProfile[column];
  const slack = Math.sin(21 * z + x * 5) * 0.006 + Math.sin(25 * x - 9 * z) * 0.005;
  const edgeWeight = Math.min(1, drop / 0.078);
  return [
    x + Math.sign(x) * edgeWeight * (slack + (throwLayer ? 0.014 : 0)),
    0.635 + slack + 0.006 * Math.sin(x * 9 + z * 2) - Math.hypot(drop, footFall)
      + (throwLayer ? 0.022 - drop * 0.136 : 0),
    z + footFall * Math.sin(x * 20) * 0.029,
  ];
}

/** Give the different throws their own weave, border widths and bias across the foot. */
function bedding(b: InteriorBuilder, id: GuestBedroomId, palette: GuestFinish) {
  const { accent, mid, soft, bronze, ivory } = palette;
  const columns = widthProfile.length - 1;
  b.mesh('fabric', ivory, fabricGrid(columns, footProfile.length - 1, (i, j) => fold(i, footProfile[j][0], footProfile[j][1])));
  const band = [0, 0.018, 0.03, 0.061, 0.077, 0.108, 0.19, 0.29, 0.361, 0.439, 0.47, 0.486, 0.52, 0.532, 0.55];
  const bright = id === 'bedroom-3' || id === 'bedroom-5';
  const slope = id === 'bedroom-1' ? 0.058 : bright ? -0.034 : 0.011;
  /** Slightly waver the hem and compress the sides towards the selvedge. */
  function course(i: number, j: number) {
    const [x, drop] = widthProfile[i];
    const z = 1.48 + band[j] + x * slope + 0.014 * Math.cos(x * 4 + drop * 6);
    const point = fold(i, z, 0, true);
    point[1] += 0.004 * Math.cos(2 * j + x * 4);
    return point;
  }
  for (let j = 0; j < band.length - 1; j++) {
    const index = Math.min(j, band.length - j - 2);
    const tint = index === 1 ? bronze : index === 3 ? soft : bright ? mid : accent;
    b.mesh('fabric', tint, fabricGrid(columns, 1, (i, row) => course(i, j + row)));
  }
  if (b.cutaway) return;
  for (const i of [0, columns]) {
    for (let j = 0; j < band.length; j++) {
      const [x, y, z] = course(i, j);
      b.rod('fabric', j % 3 === 0 ? soft : accent, [x, y, z], [x, y - 0.045, z + 0.006], 0.003, 4);
    }
  }
}

/** Pull the southeast shams inside the raised reading shelf, clear of the entry door. */
function cushions(b: InteriorBuilder, id: GuestBedroomId, palette: GuestFinish) {
  const { accent, mid, soft, clay, ivory } = palette;
  for (const side of [-1, 1]) {
    const narrow = side < 0 && id === 'bedroom-4';
    const x = side * (narrow ? 0.28 : 0.408);
    readingPillow(b, '#e6d5bd', [x, 0.911, 0.382], [narrow ? 0.56 : 0.809, 0.59, 0.241], -side * 0.037, side * 0.034);
    readingPillow(b, ivory, [x, 0.848, 0.58], [narrow ? 0.555 : 0.762, 0.463, 0.196], side * 0.077, -side * 0.041);
    readingPillow(b, side < 0 ? soft : mid, [side * 0.297, 0.817, 0.747],
      [0.42, 0.41, 0.172], side * -0.14, side * 0.1);
  }
  if (id === 'bedroom-3' || id === 'bedroom-4') {
    readingPillow(b, accent, [0.025, 0.739, 0.909], [0.682, 0.242, 0.179], 0, -0.019);
  } else {
    b.lathe('fabric', clay, [0, 0.738, 0.9], [
      [0, -0.295], [0.083, -0.295], [0.101, -0.266], [0.102, 0.266], [0.083, 0.295], [0, 0.295],
    ], 16, [1, 1, 1], [0, 0, Math.PI / 2]);
    for (const sign of [-1, 1]) {
      b.drum('fabric', ivory, [sign * 0.246, 0.738, 0.9], [0.208, 0.01, 0.208], 1, [0, 0, Math.PI / 2], 16);
    }
  }
}

/** Build each lamp support at its actual device anchor, including the high cantilever in the southeast. */
function bedside(b: InteriorBuilder, id: GuestBedroomId, side: 'left' | 'right', palette: GuestFinish) {
  const lamp = getDevice(id + '-bedside-' + side);
  if (!lamp) return;
  const { wood, bronze, ivory, accent } = palette;
  const [x, y, z] = lamp.position;
  const yaw = guestBedAxes[id][2];
  b.local(x, z, yaw, () => {
    if (y > 0.9) {
      b.box('wood', wood, [-0.146, 0.518, -0.233], [0.068, 0.993, 0.481], 0.013);
      b.box('metal', bronze, [-0.149, 0.838, 0], [0.026, 0.316, 0.287], 0.011);
      b.box('stone', ivory, [0, y - 0.022, 0], [0.345, 0.044, 0.383], 0.015);
    } else if (id === 'bedroom-2' || id === 'bedroom-5') {
      b.drum('metal', bronze, [0, 0.052, 0], [0.36, 0.066, 0.36]);
      b.drum('wood', wood, [0, 0.332, 0], [0.42, 0.496, 0.42], 1, 0, 32);
      for (let i = 0; i < 28; i++) {
        const a = i * Math.PI / 14;
        b.box('wood', i % 2 ? wood : palette.floor, [0.21 * Math.sin(a), 0.33, 0.21 * Math.cos(a)], [0.032, 0.483, 0.016], 0, a);
      }
      b.drum('stone', ivory, [0, 0.6, 0], [0.47, 0.04, 0.47], 1, 0, 36);
    } else {
      b.box('metal', bronze, [0, 0.069, 0], [0.366, 0.1, 0.324], 0.01);
      b.box('wood', wood, [0, 0.351, 0], [0.452, 0.47, 0.413], 0.028);
      for (const h of [0.243, 0.457]) {
        b.box('fabric', accent, [0, h, 0.208], [0.405, 0.202, 0.02], 0.009);
        b.box('metal', bronze, [0, h + 0.019, 0.229], [0.152, 0.012, 0.03]);
      }
      b.box('stone', ivory, [0, 0.601, 0], [0.471, 0.038, 0.444], 0.012);
    }
    if (b.cutaway) return;
    for (const offset of [0.224, 0.384]) {
      b.drum('metal', bronze, [0, y + offset, 0], [0.258, 0.007, 0.258], 1, 0, 24);
    }
    for (let i = 0; i < 18; i++) {
      const angle = i * Math.PI / 9;
      b.box('metal', bronze, [0.126 * Math.cos(angle), y + 0.304, 0.126 * Math.sin(angle)], [0.003, 0.159, 0.003]);
    }
  });
}

/** Furnish in bed-local axes, then seat the two independent lights at their manifest positions. */
export function addGuestBed(b: InteriorBuilder, id: GuestBedroomId) {
  const palette = guestFinish[id];
  const [x, z, yaw] = guestBedAxes[id];
  b.local(x, z, yaw, () => {
    platform(b, id, palette);
    addGuestHeadboard(b, id, palette);
    bedding(b, id, palette);
    cushions(b, id, palette);
  });
  bedside(b, id, 'left', palette);
  bedside(b, id, 'right', palette);
}
