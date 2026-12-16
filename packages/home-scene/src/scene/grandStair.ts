import { BufferGeometry, Float32BufferAttribute, Shape, ShapeGeometry } from 'three';
import type { InteriorBuilder, Point } from './interiorBuilder';
import type { StairMode } from './stairShell';
import { UPPER_ELEVATION } from './types';

export { clearOriginalStair, type StairMode } from './stairShell';

const oak = '#a97247';
const walnut = '#714129';
const bronze = '#b98a50';
const shadow = '#382f2a';
const limestone = '#d4c5ae';
const opal = '#ffe4b0';
const rise = UPPER_ELEVATION / 16;
const run = 0.26;
const start = 7.708;
const turn = start - run * 7;
const lowerZ = -6.352;
const upperZ = -5.16;

/** Place seven goings and a landing riser per flight. Both finish flush with the hall at floor +12 mm. */
function flight(b: InteriorBuilder, base: number, returning: boolean) {
  const direction = returning ? 1 : -1;
  const first = returning ? turn : start;
  const z = returning ? upperZ : lowerZ;
  const width = returning ? 1.045 : 1.069;
  for (let i = 0; i < 8; i++) {
    const edge = first + i * run * direction;
    const x = edge + direction * run / 2;
    const top = base + (i + 1) * rise;
    const depth = i === 7 ? 0.074 : run;
    const mid = edge + direction * depth / 2;
    b.box('stone', limestone, [mid, top - (rise + 0.04) / 2, z], [depth, rise - 0.04, width]);
    // A cantilevered timber nose hides the light source from above.
    b.box('wood', i % 3 ? oak : '#ad7953', [mid - direction * 0.015, top - 0.02, z],
      [depth + 0.029, 0.04, width + 0.022], b.cutaway ? 0 : 0.004);
    b.box('metal', bronze, [edge + 0.015 * direction, top + 0.0008, z], [0.009, 0.002, width - 0.044]);
    b.box('metal', shadow, [edge - 0.005 * direction, top - 0.055, z], [0.015, 0.03, width - 0.048]);
    b.box('lamp', opal, [edge - 0.014 * direction, top - 0.054, z], [0.006, 0.012, width - 0.096]);
    if (i === 7 || (!returning && i === 0)) continue;
    // The stepped skirt and bronze reveal turn each run into a folded ribbon along its open edges.
    b.box('stone', '#b39f84', [x, top - rise - 0.067, z], [run, 0.134, width - 0.014]);
    b.box('metal', bronze, [x, top - rise - 0.14, z], [run, 0.012, width - 0.02]);
  }
}

/** Shear four corners rather than rotate a box so that glass joints remain plumb on the rake. */
function glass(b: InteriorBuilder, a: Point, c: Point, height: number) {
  const [x, y, z] = a, [u, v, w] = c;
  const pane = new BufferGeometry();
  pane.setAttribute('position', new Float32BufferAttribute([
    x, y, z, u, v, w, u, v + height, w, x, y + height, z,
  ], 3));
  pane.setIndex([0, 1, 2, 0, 2, 3]);
  b.mesh('pane', '#96bfbd', pane);
}

/** Cap each panel with a continuous oak grip and a slim champagne channel, finishing the end posts in bronze. */
function guard(b: InteriorBuilder, a: Point, c: Point) {
  const length = Math.hypot(a[0] - c[0], a[2] - c[2]);
  const panels = Math.ceil(length / 0.985);
  /** Interpolate in plan and elevation together to keep the posts exactly on the rail. */
  function at(t: number, h: number): Point {
    return [a[0] + t * (c[0] - a[0]), a[1] + t * (c[1] - a[1]) + h, a[2] + t * (c[2] - a[2])];
  }
  for (let i = 0; i <= panels; i++) {
    const t = i / panels;
    if (i < panels) glass(b, at(t + 0.006, 0.016), at((i + 1) / panels - 0.006, 0.016), 0.965);
    b.rod('metal', bronze, at(t, -0.085), at(t, 0.995), 0.014);
    b.rod('metal', shadow, at(t, -0.028), at(t, 0.046), 0.023);
  }
  b.rod('metal', bronze, at(0, 0.008), at(1, 0.008), 0.017);
  b.rod('metal', bronze, at(0, 0.977), at(1, 0.977), 0.018);
  b.rod('wood', walnut, at(0, 1.012), at(1, 1.012), 0.028, 12);
}

/** Support the return on a fluted cabinet and continue the bronze trim under the intermediate stone slab. */
function plinth(b: InteriorBuilder, y: number) {
  b.box('stone', limestone, [5.405, y + 8 * rise - 0.078, -5.764], [0.818, 0.156, 2.241]);
  b.box('stone', limestone, [5.851, y + 8 * rise - 0.078, -5.2395], [0.074, 0.156, 1.192]);
  b.box('metal', bronze, [5.406, y + 8 * rise - 0.166, -5.764], [0.806, 0.02, 2.234]);
  b.box('wood', shadow, [5.408, y + 0.654, -5.748], [0.774, 1.306, 2.154]);
  for (let i = 0; i < 7; i++) {
    const top = (i + 8) * rise - 0.146;
    const x = turn + (i + 0.5) * run;
    const inset = i === 6 ? 0.017 : 0;
    b.box('wood', shadow, [x - inset, y + top / 2, upperZ], [run - 2 * inset, top, 0.992]);
    for (let j = 0; j < 5; j++) {
      b.box('wood', walnut, [x + (j - 2) * 0.052, y + top / 2, -5.671], [0.033, top - 0.003, 0.03]);
    }
    if (i === 6) {
      for (let j = 0; j < 19; j++) {
        b.box('wood', j % 4 ? walnut : '#805137', [start - 0.017, y + top / 2, upperZ + (j - 9) * 0.052],
          [0.026, top - 0.009, 0.034]);
      }
    }
  }
  // Inset a light blade into the end cheek rather than project a sconce into the hall.
  b.box('metal', shadow, [start - 0.002, y + 1.398, upperZ], [0.004, 1.858, 0.186]);
  b.box('metal', bronze, [start + 0.001, y + 1.398, upperZ], [0.002, 1.686, 0.062]);
  b.box('lamp', opal, [start + 0.003, y + 1.398, upperZ], [0.002, 1.498, 0.027]);
}

/** Return the glass along the upstairs gallery, keeping the through-route at the head of the flight open. */
function upstairs(b: InteriorBuilder, y: number) {
  b.box('stone', limestone, [8.505, y - 0.009, -5.155], [1.446, 0.018, 1.054]);
  b.box('wood', walnut, [8.468, y - 0.087, -5.636], [1.52, 0.14, 0.136]);
  b.box('metal', bronze, [8.468, y - 0.119, -5.706], [1.518, 0.015, 0.008]);
  guard(b, [start, y, -5.671], [9.264, y, -5.671]);
  guard(b, [9.264, y, -5.671], [9.264, y, -6.968]);
  guard(b, [5.015, y, -4.604], [7.68, y, -4.604]);
}

/** Set the stair in floor-local plan space or world elevation without moving any existing doorway. */
export function addGrandStair(b: InteriorBuilder, mode: StairMode) {
  const ground = 0.012 - (mode === 'upper' ? UPPER_ELEVATION : 0);
  const landing = ground + UPPER_ELEVATION / 2;
  const upper = ground + UPPER_ELEVATION;
  flight(b, ground, false);
  flight(b, landing, true);
  plinth(b, ground);
  guard(b, [5.024, landing, -6.877], [turn, landing, -6.877]);
  guard(b, [turn, landing, -6.877], [start, ground + rise, -6.877]);
  guard(b, [turn, landing, -5.831], [start, ground + rise, -5.831]);
  guard(b, [turn, landing + rise, -5.671], [start, upper, -5.671]);
  if (mode !== 'ground') upstairs(b, upper);
  if (mode === 'full') stairGallery(b);
}

/** Draw an arched inlay on the west half-landing wall. The local X axis points across the landings. */
function arch(b: InteriorBuilder, radius: number, depth: number, tint: string) {
  const profile = new Shape();
  profile.moveTo(-radius, 1.488);
  profile.lineTo(-radius, 3.758);
  profile.absarc(0, 3.758, radius, Math.PI, 0, true);
  profile.lineTo(radius, 1.488);
  profile.closePath();
  b.mesh('stone', tint, new ShapeGeometry(profile, 26).translate(0, 0, depth));
}

/** Gold and russet leaves cast overlapping silhouettes against an illuminated travertine arch. */
function relief(b: InteriorBuilder) {
  arch(b, 0.794, 0.053, '#655044');
  arch(b, 0.776, 0.057, '#e8d9bd');
  arch(b, 0.735, 0.06, '#bba281');
  b.drum('metal', '#deb076', [0.131, 3.719, 0.068], [0.754, 0.013, 0.754], 1, [Math.PI / 2, 0, 0], 48);
  const halo: Point[] = [];
  for (let i = 0; i <= 32; i++) {
    const angle = i * Math.PI / 32;
    halo.push([0.756 * Math.cos(angle), 3.758 + 0.756 * Math.sin(angle), 0.065]);
  }
  b.tube('lamp', opal, halo, 0.008);
  for (const x of [-0.756, 0.756]) b.box('lamp', opal, [x, 2.627, 0.065], [0.016, 2.262, 0.014]);
  for (let i = 0; i < 11; i++) {
    const u = (i - 5) / 5;
    const x = u * 0.679;
    const y = 3.775 - u * u * 1.06 - 0.29 * u + 0.065 * Math.sin(i * 3.9);
    const leaf = new Shape();
    leaf.moveTo(-0.09, 1.874);
    leaf.bezierCurveTo(x * 0.45 - 0.096, 2.425, x - 0.086, y - 0.326, x, y);
    leaf.bezierCurveTo(x + 0.087, y - 0.261, x * 0.737 + 0.064, 2.469, -0.09, 1.874);
    leaf.closePath();
    const z = 0.081 + i * 0.002;
    b.mesh('metal', ['#664534', '#99704a', '#85523d', '#cf9d63'][i % 4], new ShapeGeometry(leaf, 12).translate(0, 0, z));
  }
}

/** Stagger seven blown opal drops above the lower flight, well clear of the walking line and return. */
function chandelier(b: InteriorBuilder) {
  const x = 7.187, z = -6.272;
  b.box('metal', shadow, [x, 5.509, z], [2.25, 0.06, 0.483], 0.021);
  b.box('metal', bronze, [x, 5.478, z], [2.189, 0.009, 0.433], 0.004);
  for (let i = 0; i < 7; i++) {
    const px = x + 0.307 * (i - 3);
    const pz = z + 0.151 * Math.cos(i * 1.64);
    const y = 4.272 - 0.116 * i + 0.219 * Math.sin(i * 2.95);
    const width = i % 3 === 1 ? 0.224 : 0.179;
    b.rod('metal', shadow, [px, 5.479, pz], [px, y + 0.144, pz], 0.005);
    b.drum('metal', bronze, [px, y + 0.176, pz], [0.075, 0.17, 0.075], 0.62, 0, 12);
    b.oval('lamp', '#ffdeb0', [px, y, pz], [width, 0.274, width]);
    b.drum('metal', bronze, [px, y - 0.008, pz], [width + 0.005, 0.011, width + 0.005], 1, 0, 24);
  }
}

/** A continuous ash screen unifies the staggered masonry faces across the two floor exports. */
function stairGallery(b: InteriorBuilder) {
  b.local(4.963, -5.769, Math.PI / 2, () => {
    b.box('wood', shadow, [0, 2.771, -0.046], [2.252, 5.521, 0.092]);
    for (let i = 0; i < 35; i++) {
      b.box('wood', i % 3 ? walnut : '#89523a', [(i - 17) * 0.064, 2.771, 0.018], [0.044, 5.52, 0.036]);
    }
    relief(b);
  });
  // Conceal the slab seam with a bronze and oak band facing the arrival lounge.
  b.box('wood', walnut, [7.113, 2.874, -6.796], [4.202, 0.152, 0.035]);
  b.box('metal', bronze, [7.113, 2.827, -6.773], [4.197, 0.014, 0.015]);
  b.box('lamp', opal, [7.113, 2.815, -6.775], [4.173, 0.008, 0.009]);
  // Broad limestone panels and oak reveals frame the cascade above the lower flight.
  b.box('wood', shadow, [7.111, 4.245, -6.987], [4.215, 2.575, 0.016]);
  for (let i = 0; i < 4; i++) {
    const x = 5.529 + i * 1.054;
    b.box('stone', i % 2 ? '#caba9e' : '#d1c3ad', [x, 4.245, -6.958], [0.934, 2.545, 0.042]);
    for (const offset of [0.487, 0.53, 0.573]) {
      if (i === 3) continue;
      b.box('wood', walnut, [x + offset, 4.245, -6.948], [0.029, 2.551, 0.065]);
    }
  }
  for (const x of [5.034, 9.189]) b.box('lamp', opal, [x, 4.245, -6.963], [0.012, 2.501, 0.017]);
  chandelier(b);
}
