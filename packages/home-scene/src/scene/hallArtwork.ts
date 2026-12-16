import { Shape, ShapeGeometry } from 'three';
import type { InteriorBuilder, Point } from './interiorBuilder';

const bronze = '#c79558';
const glint = '#e2bb80';
const linen = '#e4ceb0';
const green = '#224841';
const clay = '#ae5138';
const face: Point = [Math.PI / 2, 0, 0];

/** A floated bronze frame and fabric reveal keep the folds of the wall relief readable in low light. */
function frame(b: InteriorBuilder, width: number, height: number, tint: string) {
  b.box('wood', '#38261f', [0, 1.517, 0.015], [width, height, 0.03]);
  b.box('metal', bronze, [0, 1.517, 0.032], [width - 0.011, height - 0.011, 0.011]);
  b.box('fabric', tint, [0, 1.517, 0.039], [width - 0.041, height - 0.041, 0.006]);
}

/** Fold tapered palm leaves around a raised midrib, with each leaf turned a little differently. */
function palmRelief(b: InteriorBuilder) {
  frame(b, 1.126, 1.527, green);
  const rise = 1.299;
  b.drum('metal', '#bc8e56', [0.279, 1.929, 0.046], [0.287, 0.005, 0.287], 1, face, 40);
  for (let i = -9; i <= 9; i++) {
    const a = i * 0.146;
    const length = 0.862 - 0.391 * Math.pow(Math.abs(i) / 9, 1.22) + 0.023 * Math.sin(i * 6.85);
    const sin = Math.sin(a), cos = Math.cos(a);
    for (const sign of [-1, 1]) {
      const blade = new Shape();
      blade.moveTo(0, 0.018);
      blade.quadraticCurveTo(0.059 * sign, length * 0.57, 0.045 * sign, length * 0.72);
      blade.lineTo(0, length);
      blade.closePath();
      const geometry = new ShapeGeometry(blade, 5);
      geometry.rotateY(sign * 0.337).rotateZ(-a).translate(0, rise, 0.079 - Math.abs(i) * 0.0008);
      b.mesh('matte', sign > 0 ? '#c2aa7d' : linen, geometry);
    }
    b.rod('metal', glint, [0, rise, 0.08], [sin * length, rise + cos * length, 0.08 - Math.abs(i) * 0.0008], 0.003, 5);
  }
  b.tube('metal', glint, [[-0.113, 0.811, 0.06], [-0.006, 1.075, 0.063], [0, rise, 0.08]], 0.011);
  b.drum('metal', bronze, [0, rise, 0.084], [0.062, 0.014, 0.062], 1, face);
}

/** A turned walnut medallion captures a sun and the changing widths of its reflection in brass. */
function sunset(b: InteriorBuilder) {
  const y = 1.579;
  for (const [diameter, z, tint, finish] of [
    [1.117, 0.015, '#573124', 'wood'], [1.075, 0.031, bronze, 'metal'], [1.038, 0.046, green, 'matte'],
  ] as const) {
    b.drum(finish, tint, [0, y, z], [diameter, 0.022, diameter], 1, face, 64);
  }
  b.drum('matte', clay, [-0.068, y + 0.094, 0.062], [0.615, 0.007, 0.615], 1, face, 56);
  b.drum('metal', glint, [-0.068, y + 0.094, 0.07], [0.514, 0.008, 0.514], 1, face, 56);
  const water = new Shape();
  water.absarc(0, y, 0.497, Math.PI, Math.PI * 2, false);
  water.closePath();
  b.mesh('matte', '#18332e', new ShapeGeometry(water, 30).translate(0, 0, 0.078));
  for (let i = 0; i < 12; i++) {
    const width = (1 - i / 13) * (0.494 + 0.148 * Math.cos(i * 3.8));
    const x = -0.07 + 0.044 * Math.sin(i * 4.21);
    b.box('metal', i % 3 ? glint : bronze, [x, y - 0.021 - 0.037 * i, 0.083], [width, 0.016, 0.007]);
  }
}

/** Three linked arches fit the shallow north passage, leaving room to pass beneath the picture light. */
function arcade(b: InteriorBuilder) {
  frame(b, 1.272, 1.233, linen);
  for (const [x, y, r, tint] of [[-0.304, 1.64, 0.267, clay], [0.023, 1.38, 0.252, green],
    [0.359, 1.535, 0.199, '#b68e59']] as const) {
    const arch = new Shape();
    arch.moveTo(x - r, 0.981);
    arch.lineTo(x - r, y);
    arch.absarc(x, y, r, Math.PI, 0, true);
    arch.lineTo(x + r, 0.981);
    arch.closePath();
    b.mesh('matte', tint, new ShapeGeometry(arch, 18).translate(0, 0, 0.05 + x * 0.009));
  }
  for (let i = 0; i < 7; i++) {
    const r = 0.096 + 0.033 * i;
    const curve: Point[] = [[-r, 0.99, 0.062]];
    for (let j = 0; j <= 14; j++) {
      curve.push([-r * Math.cos(Math.PI * j / 14), 1.39 + r * Math.sin(Math.PI * j / 14), 0.062]);
    }
    curve.push([r, 0.99, 0.062]);
    b.tube('metal', glint, curve, 0.004);
  }
  b.drum('metal', glint, [0.201, 1.897, 0.061], [0.241, 0.007, 0.241], 1, face, 40);
}

/** Mount each artwork on its own backing surface, never through a moving door or cupboard. */
export function galleryArt(b: InteriorBuilder, piece: 'sunset' | 'palm' | 'arcade') {
  if (piece === 'sunset') sunset(b);
  else if (piece === 'palm') palmRelief(b);
  else arcade(b);
}
