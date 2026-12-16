import { guestFinish } from './guestFinishes';
import { InteriorBuilder } from './interiorBuilder';
import { WALL_IVORY } from './interiorMaterials';
import { guestWardrobe, linenCupboard } from './singleWardrobe';

const finish = guestFinish['bedroom-5'];

/** The two original tall cabinets sit outside the individual room grants. */
export const upperStorageFootprint = [7.71, 10.33, -3.18, -2.07] as const;

/** Fit the guest closet and separate landing cupboard. The parent supplies the upper floor elevation. */
export function fitUpperStorage(cutaway: boolean) {
  const b = new InteriorBuilder(cutaway);
  // Match the average Ivory wall texture. The floor cut fills the outer quarters via planCorners.
  if (!cutaway) {
    for (const [x, z] of [[7.641, -4.534], [10.528, -3.315]]) {
      b.box('matte', WALL_IVORY, [x, 1.2966, z], [0.076, 2.5932, 0.076]);
    }
  }
  // Carry the floor through D22, D23 and D24 to the bathroom, wardrobe and landing respectively.
  b.box('wood', finish.floor, [8.523, 0.006, -2.595], [1.688, 0.012, 1.212]);
  b.box('matte', finish.ivory, [7.603, 0.006, -1.414], [0.194, 0.012, 0.846]);
  b.box('wood', finish.floor, [7.5925, 0.006, -2.34], [0.173, 0.012, 0.706]);
  b.box('wood', finish.floor, [7.5925, 0.006, -3.765], [0.173, 0.012, 0.851]);
  b.box('matte', '#c7b29c', [9.966, 0.006, -2.595], [0.894, 0.012, 1.212]);
  b.box('matte', '#c7b29c', [9.979, 0.006, -3.277], [0.762, 0.012, 0.152]);
  b.local(9.07, -2.595, -Math.PI / 2, () => guestWardrobe(b, finish));
  b.local(9.966, -2.249, Math.PI, () => linenCupboard(b, finish));
  return b.build('upper-storage');
}
