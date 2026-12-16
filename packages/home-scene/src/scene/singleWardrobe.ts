import type { GuestFinish } from './guestFinishes';
import { hangingGarment } from './hangingGarment';
import type { InteriorBuilder } from './interiorBuilder';

const walnut = '#694638';

/** Folded towels and labelled linen cases sit behind the shelf edge, facing each cupboard's own doorway. */
export function shelfContents(b: InteriorBuilder, finish: GuestFinish, x: number, y: number, towels: boolean) {
  if (towels) {
    for (let i = 0; i < 3; i++) {
      b.box('fabric', i === 1 ? finish.soft : finish.ivory, [x, y + 0.038 + i * 0.076, 0.018],
        [0.299 - i * 0.009, 0.076, 0.326], 0.023);
    }
    return;
  }
  b.box('fabric', finish.accent, [x, y + 0.102, 0.024], [0.301, 0.204, 0.317], 0.013);
  b.box('fabric', finish.mid, [x, y + 0.191, 0.024], [0.313, 0.032, 0.33]);
  b.box('metal', finish.bronze, [x, y + 0.128, 0.185], [0.092, 0.032, 0.008]);
}

/** The 1.16 m guest wardrobe faces local +Z so the rail and shelves are visible from the doorway. */
export function guestWardrobe(b: InteriorBuilder, finish: GuestFinish) {
  const top = b.cutaway ? 0.746 : 2.125;
  b.box('wood', walnut, [0, top / 2, -0.263], [1.16, top, 0.026]);
  b.box('wood', walnut, [0, 0.197, 0], [1.16, 0.37, 0.51]);
  for (const x of [-0.29, 0.29]) {
    b.box('wood', finish.wood, [x, 0.206, 0.265], [0.571, 0.325, 0.022]);
    b.box('metal', finish.bronze, [x, 0.315, 0.283], [0.217, 0.014, 0.014]);
  }
  b.box('wood', finish.wood, [0, 0.396, 0.014], [1.16, 0.028, 0.523]);
  const sideTop = b.cutaway ? top : top - 0.032;
  for (const x of [-0.566, -0.177, 0.566]) {
    b.box('wood', finish.wood, [x, (sideTop + 0.41) / 2, 0.012], [0.028, sideTop - 0.41, 0.521]);
  }
  shelfContents(b, finish, -0.3715, 0.41, true);
  if (b.cutaway) return;
  for (const y of [0.82, 1.23, 1.64]) {
    b.box('wood', finish.wood, [-0.3715, y - 0.014, 0.012], [0.361, 0.028, 0.521]);
    shelfContents(b, finish, -0.3715, y, y === 1.23);
  }
  b.box('wood', finish.wood, [0, 2.109, 0.012], [1.16, 0.032, 0.521]);
  b.rod('metal', finish.bronze, [-0.163, 2.025, 0.01], [0.552, 2.025, 0.01], 0.014, 12);
  const clothes = [finish.ivory, '#e1c7a7', finish.soft, finish.mid, finish.accent];
  clothes.forEach((colour, i) => hangingGarment(b, -0.073 + i * 0.135, 0.01, colour, i % 2 ? 0.93 : 0.756));
}

/** Recess the shelves against the bath wall and center a linen stack in each half of the clear span. */
export function linenCupboard(b: InteriorBuilder, finish: GuestFinish, width = 0.86) {
  const top = b.cutaway ? 0.746 : 2.125;
  const side = width / 2 - 0.014;
  const span = width - 0.056;
  b.box('wood', walnut, [0, top / 2, -0.226], [width, top, 0.026]);
  for (const x of [-side, side]) {
    b.box('wood', finish.wood, [x, top / 2, 0.01], [0.028, top, 0.444]);
  }
  const levels = b.cutaway ? 2 : 5;
  for (let i = 0; i < levels; i++) {
    const y = 0.118 + i * 0.394;
    b.box('wood', finish.wood, [0, y - 0.014, 0.01], [span, 0.028, 0.442]);
    shelfContents(b, finish, -span / 4, y, i % 2 === 0);
    shelfContents(b, finish, span / 4, y, i % 2 !== 0);
  }
  if (!b.cutaway) b.box('wood', finish.wood, [0, 2.109, 0.01], [span, 0.032, 0.442]);
}
