import type { InteriorBuilder, Point } from './interiorBuilder';

const bronze = '#c69a62';
const honey = '#ad7545';
const dark = '#563724';
const sea = '#285453';
const cotton = '#ecdec4';
const opal = '#ffe3aa';

export const loggiaShadows: [number, number, number, number, number, number][] = [
  [15.568, -10.017, 0.746, 0.257, 0.219, 0.75],
  [16.172, -9.354, 0.161, 0.158, 0.152, 0.72],
  [16.194, -7.478, 0.145, 0.148, 0.18, 0.62],
];

/** Repeat an inlaid fan across the transom, leaving the full width of the entry leaf clear. */
function fanlight(b: InteriorBuilder) {
  b.local(4.607, -9.321, -Math.PI / 2, () => {
    const centre: Point = [0, 2.178, 0.004];
    for (let i = -10; i <= 10; i++) {
      const theta = i * Math.PI / 20;
      b.rod('metal', bronze, centre, [0.806 * Math.sin(theta), 2.178 + 0.445 * Math.cos(theta), 0.004], 0.008);
    }
    const rim: Point[] = [];
    for (let i = 0; i <= 20; i++) {
      const theta = (i - 10) * Math.PI / 20;
      rim.push([0.809 * Math.sin(theta), 2.178 + 0.448 * Math.cos(theta), 0.004]);
    }
    b.tube('metal', bronze, rim, 0.012);
    b.drum('lamp', opal, [0, 2.2, 0.022], [0.105, 0.019, 0.105], 1, [Math.PI / 2, 0, 0]);
  });
}

/** Recess a coir insert and align twin brass borders with the stone entry step and existing planters. */
export function addArrival(b: InteriorBuilder, plan: boolean) {
  if (plan) {
    b.box('floor', '#dbcab4', [3.63, 0.005, -9.26], [2.18, 0.012, 4.54]);
    for (const z of [-10.786, -7.752]) {
      b.box('stone', '#48403a', [3.18, 0.331, z], [0.62, 0.64, 0.661]);
      b.box('metal', bronze, [3.18, 0.652, z], [0.626, 0.024, 0.667]);
      b.box('matte', '#3f3026', [3.18, 0.67, z], [0.563, 0.016, 0.602]);
      b.plant([3.18, 0.68, z], 0.774, 0.703);
    }
  } else if (!b.cutaway) fanlight(b);
  b.box('metal', '#805b36', [4.145, 0.013, -9.321], [0.858, 0.004, 1.534]);
  b.box('rug', '#725242', [4.145, 0.016, -9.321], [0.831, 0.004, 1.506]);
  for (const side of [-1, 1]) {
    for (const offset of [0.873, 0.922]) {
      b.box('metal', bronze, [3.563, 0.013, -9.321 + side * offset], [2.014, 0.003, 0.013]);
    }
    b.box('rug', '#b59b72', [4.145, 0.0185, -9.321 + side * 0.679], [0.821, 0.001, 0.022]);
  }
}

/** A sunburst of turned timber ribs and a shallow ceramic lens mark the end of the covered loggia. */
function shellRelief(b: InteriorBuilder) {
  b.box('stone', '#a89077', [0, 1.359, 0.019], [1.865, 2.684, 0.038]);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 5; i++) {
      b.box('wood', dark, [side * (0.702 + i * 0.047), 1.362, 0.051], [0.033, 2.687, 0.026]);
    }
    b.box('metal', bronze, [side * 0.659, 1.362, 0.049], [0.014, 2.684, 0.018]);
    b.box('lamp', opal, [side * 0.638, 1.419, 0.053], [0.013, 2.26, 0.017]);
  }
  const front: Point = [Math.PI / 2, 0, 0];
  b.drum('metal', bronze, [0, 1.66, 0.065], [1.122, 0.04, 1.122], 1, front, 64);
  b.drum('matte', sea, [0, 1.66, 0.09], [1.087, 0.02, 1.087], 1, front, 64);
  for (let i = 0; i < 46; i++) {
    const t = 2 * Math.PI * i / 46;
    const x = Math.cos(t), y = Math.sin(t);
    b.rod('wood', i % 2 ? honey : '#d3ad77', [0.153 * x, 1.66 + 0.153 * y, 0.101],
      [0.493 * x - 0.1 * y, 1.66 + 0.493 * y + 0.1 * x, 0.124], 0.012);
  }
  b.oval('metal', bronze, [0, 1.66, 0.119], [0.354, 0.072, 0.354], front);
  b.oval('matte', '#d5935b', [0, 1.66, 0.141], [0.295, 0.081, 0.295], front);
}

/** Keep the banquette tight to the blind wall, with the tea table on the railing side of the aisle. */
function banquette(b: InteriorBuilder) {
  b.box('wood', dark, [0, 0.17, 0.411], [1.402, 0.316, 0.469], 0.025);
  b.box('metal', bronze, [0, 0.074, 0.413], [1.416, 0.02, 0.477]);
  b.box('wood', honey, [0, 0.334, 0.402], [1.615, 0.077, 0.599], 0.032);
  b.box('fabric', cotton, [0, 0.451, 0.403], [1.594, 0.164, 0.601], 0.067);
  for (const side of [-1, 1]) {
    b.box('fabric', '#e2ceab', [side * 0.39, 0.766, 0.212], [0.777, 0.526, 0.166], 0.072, [-0.122, 0, 0]);
    b.box('fabric', side < 0 ? sea : '#b55c37', [side * 0.524, 0.696, 0.405],
      [0.392, 0.366, 0.151], 0.069, [-0.254, side * -0.26, side * 0.114]);
  }
  b.lathe('metal', '#8c5a37', [0.602, 0.012, 1.069], [[0, 0], [0.159, 0], [0.166, 0.028],
    [0.11, 0.33], [0.143, 0.466], [0, 0.467]], 24);
  b.drum('stone', '#dcc7a4', [0.602, 0.496, 1.069], [0.439, 0.041, 0.439], 1, 0, 32);
  if (b.cutaway) return;
  b.lathe('matte', sea, [0.593, 0.517, 1.011],
    [[0, 0], [0.073, 0], [0.087, 0.119], [0.045, 0.178], [0.04, 0.221], [0.032, 0.221], [0.032, 0.196]]);
  b.drum('metal', bronze, [0.593, 0.718, 1.011], [0.084, 0.014, 0.084]);
  b.plant([0.593, 0.729, 1.011], 0.338, 0.291);
}

/** A shaded stone seat outside the kitchen. The real terrace door swings into the dining room. */
export function addGardenLoggia(b: InteriorBuilder) {
  b.box('floor', '#d6c7b0', [15.583, 0.006, -8.748], [1.9, 0.012, 3.334]);
  b.local(15.566, -10.417, 0, () => {
    if (!b.cutaway) shellRelief(b);
    banquette(b);
  });
  b.lathe('stone', '#a65432', [16.194, 0.012, -7.478],
    [[0, 0], [0.139, 0], [0.214, 0.364], [0.212, 0.421], [0.178, 0.421], [0.169, 0.362], [0, 0.362]]);
  b.plant([16.194, 0.381, -7.478], 0.874, 0.575);
}
