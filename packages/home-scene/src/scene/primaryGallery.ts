import { BufferGeometry, Float32BufferAttribute, Shape, ShapeGeometry } from 'three';
import type { InteriorBuilder, Point } from './interiorBuilder';

const champagne = '#c4995d';
const shadow = '#39251d';

/** A panoramic relief of headlands, water and a setting sun, inlaid between the two original windows. */
function coastalRelief(b: InteriorBuilder) {
  const x = 10, y = 1.749;
  b.box('wood', shadow, [x, y, -16.445], [1.995, 0.788, 0.043], 0.012);
  b.box('metal', champagne, [x, y, -16.419], [1.976, 0.767, 0.012]);
  b.box('fabric', '#c99267', [x, y, -16.41], [1.938, 0.729, 0.009]);
  b.box('matte', '#dfbf94', [x, y + 0.142, -16.403], [1.936, 0.443, 0.006]);
  b.drum('metal', '#c28849', [x - 0.242, 1.848, -16.392], [0.438, 0.012, 0.438], 1, [Math.PI / 2, 0, 0], 56);
  b.drum('matte', '#f6cf86', [x - 0.242, 1.848, -16.384], [0.426, 0.008, 0.426], 1, [Math.PI / 2, 0, 0], 56);

  // Each silhouette follows its own ridge line. A slender brass return catches light at the upper edge.
  const hills: [string, number[]][] = [
    ['#ac6f48', [0.07, 0.115, 0.164, 0.089, 0.071, 0.034, -0.047, -0.008, 0.056, 0.085, 0.16, 0.211, 0.248]],
    ['#777d63', [0.186, 0.126, 0.093, 0.051, -0.036, -0.071, -0.08, -0.03, 0.01, 0.082, 0.108, 0.124, 0.07]],
    ['#425e52', [0.136, 0.029, -0.004, -0.064, -0.08, -0.113, -0.148, -0.127, -0.074, -0.003, 0.062, 0.062, 0.135]],
    ['#203d39', [0.023, -0.014, -0.077, -0.092, -0.16, -0.181, -0.196, -0.22, -0.167, -0.11, -0.075, -0.065, -0.028]],
  ];
  hills.forEach(([tint, heights], layer) => {
    const ridge = new Shape();
    const z = -16.376 + layer * 0.005;
    const points: Point[] = [];
    ridge.moveTo(-0.968, -0.364);
    heights.forEach((h, i) => {
      const u = 1.936 * (i / (heights.length - 1) - 0.5);
      ridge.lineTo(u, h);
      points.push([x + u, y + h, z + 0.001]);
    });
    ridge.lineTo(0.968, -0.364);
    ridge.closePath();
    b.mesh('matte', tint, new ShapeGeometry(ridge).translate(x, y, z));
    if (layer % 2) b.tube('metal', '#dba964', points, 0.004);
  });
  for (let line = 0; line < 6; line++) {
    const dy = 1.496 - line * 0.016;
    b.tube('metal', '#d6af75', [[9.05, dy + 0.07, -16.352], [9.51, dy, -16.352],
      [10.21, dy + 0.025, -16.352], [10.76, dy + 0.159, -16.352], [10.96, dy + 0.18, -16.352]], 0.0023);
  }
  // A tiny flock gives the large landscape scale, without a raster texture or extra draw calls.
  for (const [u, v, r] of [[0.235, 0.224, 0.047], [0.375, 0.255, 0.038], [0.493, 0.217, 0.031]]) {
    for (const sign of [-1, 1]) {
      b.tube('matte', '#49382a', [[x + u, y + v, -16.35], [x + u + sign * r * 0.43, y + v + 0.016, -16.35],
        [x + u + sign * r, y + v + 0.022, -16.35]], 0.0035);
    }
  }
}

/** Pleated drapery pools just above the floor. Its folds run in front of the blind's full travel. */
function curtain(b: InteriorBuilder, x: number, width: number, lean: number) {
  const vertices: number[] = [], indices: number[] = [];
  const columns = 32;
  const hem: Point[] = [];
  for (let row = 0; row <= 8; row++) {
    const v = row / 8;
    for (let i = 0; i <= columns; i++) {
      const u = i / columns;
      const fold = 8 * Math.PI * u + 0.33 * Math.sin(Math.PI * v) * Math.sin(5 * u);
      const px = x + (u - 0.5) * width * (1 + 0.15 * v) + Math.sin(Math.PI * v) * lean;
      const py = 2.479 - 2.439 * v + 0.012 * v ** 4 * Math.sin(fold);
      const pz = -16.292 + (0.035 + 0.016 * v) * Math.sin(fold) + 0.025 * v ** 5;
      vertices.push(px, py, pz);
      if (row === 8 && i % 2 === 0) hem.push([px, py + 0.036, pz]);
      if (row && i) {
        const a = row * (columns + 1) + i;
        indices.push(a, a - 1, a - columns - 1, a - 1, a - columns - 2, a - columns - 1);
      }
    }
  }
  const folds = new BufferGeometry();
  folds.setAttribute('position', new Float32BufferAttribute(vertices, 3));
  folds.setIndex(indices);
  b.mesh('fabric', '#bba58b', folds);
  b.tube('fabric', '#9f8972', hem, 0.005);
}

/** Centre the fluted millwork between the blind track and terrace-side window. Keep the AC fascia clear. */
export function addPrimaryGallery(b: InteriorBuilder) {
  if (b.cutaway) return;
  b.box('wood', shadow, [10, 1.293, -16.529], [2.58, 2.562, 0.071]);
  for (let i = -27; i <= 27; i++) {
    const x = 10 + i * 0.046;
    const height = x > 9.92 && x < 11.08 ? 2.166 : 2.533;
    b.box('wood', i % 4 ? '#785036' : '#916448', [x, 0.012 + height / 2, -16.48], [0.032, height, 0.038]);
  }
  for (const sign of [-1, 1]) {
    const x = 10 + sign * 1.218;
    b.box('metal', champagne, [x, 1.269, -16.458], [0.028, 2.506, 0.016]);
    b.box('lamp', '#f1c988', [x, 1.269, -16.446], [0.01, 2.49, 0.009]);
    const axis = sign < 0 ? 8.139 : 11.818;
    b.box('wood', shadow, [axis, 2.482, -16.315], [1.28, 0.054, 0.193]);
    b.box('metal', champagne, [axis, 2.452, -16.22], [1.25, 0.011, 0.015]);
    curtain(b, axis + sign * 0.484, 0.268, sign * 0.042);
    curtain(b, axis - sign * 0.464, 0.202, -sign * 0.018);
    // A brass band and vertical ribs turn the existing switchable drum shade into a pleated lamp.
    const lampX = 10 + sign * 1.345;
    for (const y of [0.844, 1.004]) b.drum('metal', champagne, [lampX, y, -15.9], [0.259, 0.008, 0.259], 1, 0, 32);
    for (let i = 0; i < 24; i++) {
      const angle = i * Math.PI / 12;
      b.box('metal', champagne, [lampX + 0.126 * Math.cos(angle), 0.924, -15.9 + 0.126 * Math.sin(angle)],
        [0.003, 0.156, 0.003]);
    }
  }
  coastalRelief(b);
}
