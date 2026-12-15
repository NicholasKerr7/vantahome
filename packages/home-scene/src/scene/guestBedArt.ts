import { Shape, ShapeGeometry } from 'three';
import type { GuestBedroomId, GuestFinish } from './guestFinishes';
import type { Finish, InteriorBuilder, Point } from './interiorBuilder';

const facing: Point = [Math.PI / 2, 0, 0];

/** Inlaid profiles share their room's ordinary finish batches, including the switched light circuit. */
function inlay(b: InteriorBuilder, shape: Shape, depth: number, finish: Finish, colour: string) {
  const mesh = new ShapeGeometry(shape, 16);
  mesh.translate(0, 0, depth);
  b.mesh(finish, colour, mesh);
}

/** Fill a circular recess on a vertical surface, with a fine bevel on the exposed edge. */
function medallion(b: InteriorBuilder, x: number, y: number, z: number, r: number, finish: Finish, colour: string) {
  b.drum(finish, colour, [x, y, z], [2 * r, 0.011, 2 * r], 0.988, facing, 40);
}

/** A nautical marquetry panel with two ivory sails and brass wave crests on midnight blue. */
function atlantic(b: InteriorBuilder, p: GuestFinish) {
  b.box('wood', p.wood, [0, 1.201, 0.028], [1.81, 2.374, 0.049]);
  b.box('lamp', p.ivory, [0, 1.817, 0.054], [1.726, 1.02, 0.012]);
  b.box('metal', p.bronze, [0, 1.817, 0.065], [1.692, 0.988, 0.018]);
  b.box('fabric', p.accent, [0, 1.817, 0.078], [1.666, 0.962, 0.015]);
  medallion(b, 0.204, 1.902, 0.092, 0.246, 'metal', p.bronze);
  const sail = new Shape();
  sail.moveTo(-0.071, 2.192);
  sail.quadraticCurveTo(-0.21, 1.975, -0.526, 1.669);
  sail.quadraticCurveTo(-0.28, 1.709, -0.066, 1.65);
  sail.closePath();
  inlay(b, sail, 0.101, 'matte', p.ivory);
  const jib = new Shape();
  jib.moveTo(-0.042, 2.123);
  jib.lineTo(0.214, 1.688);
  jib.lineTo(-0.041, 1.654);
  jib.closePath();
  inlay(b, jib, 0.102, 'matte', p.soft);
  b.rod('metal', p.bronze, [-0.055, 1.611, 0.103], [-0.055, 2.219, 0.103], 0.005, 5);
  for (let row = 0; row < 6; row++) {
    const wave: Point[] = [];
    for (let k = -4; k <= 4; k++) {
      wave.push([k * 0.205, 1.397 + row * 0.039 + 0.031 * Math.sin(k * 1.51 + row * 0.28), 0.102]);
    }
    b.tube('metal', row === 5 ? p.bronze : p.mid, wave, 0.006);
  }
}

/** Layer horseshoe arches in warm limewash below the air conditioner, with tall fluted wings. */
function sunset(b: InteriorBuilder, p: GuestFinish) {
  for (const side of [-1, 1]) {
    b.box('wood', p.wood, [side * 0.973, 1.243, 0.026], [0.849, 2.455, 0.046]);
    for (let i = 0; i < 16; i++) {
      b.box('wood', i % 3 ? p.wood : p.floor, [side * (0.58 + 0.052 * i), 1.242, 0.062], [0.034, 2.44, 0.033]);
    }
    b.box('lamp', p.ivory, [side * 1.365, 1.385, 0.085], [0.012, 1.982, 0.012]);
  }
  for (const [i, tint] of [p.bronze, p.accent, p.mid, p.soft, p.ivory].entries()) {
    const radius = 0.913 - [0, 0.021, 0.136, 0.25, 0.361][i];
    const arch = new Shape();
    arch.moveTo(-radius, 0.09);
    arch.lineTo(-radius, 1.077);
    arch.absarc(0, 1.077, radius, Math.PI, 0, true);
    arch.lineTo(radius, 0.09);
    arch.closePath();
    inlay(b, arch, 0.086 + i * 0.008, i === 0 ? 'metal' : 'matte', tint);
  }
  medallion(b, 0, 1.405, 0.127, 0.132, 'metal', p.bronze);
}

/** Knife-cut palm leaves and fine metallic midribs climb across a three-panel oak screen. */
function grove(b: InteriorBuilder, p: GuestFinish) {
  for (let i = -1; i <= 1; i++) {
    const h = i === 0 ? 1.002 : 0.826;
    b.box('metal', p.bronze, [i * 0.628, 1.807, 0.039], [0.61, h, 0.064], 0.015);
    b.box('fabric', i === 0 ? p.accent : p.mid, [i * 0.628, 1.807, 0.075], [0.58, h - 0.029, 0.017]);
    const stem = i * 0.628 - 0.078;
    const base = 1.807 - h / 2 + 0.052;
    const length = h - 0.116;
    b.tube('metal', p.bronze, [[stem, base, 0.093], [stem + 0.048, base + length * 0.45, 0.093],
      [stem + 0.169, base + length, 0.093]], 0.005);
    for (let k = 0; k < 8; k++) {
      const t = k / 10;
      const centre = stem + 0.102 * t + 0.063 * t * t;
      const y = base + t * length;
      const dx = (k % 2 ? 1 : -1) * (0.144 + 0.059 * Math.sin(k * 0.46));
      const dy = 0.161 + t * 0.028;
      const leaf = new Shape();
      leaf.moveTo(centre, y);
      leaf.quadraticCurveTo(centre + dx * 0.205, y + dy * 0.94, centre + dx, y + dy);
      leaf.quadraticCurveTo(centre + dx * 0.728, y + dy * 0.24, centre, y);
      inlay(b, leaf, 0.095 + k * 0.001, k % 3 ? 'metal' : 'matte', k % 3 ? p.bronze : p.soft);
    }
  }
  b.box('lamp', p.ivory, [0, 1.23, 0.073], [1.807, 0.021, 0.043]);
}

/** A scalloped Deco fan radiates from the backrest. Every edge stays behind the raised lamp ledge. */
function orchid(b: InteriorBuilder, p: GuestFinish) {
  b.box('wood', p.wood, [0, 1.222, 0.029], [1.84, 2.414, 0.05]);
  b.box('fabric', p.accent, [0, 1.241, 0.058], [1.775, 2.317, 0.027]);
  for (const side of [-1, 1]) {
    b.box('lamp', p.ivory, [side * 0.857, 1.61, 0.078], [0.013, 1.484, 0.009]);
  }
  const pivot = 1.192;
  for (let i = -5; i <= 5; i++) {
    const a = i * 0.214;
    const r = 1.052 - Math.abs(i) * 0.046;
    const tip = new Shape();
    tip.moveTo(0, pivot);
    tip.lineTo(Math.sin(a - 0.102) * r, pivot + Math.cos(a - 0.102) * r);
    tip.quadraticCurveTo(Math.sin(a) * (r + 0.173), pivot + Math.cos(a) * (r + 0.173),
      Math.sin(a + 0.102) * r, pivot + Math.cos(a + 0.102) * r);
    tip.closePath();
    inlay(b, tip, 0.082, 'fabric', i % 2 ? p.mid : p.clay);
    b.rod('metal', p.bronze, [0, pivot, 0.087], [Math.sin(a) * (r + 0.08), pivot + Math.cos(a) * (r + 0.08), 0.087], 0.006, 6);
  }
  medallion(b, 0, pivot, 0.101, 0.258, 'metal', p.bronze);
  medallion(b, 0, pivot, 0.114, 0.235, 'fabric', p.accent);
}

/** A pearl moon over lacquered lagoon ripples, with a concealed light ring and pale ash battens. */
function lagoon(b: InteriorBuilder, p: GuestFinish) {
  for (let i = -17; i <= 17; i++) {
    b.box('wood', i % 2 ? p.wood : p.floor, [0.051 * i, 1.221, 0.032], [0.047, 2.405, 0.045]);
  }
  medallion(b, 0, 1.759, 0.063, 0.619, 'lamp', p.ivory);
  medallion(b, 0, 1.759, 0.076, 0.596, 'metal', p.bronze);
  medallion(b, 0, 1.759, 0.089, 0.582, 'matte', p.soft);
  medallion(b, -0.113, 1.937, 0.103, 0.244, 'matte', p.ivory);
  for (let row = 0; row < 10; row++) {
    const h = row * 0.048 - 0.411;
    const w = Math.sqrt(0.562 ** 2 - h ** 2);
    const line: Point[] = [];
    for (let i = -4; i <= 4; i++) {
      line.push([w * i / 4, 1.759 + h + 0.028 * Math.sin(i * 1.1 + row * 0.54), 0.121]);
    }
    b.tube('matte', row % 3 === 0 ? p.clay : row < 5 ? p.accent : p.mid, line, 0.013);
  }
}

/** Vary the upholstery profile as well as the inlaid art, keeping every bed readable in cutaway. */
export function addGuestHeadboard(b: InteriorBuilder, id: GuestBedroomId, p: GuestFinish) {
  const design = {
    'bedroom-1': atlantic, 'bedroom-2': sunset, 'bedroom-3': grove, 'bedroom-4': orchid, 'bedroom-5': lagoon,
  }[id];
  if (!b.cutaway) design(b, p);
  const rails = id === 'bedroom-1' || id === 'bedroom-3';
  const count = rails ? 3 : id === 'bedroom-5' ? 7 : 11;
  const tint = id === 'bedroom-4' || id === 'bedroom-2' ? p.mid : p.accent;
  b.box('wood', p.wood, [0, 0.602, 0.099], [1.765, 1.162, 0.078]);
  for (let i = 0; i < count; i++) {
    const u = i - (count - 1) / 2;
    if (rails) {
      b.box('fabric', tint, [0, 0.71 + u * 0.357, 0.182], [1.801, 0.354, 0.149], 0.061);
    } else {
      const height = 1.269 - (u / count) ** 2 * (id === 'bedroom-4' ? 0.86 : 0.369);
      b.box('fabric', tint, [u * 1.788 / count, height / 2 + 0.017, 0.173], [1.788 / count - 0.003, height, 0.148], 0.055);
    }
  }
}
