import type { GuestFinish } from './guestFinishes';
import { hangingGarment } from './hangingGarment';
import type { InteriorBuilder } from './interiorBuilder';
import { shelfContents } from './singleWardrobe';

const walnut = '#83563e';

/**
 * D08 and D12 have the same folding front. Centre the drawers and rail on the doors,
 * while the backboard follows the full recess, including the wall returns at each end.
 */
export function bifoldWardrobe(b: InteriorBuilder, finish: GuestFinish, width: number, offset: number) {
  const top = b.cutaway ? 0.748 : 2.16;
  b.box('wood', finish.wood, [offset, top / 2, -0.258], [width, top, 0.037]);
  b.box('wood', finish.wood, [offset, 0.207, -0.008], [width, 0.39, 0.474]);
  for (const x of [-0.405, 0.405]) {
    b.box('wood', walnut, [x, 0.214, 0.233], [0.799, 0.342, 0.024]);
    b.box('metal', finish.bronze, [x, 0.332, 0.252], [0.259, 0.013, 0.013]);
  }
  b.box('wood', walnut, [offset, 0.416, -0.003], [width, 0.028, 0.478]);
  const sideTop = b.cutaway ? top : top - 0.034;
  for (const x of [-0.886, -0.504, 0.504, 0.886]) {
    b.box('wood', walnut, [x, (sideTop + 0.43) / 2, -0.003], [0.028, sideTop - 0.43, 0.471]);
  }
  for (const x of [-0.695, 0.695]) {
    for (const [i, y] of (b.cutaway ? [0.43] : [0.43, 0.84, 1.25, 1.66]).entries()) {
      if (i > 0) b.box('wood', walnut, [x, y - 0.013, -0.003], [0.354, 0.026, 0.467]);
      shelfContents(b, finish, x, y, (i % 2 === 0) === (x < 0));
    }
  }
  if (b.cutaway) return;
  b.box('wood', walnut, [offset, top - 0.017, -0.003], [width, 0.034, 0.48]);
  b.rod('metal', finish.bronze, [-0.49, 2.025, 0], [0.49, 2.025, 0], 0.014, 12);
  const clothes = [finish.ivory, '#c2ac99', finish.soft, finish.mid, finish.accent, '#534449', '#2f282d'];
  clothes.forEach((colour, i) => hangingGarment(b, -0.392 + i * 0.13, 0, colour, [0.73, 0.89, 0.82][i % 3]));
}
