import type { InteriorBuilder, Point } from './interiorBuilder';

const teak = '#985836';
const brass = '#c89b5e';
const rope = '#c88c54';
const sea = '#225758';
const flax = '#eee0c9';

/** Sweep the curved bolster and laced back around a low brass swivel base. Local +Z faces the table. */
export function caneChair(b: InteriorBuilder, seat: string, pillow: string) {
  const sides = b.cutaway ? 12 : 24;
  b.drum('metal', '#40342e', [0, 0.043, 0], [0.487, 0.046, 0.487], 0.95, 0, sides);
  b.drum('wood', teak, [0, 0.178, 0], [0.455, 0.233, 0.455], 1.43, 0, sides);
  b.drum('metal', brass, [0, 0.287, 0], [0.66, 0.018, 0.66], 1, 0, sides);
  b.drum('wood', teak, [0, 0.318, 0], [0.714, 0.053, 0.714], 1.03, 0, sides);
  b.lathe('fabric', seat, [0, 0.343, 0.015],
    [[0, 0], [0.311, 0], [0.338, 0.026], [0.34, 0.076], [0.323, 0.106], [0.27, 0.116], [0, 0.123]], sides);
  /** Raise the woven shell at the back and lower its two ends to elbow height. */
  function rim(i: number, upper: boolean): Point {
    const a = (i / sides - 0.5) * 3.99;
    const radius = upper ? 0.409 : 0.355;
    return [radius * Math.sin(a), upper ? 0.691 + 0.138 * Math.cos(a) : 0.327, -radius * Math.cos(a)];
  }
  for (let i = 0; i <= sides; i++) {
    const low = rim(i, false), high = rim(i, true);
    const end = i === 0 || i === sides;
    b.rod('wood', end ? teak : rope, low, high, end ? 0.022 : 0.01, 5);
    if (i === sides) break;
    const next = rim(i + 1, true);
    b.rod('wood', teak, high, next, 0.023, 7);
    if (!b.cutaway) b.rod('wood', '#dfa86a', low, next, 0.007, 5);
  }
  b.box('fabric', pillow, [0, 0.601, -0.212], [0.519, 0.359, 0.158], 0.063, [-0.225, 0, 0]);
  if (!b.cutaway) {
    b.box('fabric', flax, [0.005, 0.526, -0.097], [0.393, 0.166, 0.123], 0.057, [-0.24, 0, 0.04]);
  }
}

/** A teak raft carries the long sofa and the smaller, deeper daybed at the opposite balcony. */
export function terraceSofa(b: InteriorBuilder, daybed = false) {
  const count = daybed ? 2 : 3, width = daybed ? 1.578 : 2.379;
  const depth = daybed ? 1.022 : 0.86;
  const seat = (width - 0.176) / count;
  const back = -depth / 2;
  for (const side of [-1, 1]) {
    const x = side * (width / 2 - 0.108);
    b.box('wood', '#5a3929', [x, 0.103, 0], [0.09, 0.17, depth - 0.145]);
    b.box('metal', brass, [x, 0.032, 0], [0.094, 0.022, depth - 0.142]);
    const end = side * (width / 2 - 0.047);
    for (const z of [back + 0.048, depth / 2 - 0.071]) {
      b.box('wood', teak, [end, 0.435, z], [0.071, 0.429, 0.069], 0.013);
    }
    b.box('wood', '#ad6d42', [end, 0.65, 0], [0.094, 0.06, depth], 0.018);
    const cords = b.cutaway ? 7 : 15;
    for (let i = 1; i <= cords; i++) {
      const z = (i / (cords + 1) - 0.5) * (depth - 0.13);
      b.rod('wood', rope, [end, 0.235, z - 0.017], [end, 0.63, z + 0.017], 0.01, 5);
    }
  }
  b.box('wood', teak, [0, 0.208, 0], [width, 0.083, depth], 0.02);
  b.box('wood', teak, [0, 0.549, back + 0.041], [width - 0.116, 0.603, 0.067], 0.016);
  if (!b.cutaway) {
    for (let i = 0; i < count * 11; i++) {
      const x = (i + 0.5) * seat / 11 - seat * count / 2;
      b.box('wood', rope, [x, 0.553, back - 0.002], [0.034, 0.572, 0.023]);
    }
  }
  for (let i = 0; i < count; i++) {
    const x = (i - (count - 1) / 2) * seat;
    b.box('fabric', flax, [x, 0.342, 0.032], [seat - 0.005, 0.194, depth - 0.071], 0.067);
    b.box('fabric', daybed ? sea : '#e1d0b8', [x, 0.664, back + 0.195],
      [seat - 0.009, 0.521, 0.207], 0.076, [-0.178, 0, 0]);
    if (!b.cutaway) {
      b.box('fabric', '#cda87e', [x, 0.343, depth / 2 - 0.003], [seat - 0.12, 0.009, 0.005]);
    }
  }
  for (const side of [-1, 1]) {
    const x = side * (width / 2 - 0.299);
    b.box('fabric', daybed ? flax : side < 0 ? sea : '#ba5e3d', [x, 0.613, back + 0.411],
      [0.397, 0.4, 0.19], 0.081, [-0.24, side * -0.35, side * 0.135]);
  }
  if (daybed) {
    // A linen throw wraps over the cantilevered end beneath the contrast piping.
    b.box('fabric', '#cc7747', [0.245, 0.443, 0.22], [0.344, 0.015, 0.595]);
    b.box('fabric', '#cc7747', [0.245, 0.316, depth / 2 + 0.003], [0.344, 0.269, 0.014]);
    for (const y of [0.225, 0.243]) {
      b.box('fabric', flax, [0.245, y, depth / 2 + 0.012], [0.344, 0.009, 0.007]);
    }
  }
}
