import type { BufferGeometry } from 'three';
import { guestFinish } from './guestFinishes';
import { hangingGarment } from './hangingGarment';
import type { HouseTrim } from './houseTrim';
import type { InteriorBuilder } from './interiorBuilder';
import { WALL_IVORY } from './interiorMaterials';
import { PLAN_DOOR_HEIGHT, PLAN_WALL_HEIGHT } from './planSection';
import { DOOR_SURFACES } from './roomDoorGeometry';
import { linenCupboard, shelfContents } from './singleWardrobe';

const finish = guestFinish['bedroom-1'];
const ceiling = 2.7964;
const doorHead = 2.032;
const linenCentre = 6.4205;

/** Extend the two closet returns on a cloned export, moving the 5 mm bevels with their end faces. */
export function alignBedroomOneWalls(geometry: BufferGeometry) {
  const positions = geometry.getAttribute('position');
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i), z = positions.getZ(i);
    if (Math.abs(z + 12.78) > 0.006) continue;
    // The bedroom return ends at the D02 rough opening. The divider meets the hall face.
    if (Math.abs(x - 3.956) < 0.077) positions.setZ(i, z + 0.1995);
    if (Math.abs(x - 5.98) < 0.077) positions.setZ(i, z + 0.076);
  }
}

/** Use the existing limestone batch on the facade and plaster on the cutaway. */
export function addBedroomOnePorchInfill(b: InteriorBuilder | HouseTrim) {
  const plan = 'cutaway' in b && b.cutaway;
  const infill = plan ? PLAN_WALL_HEIGHT : doorHead;
  const centre: [number, number, number] = [3.32, infill / 2, -11.568];
  const size: [number, number, number] = [0.813, infill, 0.152];
  if ('block' in b) b.block('stone', WALL_IVORY, centre, size);
  else b.box('matte', plan ? '#ffffff' : WALL_IVORY, centre, size);
}

/** A101 puts D02 at the end of the hall. The hall cupboard stays outside the private bedroom. */
export function addBedroomOnePartitions(b: InteriorBuilder, isolatedBedroom = false, hasFacade = false) {
  const height = b.cutaway ? PLAN_WALL_HEIGHT : ceiling;
  const plaster = b.cutaway ? '#ffffff' : WALL_IVORY;
  if (!hasFacade) addBedroomOnePorchInfill(b);
  if (isolatedBedroom) return;

  // The walk-in closet has a continuous hall wall. Only the separate linen store faces the hall.
  b.box('matte', plaster, [4.968, height / 2, -12.78], [1.872, height, 0.152]);
  if (!b.cutaway) {
    b.box('matte', plaster, [linenCentre, (height + doorHead) / 2, -12.78], [0.729, height - doorHead, 0.152]);
    // The cutaway already fills this outer quarter of the bathroom corner in planCorners.
    b.box('matte', plaster, [6.823, height / 2, -12.742], [0.076, height, 0.076]);
  }
}

/** D05 is an architectural linen door. Keep the fixed panel independent of the bedroom controls. */
export function addLinenDoor(b: InteriorBuilder) {
  const height = b.cutaway ? PLAN_DOOR_HEIGHT : 1.992;
  const y = 0.02 + height / 2;
  const { edge, face, metal, frame } = DOOR_SURFACES;
  b.local(linenCentre, -12.78, 0, () => {
    for (const side of [-1, 1]) {
      b.box('wood', frame.color, [side * 0.3475, y, 0], [0.034, height + 0.02, 0.16]);
    }
    b.box('wood', edge.color, [0, y, 0], [0.649, height, 0.044]);
    b.box('wood', face.color, [0, y, 0.024], [0.604, height - 0.07, 0.006]);
    if (b.cutaway) return;
    b.box('wood', frame.color, [0, 2.022, 0], [0.729, 0.02, 0.16]);
    b.box('metal', metal.color, [0.25, 0.976, 0.04], [0.032, 0.12, 0.026]);
    b.box('metal', metal.color, [0.215, 0.991, 0.06], [0.1, 0.016, 0.018]);
  });
}

/** Turn the hanging rail toward D04 and preserve a clear aisle between the door and the drawers. */
function closet(b: InteriorBuilder) {
  const height = b.cutaway ? 0.746 : 2.15;
  b.local(5.904, -13.625, -Math.PI / 2, () => {
    b.box('wood', finish.wood, [0, height / 2, 0.017], [1.506, height, 0.03]);
    b.box('wood', finish.wood, [0, 0.221, 0.28], [1.504, 0.418, 0.502]);
    for (const x of [-0.501, 0, 0.501]) {
      b.box('wood', finish.floor, [x, 0.225, 0.54], [0.493, 0.348, 0.021]);
      b.box('metal', finish.bronze, [x, 0.325, 0.559], [0.15, 0.012, 0.018]);
    }
    for (const x of [-0.74, -0.25, 0.74]) {
      b.box('wood', finish.wood, [x, (height + 0.43) / 2, 0.291], [0.027, height - 0.43, 0.52]);
    }
    b.local(0, 0.292, 0, () => shelfContents(b, finish, -0.495, 0.43, true));
    if (b.cutaway) return;
    for (const y of [0.84, 1.25, 1.66]) {
      b.box('wood', finish.floor, [-0.495, y - 0.013, 0.29], [0.463, 0.026, 0.513]);
      b.local(0, 0.292, 0, () => shelfContents(b, finish, -0.495, y, true));
    }
    b.box('wood', finish.floor, [0, 2.164, 0.28], [1.51, 0.028, 0.56]);
    b.rod('metal', finish.bronze, [-0.237, 2.025, 0.294], [0.727, 2.025, 0.294], 0.014, 12);
    const fabrics = [finish.ivory, '#cfc3b1', finish.clay, finish.soft, finish.mid, finish.accent, '#222c3b'];
    fabrics.forEach((tint, i) => hangingGarment(b, -0.15 + 0.13 * i, 0.294, tint, [0.76, 0.89, 0.81][i % 3]));
  });
}

/** Furnish the two distinct recesses only on the shared model, with nothing crossing into the passage. */
export function addBedroomOneStorage(b: InteriorBuilder) {
  b.box('parquet', finish.floor, [4.968, 0.006, -13.625], [1.872, 0.012, 1.538]);
  b.box('parquet', finish.floor, [3.956, 0.006, -13.36], [0.152, 0.012, 0.813]);
  b.box('parquet', finish.floor, [3.918, 0.006, -12.174], [0.076, 0.012, 0.813]);
  b.box('matte', '#d4c5ae', [linenCentre, 0.006, -13.549], [0.729, 0.012, 1.69]);
  closet(b);
  b.local(linenCentre, -14.15, 0, () => linenCupboard(b, finish, 0.725));
}
