import { Mesh, type Object3D } from 'three';
import { guestFinish } from './guestFinishes';
import { hangingGarment } from './hangingGarment';
import { InteriorBuilder } from './interiorBuilder';
import { addSoutheastPartitions, alignSoutheastWalls } from './southeastWalls';

const finish = guestFinish['bedroom-4'];
const walnut = '#83563e';

/** Folded linen and leather cases distinguish the two shelf bays even at the plan cut. */
function fillShelf(b: InteriorBuilder, x: number, y: number, linen: boolean) {
  if (linen) {
    for (let i = 0; i < 3; i++) {
      b.box('fabric', i === 1 ? finish.soft : finish.ivory, [x, y + 0.035 + i * 0.071, -6.63],
        [0.272 - i * 0.009, 0.07, 0.357], 0.019);
    }
    return;
  }
  b.box('fabric', finish.accent, [x, y + 0.093, -6.634], [0.29, 0.186, 0.358], 0.012);
  b.box('fabric', finish.mid, [x, y + 0.18, -6.634], [0.296, 0.029, 0.366]);
  b.box('metal', finish.bronze, [x, y + 0.109, -6.451], [0.084, 0.028, 0.009]);
}

/** D12 is the wardrobe front. Keep all shelves behind its folding leaves and expose only low joinery in plan. */
function bedroomWardrobe(b: InteriorBuilder) {
  const top = b.cutaway ? 0.748 : 2.16;
  b.box('wood', finish.floor, [13.026, 0.006, -6.572], [2.898, 0.012, 0.696]);
  b.box('wood', finish.wood, [13.026, top / 2, -6.9], [2.892, top, 0.037]);
  b.box('wood', finish.wood, [13.026, 0.207, -6.65], [2.892, 0.39, 0.474]);
  for (const x of [12.495, 13.305]) {
    b.box('wood', walnut, [x, 0.214, -6.409], [0.799, 0.342, 0.024]);
    b.box('metal', finish.bronze, [x, 0.332, -6.39], [0.259, 0.013, 0.013]);
  }
  b.box('wood', walnut, [13.026, 0.416, -6.645], [2.89, 0.028, 0.478]);
  for (const x of [12.014, 12.396, 13.404, 13.786]) {
    b.box('wood', walnut, [x, (top + 0.43) / 2, -6.645], [0.028, top - 0.43, 0.471]);
  }
  for (const x of [12.205, 13.595]) {
    for (const [i, y] of (b.cutaway ? [0.43] : [0.43, 0.84, 1.25, 1.66]).entries()) {
      if (i > 0) b.box('wood', walnut, [x, y - 0.013, -6.645], [0.354, 0.026, 0.467]);
      fillShelf(b, x, y, (i % 2 === 0) === (x < 12.9));
    }
  }
  if (b.cutaway) return;
  b.box('wood', walnut, [13.026, 2.104, -6.645], [2.892, 0.034, 0.48]);
  b.rod('metal', finish.bronze, [12.41, 2.025, -6.642], [13.39, 2.025, -6.642], 0.014, 12);
  const clothes = [finish.ivory, '#c2ac99', finish.soft, finish.mid, finish.accent, '#534449', '#2f282d'];
  clothes.forEach((colour, i) => hangingGarment(b, 12.508 + i * 0.13, -6.642, colour, [0.73, 0.89, 0.82][i % 3]));
}

/** The small west cupboard faces dining. Its shelves stop short of the D09 latch and frame. */
function diningStore(b: InteriorBuilder) {
  const height = b.cutaway ? 0.743 : 2.11;
  b.box('matte', '#cbbba5', [10.888, 0.006, -6.724], [1.072, 0.012, 0.696]);
  b.box('wood', walnut, [10.888, height / 2, -6.396], [1.068, height, 0.036]);
  for (const y of b.cutaway ? [0.124, 0.52] : [0.124, 0.52, 0.916, 1.312, 1.708, 2.104]) {
    b.box('wood', walnut, [10.888, y, -6.615], [1.065, 0.03, 0.409]);
    if (y > 2) continue;
    for (const x of [10.698, 11.078]) {
      // The waist-height shelves hold crockery. Keep the heavier cases below.
      if (y >= 0.9 && y < 1.5) {
        const diameter = x < 10.9 ? 0.306 : 0.241;
        for (let i = 0; i < 5; i++) {
          b.drum('matte', '#efe7d9', [x, y + 0.034 + i * 0.028, -6.637], [diameter, 0.038, diameter], 0.78, 0, 20);
        }
        continue;
      }
      b.box('fabric', x < 10.9 ? '#ab896b' : '#dbcab1', [x, y + 0.12, -6.638], [0.335, 0.21, 0.326], 0.012);
      b.box('wood', '#584433', [x, y + 0.153, -6.801], [0.093, 0.024, 0.005]);
    }
  }
}

/** Fit the recesses only on a shared floor. All generated meshes and cloned walls follow interior disposal. */
export function fitSoutheastStorage(model: Object3D, cutaway: boolean, showCabinets: boolean) {
  const b = new InteriorBuilder(cutaway);
  if (!cutaway) {
    // Plan walls have their own tinted clone and corner pass in finishPlanWalls.
    const wall = model.getObjectByName('ground--ivory');
    if (wall instanceof Mesh) {
      wall.geometry = wall.geometry.clone();
      wall.userData.interiorCut = true;
      alignSoutheastWalls(wall.geometry);
    }
    addSoutheastPartitions(b);
  }
  if (showCabinets) {
    bedroomWardrobe(b);
    diningStore(b);
  }
  if (cutaway) {
    // Section the cabinet next to D15 at the same height, keeping its full-size immersive original.
    b.box('wood', walnut, [9.05, 0.384, -2.49], [0.4, 0.728, 0.9]);
    for (const z of [-2.71, -2.27]) {
      b.box('wood', finish.wood, [8.835, 0.384, z], [0.03, 0.69, 0.428]);
      b.box('metal', finish.bronze, [8.814, 0.48, z], [0.012, 0.015, 0.147]);
    }
  }
  return b.build('southeast-storage');
}
