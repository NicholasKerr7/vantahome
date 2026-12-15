import { BufferGeometry, Euler, Float32BufferAttribute } from 'three';
import type { InteriorBuilder, Point } from './interiorBuilder';

const centre = 10;
const rugTop = 0.023;
const walnut = '#734933';
const espresso = '#422c26';
const champagne = '#bb925e';
const ivory = '#ede2ce';
const sage = '#788571';
const forest = '#284b43';

/** A bound wool rug carries the contour lines of the lounge through to the sleeping area. */
function woolRug(b: InteriorBuilder) {
  b.box('rug', '#806c53', [centre, 0.016, -14.6], [3.38, 0.008, 3.28]);
  b.box('rug', '#b3a185', [centre, 0.0215, -14.6], [3.335, 0.003, 3.235]);
  for (const side of [-1, 1]) {
    for (const inset of [0.06, 0.094]) {
      const width = 1.67 - inset, depth = 1.62 - inset;
      b.box('rug', '#776e5b', [centre + side * width, 0.024, -14.6], [0.009, 0.002, depth * 2]);
      b.box('rug', '#776e5b', [centre, 0.024, -14.6 + side * depth], [width * 2 - 0.009, 0.002, 0.009]);
    }
    for (let line = 0; line < 4; line++) {
      const d = line * 0.039;
      b.tube('rug', line === 2 ? '#726f5e' : '#d4c5ac', [
        [centre + side * (1.49 - d), 0.024, -15.16],
        [centre + side * (1.27 - d), 0.024, -14.6],
        [centre + side * (1.4 - d), 0.024, -13.89],
        [centre + side * (1.27 - d), 0.024, -13.45 - d],
        [centre + side * 0.79, 0.024, -13.265 - d],
        [centre + side * 0.4, 0.024, -13.26 - d],
      ], 0.004);
    }
  }
}

/** A shallow upholstered arch rises between walnut stiles, below the air conditioner. */
function bedFrame(b: InteriorBuilder) {
  b.box('wood', espresso, [centre, 0.604, -16.424], [2.23, 1.184, 0.044], 0.02);
  for (let i = -4; i <= 4; i++) {
    const top = 1.298 - (i / 4) ** 2 * 0.133;
    b.box('fabric', '#ac916e', [centre + i * 0.238, (top + 0.045) / 2, -16.351],
      [0.236, top - 0.045, 0.138], 0.06);
  }
  for (const side of [-1, 1]) {
    b.box('wood', walnut, [centre + side * 1.094, 0.6, -16.365], [0.049, 1.176, 0.159], 0.019);
    b.box('metal', champagne, [centre + side * 1.094, 0.603, -16.282], [0.01, 1.103, 0.009]);
  }
  // The recessed plinth leaves a shadow below the upholstered floating rail.
  b.box('wood', espresso, [centre, 0.082, -15.19], [1.88, 0.118, 2.06], 0.029);
  b.box('metal', champagne, [centre, 0.142, -15.19], [2.024, 0.019, 2.179], 0.009);
  b.box('fabric', '#a28a6e', [centre, 0.23, -15.19], [2.092, 0.172, 2.24], 0.058);
  b.box('fabric', '#e2d5be', [centre, 0.442, -15.23], [1.98, 0.263, 2.106], 0.071);
}

/** Inset paired drawers and fluted edges support the two existing independent lamp feet at 620 mm. */
function bedsideCabinet(b: InteriorBuilder, x: number) {
  b.box('wood', espresso, [x, 0.078, -15.9], [0.446, 0.11, 0.404], 0.016);
  b.box('metal', champagne, [x, 0.125, -15.9], [0.464, 0.015, 0.418]);
  b.box('wood', walnut, [x, 0.356, -15.91], [0.506, 0.45, 0.446], 0.026);
  b.box('wood', espresso, [x, 0.356, -15.688], [0.449, 0.436, 0.012]);
  for (const height of [0.25, 0.462]) {
    b.box('wood', walnut, [x, height, -15.675], [0.438, 0.202, 0.019], 0.006);
    for (let i = -8; i <= 8; i++) {
      b.box('wood', i % 3 ? '#895939' : '#7e4b32', [x + 0.025 * i, height, -15.662], [0.02, 0.195, 0.012]);
    }
    b.box('metal', champagne, [x, height + 0.022, -15.649], [0.142, 0.013, 0.024], 0.005);
  }
  b.box('metal', champagne, [x, 0.581, -15.9], [0.516, 0.012, 0.476]);
  b.box('stone', '#e7d6bd', [x, 0.6035, -15.9], [0.524, 0.033, 0.49], 0.011);
}

type Sample = (u: number, v: number) => Point;

/** Stitch a smooth sheet between profile samples. Faces point up for the bedding and out for the shams. */
export function fabricGrid(columns: number, rows: number, sample: Sample) {
  const vertices: number[] = [], triangles: number[] = [];
  for (let row = 0; row <= rows; row++) {
    for (let column = 0; column <= columns; column++) {
      vertices.push(...sample(column, row));
      if (!column || !row) continue;
      const i = row * (columns + 1) + column;
      triangles.push(i - columns - 2, i - 1, i, i - columns - 2, i, i - columns - 1);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(vertices, 3));
  geometry.setIndex(triangles);
  geometry.computeVertexNormals();
  return geometry;
}

// Distance from the centreline and drop below the mattress crown, in metres.
const hem = [[0.918, 0.01], [0.98, 0.026], [1.019, 0.061], [1.04, 0.125],
  [1.049, 0.229], [1.054, 0.319], [1.056, 0.35]];
const crossSection = [
  ...hem.slice().reverse().map(([x, drop]) => [-x, drop]),
  ...Array.from({ length: 29 }, (_, index) => [(index - 14) * 0.061, 0]),
  ...hem,
];

/** Carry the same fabric tension across the duvet and folded runner, loosening folds at the falls. */
function coverPoint(column: number, z: number, footDrop: number, runner: boolean): Point {
  const [offset, drop] = crossSection[column];
  const side = Math.sign(offset);
  const edge = drop / 0.35;
  const wave = 0.007 * Math.sin(z * 22 + 3 * offset) + 0.004 * Math.sin(28 * offset + z * 5);
  const x = centre + offset + side * (wave * edge + (runner ? 0.019 * Math.min(1, edge * 4) : 0));
  // A little extra fabric collects in the two free corners at the foot of the bed.
  const y = 0.637 + (runner ? 0.023 - 0.067 * edge : 0)
    + wave + 0.007 * Math.cos(8 * offset - z) - Math.hypot(drop, footDrop);
  return [x, y, z + footDrop * 0.026 * Math.sin(31 * offset)];
}

/** A softly turned-down duvet drapes over three edges and tucks under the row of reading pillows. */
function duvet(b: InteriorBuilder) {
  const length = [
    ...Array.from({ length: 20 }, (_, row) => [-16.25 + row * 0.104, 0]),
    [-14.206, 0.006], [-14.151, 0.021], [-14.102, 0.055], [-14.071, 0.11],
    [-14.051, 0.196], [-14.046, 0.286], [-14.04, 0.343],
  ];
  b.mesh('fabric', ivory, fabricGrid(crossSection.length - 1, length.length - 1,
    (col, row) => coverPoint(col, length[row][0], length[row][1], false)));
  const edge = length[length.length - 1];
  const piping = crossSection.map((_, col) => coverPoint(col, edge[0], edge[1], false));
  b.tube('fabric', '#cdbc9f', piping, 0.005);
}

/** Woven brass and flax selvedges run over both edges of the folded forest-green blanket. */
function throwRunner(b: InteriorBuilder) {
  const bands = [0, 0.023, 0.035, 0.057, 0.063, 0.168, 0.274, 0.335, 0.434, 0.469, 0.482, 0.501, 0.508, 0.541];
  /** Skew the course lines slightly so the throw does not read as a rigid horizontal slab. */
  function point(col: number, row: number): Point {
    const [offset, drop] = crossSection[col];
    const z = -14.934 + bands[row] + 0.027 * offset + 0.013 * Math.sin(3 * offset + drop * 7);
    const p = coverPoint(col, z, 0, true);
    p[1] += 0.006 * Math.cos(row * 1.75 + offset * 3);
    return p;
  }
  for (const [i] of bands.entries()) {
    if (!i) continue;
    const tint = i === 2 || i === 10 ? '#cfb98d' : i === 4 || i === 12 ? '#c3a36f' : forest;
    b.mesh('fabric', tint, fabricGrid(crossSection.length - 1, 1, (col, row) => point(col, i - 1 + row)));
  }
  for (const edge of [0, crossSection.length - 1]) {
    for (let i = 0; i <= 14; i++) {
      const [x, y, z] = coverPoint(edge, -14.934 + i * 0.036 + (edge ? 0.027 : -0.027), 0, true);
      b.rod('fabric', i % 3 ? forest : '#d0b786', [x, y + 0.009, z], [x + 0.005, y - 0.047, z + 0.004], 0.0035, 4);
    }
  }
}

/** Pinch the perimeter of each pillow and give its front and back a down-filled, convex profile. */
export function readingPillow(b: InteriorBuilder, tint: string, position: Point, size: Point, yaw: number, tilt: number) {
  const [width, height, thickness] = size;
  const turn = new Euler(-0.226, yaw, tilt, 'YXZ');
  for (const side of [-1, 1]) {
    const cover = fabricGrid(14, 10, (col, row) => {
      const u = col / 7 - 1, v = 1 - row / 5;
      const tension = Math.max(0, (1 - u * u) * (1 - v * v));
      const corner = u * u * v * v;
      const x = u * width / 2 * (1 - 0.073 * corner);
      const y = v * height / 2 * (1 - 0.077 * corner + 0.022 * Math.sin(5 * u));
      const crease = 1 - 0.13 * Math.sin(u * 12) ** 4 * v ** 4 - 0.07 * Math.cos(v * 9) ** 4 * u ** 4;
      return [x, y, side * thickness / 2 * tension ** 0.39 * crease];
    });
    cover.rotateX(turn.x).rotateZ(turn.z).rotateY(turn.y).translate(...position);
    b.mesh('fabric', tint, cover);
  }
}

/** Layer two oversized shams, two linen pillows and contrasting cushions behind a leather bolster. */
function pillowArrangement(b: InteriorBuilder) {
  for (const side of [-1, 1]) {
    readingPillow(b, '#e5d6bc', [centre + side * 0.481, 0.911, -16.101], [0.951, 0.594, 0.251], -side * 0.033, side * 0.021);
    readingPillow(b, '#f6edde', [centre + side * 0.44, 0.854, -15.891], [0.864, 0.474, 0.21], side * 0.043, -side * 0.037);
    readingPillow(b, side < 0 ? '#556e5c' : sage, [centre + side * 0.359, 0.809, -15.702],
      [0.426, 0.399, 0.199], -side * 0.147, side * 0.105);
  }
  const bolster: Point = [centre, 0.73, -15.542];
  b.lathe('fabric', '#a65535', bolster, [
    [0, -0.322], [0.081, -0.322], [0.097, -0.305], [0.101, 0], [0.097, 0.305], [0.081, 0.322], [0, 0.322],
  ], 20, [1, 1, 1], [0, 0, Math.PI / 2]);
  for (const side of [-1, 1]) {
    b.drum('fabric', '#e4bf8c', [centre + side * 0.267, bolster[1], bolster[2]], [0.201, 0.011, 0.201],
      1, [0, 0, Math.PI / 2]);
  }
}

/** Two oval walnut pedestals support a camel bouclé bench at the foot of the bed. */
function footBench(b: InteriorBuilder) {
  const z = -13.635;
  for (const side of [-1, 1]) {
    const x = centre + side * 0.52;
    b.drum('metal', champagne, [x, rugTop + 0.013, z], [0.224, 0.026, 0.379]);
    b.drum('wood', espresso, [x, 0.167, z], [0.214, 0.238, 0.368]);
    for (let i = 0; i < 24; i++) {
      const angle = i * Math.PI / 12;
      b.box('wood', i % 3 ? walnut : '#855337', [x + Math.sin(angle) * 0.107, 0.167, z + Math.cos(angle) * 0.184],
        [0.022, 0.238, 0.018], 0, angle);
    }
  }
  b.box('wood', espresso, [centre, 0.289, z], [1.435, 0.03, 0.391], 0.014);
  b.box('metal', champagne, [centre, 0.302, z], [1.442, 0.009, 0.393], 0.004);
  b.box('fabric', '#bba180', [centre, 0.376, z], [1.52, 0.15, 0.472], 0.074);
  for (let i = -3; i <= 3; i++) {
    b.box('fabric', '#c8b08d', [centre + i * 0.208, 0.427, z], [0.207, 0.093, 0.448], 0.046);
  }
}

/** Build the primary sleeping area in upper-floor coordinates, retaining all smart device anchors. */
export function addPrimaryBed(b: InteriorBuilder) {
  woolRug(b);
  bedFrame(b);
  bedsideCabinet(b, 8.655);
  bedsideCabinet(b, 11.345);
  duvet(b);
  throwRunner(b);
  pillowArrangement(b);
  footBench(b);
}
