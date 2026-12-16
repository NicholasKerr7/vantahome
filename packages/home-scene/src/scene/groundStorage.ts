import { Mesh, type Object3D } from 'three';
import { bifoldWardrobe } from './bifoldWardrobe';
import { addGroundPartitions, alignGroundWalls } from './groundPartitions';
import { guestFinish } from './guestFinishes';
import { passageFloor } from './hallGalleries';
import { HOUSE_DETAIL } from './houseExterior';
import { InteriorBuilder } from './interiorBuilder';
import { addLinenDoor, addBedroomOneStorage } from './bedroomOneStorage';
import { guestWardrobe, linenCupboard } from './singleWardrobe';

const walnut = '#83563e';

/** Replacement footprints in metres, kept separate from the rooms' device placement limits. */
export const closetFootprints = {
  'bedroom-1': [4.1, 5.78, -14.29, -13.78],
  'bedroom-2': [10.62, 12.3, -11.09, -10.59],
  'bedroom-3': [8.76, 9.26, -2.95, -2.03],
  'bedroom-4': [11.74, 14.06, -6.91, -6.41],
} as const;

/** The small east cupboard faces dining. Its shelves stop short of the D09 latch and frame. */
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

/** D15 and D17 are side by side but open from different rooms on opposite sides of the partition. */
function northStorage(b: InteriorBuilder, rooms: ReadonlySet<string>) {
  const finish = guestFinish['bedroom-3'];
  if (rooms.has('bedroom-3')) {
    b.box('parquet', finish.floor, [8.4425, 0.006, -2.4895], [1.663, 0.012, 1.169]);
    b.box('parquet', finish.floor, [7.535, 0.006, -2.37], [0.152, 0.012, 0.813]);
    b.local(8.98, -2.4895, -Math.PI / 2, () => guestWardrobe(b, finish));
  }
  if (rooms.has('living') || rooms.has('bedroom-3') || rooms.has('bedroom-4')) {
    b.box('matte', '#c7b29c', [9.813, 0.006, -2.4895], [0.774, 0.012, 1.169]);
    b.box('matte', '#c7b29c', [9.635, 0.006, -3.15], [0.8, 0.012, 0.152]);
    b.local(9.813, -2.149, Math.PI, () => linenCupboard(b, finish, 0.745));
  }
}

/** Fit the shared shell once and batch the visible cabinets by finish. Never run on isolated grants. */
export function fitGroundStorage(model: Object3D, cutaway: boolean, rooms: ReadonlySet<string>) {
  const b = new InteriorBuilder(cutaway);
  if (!cutaway) {
    // Plan walls have their own tinted copy and corner pass in finishPlanWalls.
    const wall = model.getObjectByName('ground--ivory');
    if (wall instanceof Mesh) {
      wall.geometry = wall.geometry.clone();
      wall.userData.interiorCut = true;
      alignGroundWalls(wall.geometry);
    }
    addGroundPartitions(b, '', Boolean(model.getObjectByName(HOUSE_DETAIL)));
  }
  // The plan and living gallery already have both floor runs. A suite loads only its end.
  if (!cutaway && !rooms.has('living')) {
    if (rooms.has('bedroom-1') || rooms.has('bedroom-2')) passageFloor(b, 'south');
    if (rooms.has('bedroom-3') || rooms.has('bedroom-4')) passageFloor(b, 'north');
  }
  addLinenDoor(b);
  if (rooms.has('bedroom-1')) addBedroomOneStorage(b);
  if (rooms.has('bedroom-2')) {
    const finish = guestFinish['bedroom-2'];
    b.box('parquet', finish.floor, [8.728, 0.006, -12.174], [0.076, 0.012, 0.813]);
    b.box('parquet', finish.floor, [11.535, 0.006, -11.115], [2.078, 0.012, 1.058]);
    b.local(11.46, -10.865, Math.PI, () => bifoldWardrobe(b, finish, 2.066, -0.075));
  }
  if (rooms.has('bedroom-4')) {
    const finish = guestFinish['bedroom-4'];
    b.box('parquet', finish.floor, [13.026, 0.006, -6.572], [2.898, 0.012, 0.696]);
    b.local(12.9, -6.642, 0, () => bifoldWardrobe(b, finish, 2.892, 0.126));
  }
  if (rooms.has('dining')) diningStore(b);
  northStorage(b, rooms);
  return b.build('ground-storage');
}
