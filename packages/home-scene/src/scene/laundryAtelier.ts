import type { InteriorBuilder } from './interiorBuilder';
import { addLaundryStack } from './laundryStack';
import { PLAN_APPLIANCE_TOP } from './planSection';
import { toiletry } from './primarySpaFixtures';

const petrol = '#264551';
const peacock = '#3d636a';
const champagne = '#ccaa70';
const ivory = '#eae1ce';
const walnut = '#815334';
const shadow = '#292a29';
const light = '#ffe5ba';

export const laundryShadows: [number, number, number, number, number, number][] = [
  [13.16, -15.64, 0.397, 0.429, 0.15, 0.66],
  [15.63, -15.786, 0.822, 0.277, 0.162, 0.61],
];

/** Each folded towel has a rounded return and two narrowly woven stripes at its selvedge. */
function linens(b: InteriorBuilder, x: number, base: number, z: number, count: number) {
  for (let i = 0; i < count; i++) {
    const y = base + 0.036 + i * 0.071;
    const offset = x + 0.006 * Math.sin(i * 4);
    b.box('fabric', i === 0 ? '#98aeac' : ivory, [offset, y, z], [0.318, 0.073, 0.206], 0.03);
    for (const dx of [0.083, 0.095]) {
      b.box('fabric', '#af956c', [offset + dx, y, z + 0.103], [0.005, 0.035, 0.002]);
    }
  }
}

/** Frame the washer and dryer without closing the passage between the kitchen and outside door. */
function tower(b: InteriorBuilder) {
  addLaundryStack(b);
  b.local(13.16, -16.058, 0, () => {
    const height = b.cutaway ? PLAN_APPLIANCE_TOP - 0.012 : 2.646;
    const back = b.cutaway ? height : 1.788;
    const lining = b.cutaway ? height : 1.789;
    // On the exposed top, butt the back into the lining to avoid overlapping faces.
    b.box('wood', shadow, [0, 0.012 + back / 2, 0.11], [b.cutaway ? 0.629 : 0.713, back, 0.21]);
    for (const side of [-1, 1]) {
      b.box('matte', petrol, [side * 0.366, 0.012 + height / 2, 0.42], [0.081, height, 0.84]);
      b.box('metal', champagne, [side * 0.334, 0.012 + height / 2, 0.842], [0.007, height, 0.005]);
      b.box('wood', walnut, [side * 0.32, b.cutaway ? 0.012 + lining / 2 : 0.907, 0.411], [0.011, lining, 0.819]);
    }
    if (b.cutaway) return;
    b.box('wood', walnut, [0, 2.011, 0.568], [0.653, 0.414, 0.051]);
    b.box('wood', walnut, [0, 1.82, 0.421], [0.654, 0.038, 0.841]);
    b.box('lamp', light, [0, 1.797, 0.806], [0.632, 0.008, 0.014]);
    linens(b, -0.144, 1.839, 0.715, 3);
    canister(b, 0.131, 1.839, 0.717, 0.202);
    canister(b, 0.251, 1.839, 0.722, 0.123);
    b.box('matte', petrol, [0, 2.415, 0.419], [0.651, 0.486, 0.837]);
    for (let rib = -10; rib <= 10; rib++) {
      b.box('matte', peacock, [rib * 0.03, 2.414, 0.844], [0.019, 0.441, 0.013]);
    }
    b.box('lamp', light, [0, 2.166, 0.805], [0.619, 0.014, 0.023]);
    b.box('metal', champagne, [0, 2.183, 0.847], [0.65, 0.012, 0.014]);
  });
}

/** Matte ceramic laundry jars with turned hardwood lids and a small brass pull. */
function canister(b: InteriorBuilder, x: number, y: number, z: number, h: number) {
  b.lathe('matte', '#ddd1b9', [x, y, z], [[0, 0], [0.052, 0], [0.055, 0.008],
    [0.055, h - 0.012], [0.051, h], [0.043, h]], 16);
  b.drum('wood', walnut, [x, y + 0.005, z], [0.099, 0.014, 0.099], 1, 0, 16);
  b.drum('metal', champagne, [x, y + 0.019, z], [0.024, 0.015, 0.024], 0.77, 0, 12);
}

/** Alternate cane battens across the pull-out baskets. Recess the leather tab between two brass rivets. */
function hamper(b: InteriorBuilder, x: number, y: number) {
  b.box('wood', '#93663c', [x, y, 0.325], [0.524, 0.294, 0.473], 0.017);
  if (b.cutaway) return;
  for (let i = -12; i <= 12; i++) {
    b.box('wood', '#c49760', [x + i * 0.02, y, 0.563], [0.012, 0.262, 0.006]);
  }
  for (let row = -8; row <= 8; row++) {
    b.box('wood', row % 2 ? '#d4b37e' : '#b68552', [x, y + row * 0.015, 0.567], [0.51, 0.009, 0.006]);
  }
  for (const s of [-1, 1]) {
    b.box('wood', '#d4b581', [x, y + 0.136 * s, 0.565], [0.51, 0.02, 0.014]);
    b.drum('metal', champagne, [x + s * 0.066, y + 0.04, 0.59], [0.013, 0.009, 0.013], 1, [Math.PI / 2, 0, 0], 8);
  }
  b.box('matte', '#693d2b', [x, y + 0.04, 0.578], [0.177, 0.039, 0.016], 0.007);
}

/** Leave the space under the stone open for the sink bowl and a pair of basket drawers. */
function baseUnits(b: InteriorBuilder) {
  b.box('wood', shadow, [0, 0.069, 0.258], [1.634, 0.112, 0.516]);
  b.box('metal', champagne, [0, 0.111, 0.519], [1.631, 0.009, 0.01]);
  b.box('wood', walnut, [-0.529, 0.508, 0.042], [0.59, 0.768, 0.08]);
  for (const x of [-0.828, -0.229, 0.828]) b.box('wood', petrol, [x, 0.508, 0.29], [0.029, 0.768, 0.58]);
  for (const y of [0.136, 0.504]) {
    b.box('wood', walnut, [-0.528, y, 0.331], [0.571, 0.025, 0.498]);
    hamper(b, -0.528, y + 0.16);
  }
  b.box('wood', shadow, [0.299, 0.376, 0.281], [1.028, 0.51, 0.544]);
  for (let i = 0; i < 2; i++) {
    const x = 0.038 + i * 0.522;
    b.box('matte', petrol, [x, 0.506, 0.561], [0.516, 0.768, 0.044], 0.006);
    b.box('matte', peacock, [x, 0.506, 0.584], [0.469, 0.721, 0.006]);
    const handle = 0.269 + i * 0.061;
    b.box('metal', champagne, [handle, 0.671, 0.611], [0.012, 0.215, 0.016]);
    for (const y of [0.577, 0.765]) b.box('metal', champagne, [handle, y, 0.594], [0.009, 0.01, 0.028]);
  }
}

/** Four stone sections meet around an undermount bowl. Water drains below the rolled rim. */
function worktop(b: InteriorBuilder) {
  const x = 0.124;
  b.box('stone', ivory, [0, 0.915, 0.075], [1.696, 0.046, 0.15]);
  b.box('stone', ivory, [0, 0.915, 0.579], [1.696, 0.046, 0.078]);
  b.box('stone', ivory, [-0.4895, 0.915, 0.345], [0.717, 0.046, 0.39]);
  b.box('stone', ivory, [0.6135, 0.915, 0.345], [0.469, 0.046, 0.39]);
  b.box('metal', champagne, [0, 0.886, 0.601], [1.674, 0.012, 0.012]);
  b.box('matte', '#898b83', [x, 0.688, 0.345], [0.548, 0.044, 0.417]);
  for (const s of [-1, 1]) {
    b.box('matte', '#cbc5b4', [x + 0.264 * s, 0.8, 0.345], [0.015, 0.185, 0.413]);
    b.box('matte', '#bfbdaa', [x, 0.8, 0.345 + s * 0.206], [0.525, 0.185, 0.017]);
  }
  b.drum('metal', shadow, [x, 0.716, 0.317], [0.085, 0.009, 0.085]);
  b.drum('metal', champagne, [x, 0.723, 0.317], [0.068, 0.006, 0.068]);
  b.drum('metal', champagne, [x, 1.002, 0.09], [0.051, 0.135, 0.051]);
  b.tube('metal', champagne, [[x, 1.052, 0.09], [x, 1.283, 0.09], [x, 1.326, 0.122],
    [x, 1.326, 0.247], [x, 1.303, 0.275], [x, 1.24, 0.28]], 0.014);
  b.rod('metal', champagne, [x, 1.033, 0.09], [x + 0.059, 1.033, 0.09], 0.02);
  b.rod('metal', champagne, [x + 0.05, 1.039, 0.09], [x + 0.052, 1.161, 0.122], 0.006);
  b.box('wood', walnut, [-0.525, 0.949, 0.205], [0.344, 0.022, 0.194], 0.009);
  for (const i of [-1, 0, 1]) canister(b, -0.525 + 0.115 * i, 0.96, 0.214, 0.178 - 0.039 * i);
  toiletry(b, [0.443, 0.938, 0.154], '#79442c', 0.154);
  b.lathe('matte', petrol, [0.678, 0.938, 0.202],
    [[0, 0], [0.069, 0], [0.095, 0.099], [0.08, 0.174], [0.038, 0.223], [0.036, 0.249]], 18);
  b.plant([0.678, 1.158, 0.202], 0.354, 0.293);
}

/** A ribbed ceramic backsplash and illuminated walnut niche tie the folding station to the tower. */
function linenWall(b: InteriorBuilder) {
  b.box('matte', '#e9ddc9', [0, 1.261, 0.01], [1.68, 0.646, 0.02]);
  const glazes = ['#9dbcb4', '#a7bfb4', '#acc8be', '#9bb9b4', '#a9c6b9'];
  for (let i = 0; i < 32; i++) {
    for (let row = 0; row < 2; row++) {
      const x = (i - 15.5) * 0.0525;
      b.box('matte', glazes[(i * i + 3 * row + i) % glazes.length], [x, 1.099 + 0.322 * row, 0.023],
        [0.0505, 0.319, 0.013]);
    }
  }
  b.box('wood', walnut, [0, 1.846, 0.027], [1.684, 0.541, 0.053]);
  for (const x of [-0.825, -0.313, 0.313, 0.825]) {
    b.box('wood', walnut, [x, 1.838, 0.171], [0.031, 0.502, 0.338]);
  }
  b.box('wood', walnut, [0, 1.591, 0.171], [1.683, 0.036, 0.338]);
  b.box('metal', champagne, [0, 1.587, 0.342], [1.678, 0.009, 0.007]);
  b.box('lamp', light, [0, 1.568, 0.285], [1.659, 0.011, 0.022]);
  for (const x of [-0.569, 0.569]) linens(b, x, 1.609, 0.183, 4);
  // Rolled bath sheets face the passage, with their dark central fold visible in the end grain.
  for (const x of [-0.198, -0.066, 0.066, 0.198]) {
    for (let row = 0; row < 2; row++) {
      const y = 1.674 + 0.129 * row;
      const towel = row ? ivory : '#b8c7bb';
      b.drum('fabric', towel, [x, y, 0.183], [0.128, 0.245, 0.128], 1, [Math.PI / 2, 0, 0], 16);
      b.drum('fabric', '#aa977d', [x, y, 0.307], [0.074, 0.005, 0.074], 1, [Math.PI / 2, 0, 0], 16);
      b.drum('fabric', towel, [x, y, 0.312], [0.06, 0.006, 0.06], 1, [Math.PI / 2, 0, 0], 16);
    }
  }
  b.box('lamp', light, [0, 2.071, 0.294], [1.649, 0.012, 0.018]);
  b.box('matte', petrol, [0, 2.37, 0.156], [1.682, 0.585, 0.309]);
  for (let i = -1; i <= 1; i++) {
    const x = i * 0.558;
    b.box('matte', peacock, [x, 2.373, 0.33], [0.552, 0.562, 0.039]);
    for (let rib = -8; rib <= 8; rib++) {
      b.box('matte', petrol, [x + rib * 0.031, 2.373, 0.351], [0.01, 0.515, 0.007]);
    }
    b.box('metal', champagne, [x, 2.097, 0.354], [0.55, 0.01, 0.022]);
  }
}

/** Build the two runs against the north wall with clear floor between the kitchen and service door. */
export function addLaundryAtelier(b: InteriorBuilder) {
  tower(b);
  b.local(15.63, -16.062, 0, () => {
    baseUnits(b);
    worktop(b);
    if (!b.cutaway) linenWall(b);
  });
  b.box('rug', petrol, [15.609, 0.016, -14.991], [1.53, 0.007, 0.559]);
  b.box('rug', '#aabcb5', [15.609, 0.021, -14.991], [1.493, 0.003, 0.522]);
  for (const side of [-1, 1]) for (const gap of [0.657, 0.678]) {
    b.box('rug', ivory, [15.609 + side * gap, 0.023, -14.991], [0.012, 0.002, 0.522]);
  }
}
