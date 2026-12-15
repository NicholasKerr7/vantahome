import { BufferGeometry, Float32BufferAttribute, Shape, ShapeGeometry } from 'three';
import type { Finish, InteriorBuilder } from './interiorBuilder';

const centre = 6.215;
const walnut = '#704632';
const espresso = '#3f2923';
const champagne = '#c69b61';
const travertine = '#d3bfa3';
const ivory = '#e9ded0';
const evergreen = '#24453c';
const diffuser = '#ffe0aa';

/** Three nested, round-ended silhouettes form a bronze bezel, an opal light and a smoked mirror. */
function haloMirror(b: InteriorBuilder, x: number) {
  const layers: [Finish, string, number, number][] = [
    ['metal', champagne, 0.328, -11.816], ['lamp', diffuser, 0.315, -11.82], ['mirror', '#85918c', 0.299, -11.824],
  ];
  for (const [finish, colour, radius, z] of layers) {
    const shape = new Shape();
    shape.absarc(0, -0.25, radius, Math.PI, 2 * Math.PI, false);
    shape.absarc(0, 0.25, radius, 0, Math.PI, false);
    shape.closePath();
    b.mesh(finish, colour, new ShapeGeometry(shape, 16).rotateY(Math.PI).translate(x, 1.686, z));
  }
}

/** Leave a real hollow inside the oval stoneware bowl and run a swan-neck mixer above its drain. */
function basin(b: InteriorBuilder, x: number) {
  const z = -12.126;
  b.lathe('matte', '#f3eee5', [x, 0.806, z], [
    [0, 0], [0.128, 0], [0.174, 0.012], [0.214, 0.047], [0.237, 0.107],
    [0.236, 0.121], [0.225, 0.124], [0.207, 0.069], [0.173, 0.041], [0.092, 0.022], [0, 0.019],
  ], 28, [1, 1, 0.735]);
  b.drum('metal', champagne, [x, 0.829, z], [0.053, 0.009, 0.053], 1, 0, 16);
  b.drum('metal', champagne, [x, 0.814, -11.877], [0.062, 0.018, 0.062]);
  b.tube('metal', champagne, [
    [x, 0.818, -11.877], [x, 1.028, -11.877], [x, 1.095, -11.902],
    [x, 1.122, -11.977], [x, 1.097, -12.048], [x, 1.048, -12.062],
  ], 0.015);
  b.rod('metal', champagne, [x, 0.904, -11.877], [x + 0.035, 0.904, -11.877], 0.018);
  b.rod('metal', champagne, [x + 0.032, 0.904, -11.877], [x + 0.032, 0.978, -11.877], 0.006);
}

/** A small ceramic tray anchors the two amber bottles and a sprig of greenery between the basins. */
function vanityTray(b: InteriorBuilder) {
  b.box('stone', '#908371', [centre, 0.817, -12.079], [0.272, 0.022, 0.246], 0.01);
  b.lathe('matte', evergreen, [centre, 0.828, -12.037], [
    [0, 0], [0.046, 0], [0.061, 0.066], [0.056, 0.116], [0.029, 0.14], [0.028, 0.175], [0.019, 0.175],
  ], 14);
  b.plant([centre, 0.987, -12.037], 0.336, 0.315);
  for (const side of [-1, 1]) {
    const x = centre + side * 0.063;
    const h = side < 0 ? 0.137 : 0.104;
    b.drum('glass', '#805236', [x, 0.828 + h / 2, -12.154], [0.063, h, 0.063], 0.97, 0, 12);
    b.drum('metal', champagne, [x, 0.842 + h, -12.154], [0.038, 0.028, 0.038], 1, 0, 12);
    b.box('matte', ivory, [x, 0.826 + h / 2, -12.185], [0.036, 0.048, 0.003]);
  }
}

/** Float a matched pair of drawer units and line the wall behind both mirrors with one stone slab. */
function doubleVanity(b: InteriorBuilder) {
  b.box('wood', espresso, [centre, 0.49, -12.053], [1.932, 0.482, 0.565]);
  b.box('stone', travertine, [centre, 0.768, -12.071], [1.988, 0.076, 0.632], 0.009);
  for (const side of [-1, 1]) {
    const bay = centre + side * 0.479;
    for (const y of [0.372, 0.606]) {
      b.box('wood', walnut, [bay, y, -12.352], [0.948, 0.22, 0.036]);
      b.box('metal', champagne, [bay, y + 0.068, -12.381], [0.364, 0.012, 0.025]);
    }
    const x = centre + side * 0.426;
    basin(b, x);
    if (!b.cutaway) haloMirror(b, x);
  }
  // Two cotton face cloths with woven bands at the outer edge of the stone top.
  for (const z of [-12.225, -12.122]) {
    b.drum('fabric', ivory, [5.371, 0.854, z], [0.096, 0.194, 0.096], 1, [0, 0, Math.PI / 2], 16);
    for (const side of [-1, 1]) {
      b.drum('fabric', '#b5a386', [5.371 + side * 0.068, 0.854, z], [0.097, 0.009, 0.097], 1, [0, 0, Math.PI / 2], 16);
    }
  }
  vanityTray(b);
  if (b.cutaway) return;
  b.box('lamp', diffuser, [centre, 0.246, -12.311], [1.829, 0.013, 0.016]);
  b.box('stone', '#c6b197', [centre, 1.689, -11.778], [1.636, 1.766, 0.068]);
  for (const side of [-1, 1]) {
    const edge = centre + side * 0.82;
    b.box('wood', espresso, [edge + side * 0.112, 1.296, -11.77], [0.226, 2.568, 0.051]);
    for (let i = 0; i < 6; i++) {
      b.box('wood', i % 2 ? walnut : '#85593c', [edge + side * (0.024 + i * 0.036), 1.296, -11.808], [0.025, 2.568, 0.026]);
    }
    b.box('metal', champagne, [edge, 1.68, -11.816], [0.012, 1.744, 0.011]);
  }
}

/** Shape the collar, shoulders and slightly flared hem around a hanger, with shallow folds down the cloth. */
function garment(b: InteriorBuilder, x: number, colour: string, hem: number) {
  const z = -15.65;
  const positions: number[] = [], indices: number[] = [];
  const rings = [[1.969, 0.031, 0.068], [1.916, 0.033, 0.081], [1.846, 0.048, 0.226],
    [1.688, 0.044, 0.231], [hem + 0.12, 0.049, 0.207], [hem, 0.056, 0.218]];
  const steps = 16;
  for (const [row, [y, width, depth]] of rings.entries()) {
    for (let i = 0; i < steps; i++) {
      const angle = Math.PI * 2 * i / steps;
      const fold = 0.009 * Math.sin(angle * 5) * row / rings.length;
      positions.push(x + (width + fold) * Math.cos(angle), y + fold, z + depth * Math.sin(angle));
      if (row === 0) continue;
      const a = row * steps + i, next = row * steps + (i + 1) % steps;
      indices.push(a - steps, next - steps, a, next - steps, next, a);
    }
  }
  const cloth = new BufferGeometry();
  cloth.setAttribute('position', new Float32BufferAttribute(positions, 3));
  cloth.setIndex(indices);
  b.mesh('fabric', colour, cloth);
  b.tube('metal', champagne, [
    [x, 1.936, z], [x, 1.998, z], [x, 2.024, z + 0.022],
    [x, 2.049, z], [x, 2.024, z - 0.022],
  ], 0.004);
}

/** Neatly folded linen and paired leather valets in the two open towers. */
function shelfContents(b: InteriorBuilder, x: number, y: number, towels: boolean) {
  if (towels) {
    for (let i = 0; i < 3; i++) {
      b.box('fabric', i === 1 ? '#cabda6' : ivory, [x, y + 0.04 + 0.081 * i, -15.584],
        [0.333 - i * 0.01, 0.08, 0.38], 0.031);
    }
  } else {
    b.box('matte', evergreen, [x, y + 0.104, -15.6], [0.359, 0.208, 0.378], 0.008);
    b.box('matte', '#39584a', [x, y + 0.207, -15.6], [0.368, 0.038, 0.388]);
    b.box('metal', champagne, [x, y + 0.125, -15.406], [0.091, 0.038, 0.011]);
  }
}

/** A shallow side return leaves the door sweep and the crossing to the spa completely clear. */
function valetReturn(b: InteriorBuilder) {
  b.box('wood', espresso, [7.072, 0.424, -14.784], [0.366, 0.824, 1.016]);
  for (const y of [0.246, 0.476, 0.706]) {
    b.box('wood', walnut, [6.884, y, -14.784], [0.032, 0.219, 0.99]);
    b.box('metal', champagne, [6.86, y + 0.042, -14.784], [0.02, 0.011, 0.284]);
  }
  b.box('stone', travertine, [7.052, 0.862, -14.784], [0.412, 0.052, 1.043], 0.008);
  b.box('wood', '#482a21', [7.041, 0.902, -14.733], [0.238, 0.028, 0.428], 0.011);
  b.box('fabric', '#a37b56', [7.041, 0.918, -14.733], [0.211, 0.004, 0.401]);
  // Lay a dark leather watch on the suede liner in the valet tray.
  b.box('wood', espresso, [7.041, 0.923, -14.733], [0.022, 0.006, 0.206]);
  b.drum('metal', champagne, [7.041, 0.93, -14.733], [0.046, 0.012, 0.046], 1, 0, 16);
  b.drum('glass', '#21362e', [7.041, 0.937, -14.733], [0.041, 0.003, 0.041], 1, 0, 16);
  if (b.cutaway) return;
  b.box('metal', champagne, [7.237, 1.724, -14.784], [0.035, 1.526, 0.93]);
  b.box('mirror', '#778582', [7.215, 1.724, -14.784], [0.016, 1.504, 0.907]);
}

/** A recessed rail and illuminated towers sit above the low storage visible in plan view. */
function wardrobe(b: InteriorBuilder) {
  b.box('wood', espresso, [centre, 0.304, -15.66], [2.058, 0.584, 0.595]);
  // A fixed end panel behind the return avoids a drawer that could never fully open.
  b.box('wood', walnut, [6.974, 0.335, -15.346], [0.471, 0.48, 0.035]);
  for (const x of [5.456, centre]) {
    const width = x === centre ? 0.982 : 0.471;
    for (const y of [0.213, 0.458]) {
      b.box('wood', walnut, [x, y, -15.346], [width, 0.235, 0.035]);
      b.box('metal', champagne, [x, y + 0.086, -15.321], [width * 0.55, 0.011, 0.021]);
    }
  }
  b.box('stone', travertine, [centre, 0.616, -15.65], [2.072, 0.04, 0.632]);
  if (b.cutaway) return;
  b.box('wood', espresso, [centre, 1.603, -15.949], [2.049, 1.934, 0.036]);
  b.box('wood', '#84593e', [centre, 1.398, -15.921], [1.003, 1.524, 0.017]);
  for (const x of [5.204, 5.712, 6.718, 7.226]) {
    b.box('wood', walnut, [x, 1.395, -15.652], [0.039, 1.518, 0.612]);
    b.box('metal', champagne, [x, 1.399, -15.345], [0.01, 1.484, 0.009]);
  }
  for (const x of [5.458, 6.972]) {
    for (const [index, y] of [0.636, 1.016, 1.396, 1.776].entries()) {
      if (index > 0) {
        b.box('wood', walnut, [x, y - 0.015, -15.641], [0.473, 0.03, 0.564]);
        b.box('lamp', diffuser, [x, y - 0.033, -15.395], [0.431, 0.008, 0.016]);
      }
      shelfContents(b, x, y, (index % 2 === 1) === (x < centre));
    }
  }
  b.rod('metal', champagne, [5.725, 2.025, -15.65], [6.705, 2.025, -15.65], 0.014, 12);
  const clothes = [ivory, '#bdb29e', '#a66e4e', '#b8b798', evergreen, '#364946', '#29292b'];
  clothes.forEach((colour, i) => garment(b, 5.819 + i * 0.132, colour, [0.793, 0.83, 0.996, 0.863][i % 4]));
  b.box('wood', espresso, [centre, 2.366, -15.655], [2.06, 0.424, 0.583]);
  b.box('lamp', diffuser, [centre, 2.151, -15.399], [1.987, 0.008, 0.017]);
  for (let i = 0; i < 4; i++) {
    b.box('wood', walnut, [centre + (i - 1.5) * 0.515, 2.372, -15.347], [0.508, 0.394, 0.034]);
  }
}

/** The dressing room is part of the suite and contains no additional connected devices. */
export function addPrimaryDressing(b: InteriorBuilder) {
  // Carry the two finishes through their wall openings below the swing of the dressing door.
  b.box('stone', travertine, [5.0655, 0.006, -13.873], [0.189, 0.012, 1.8]);
  b.box('parquet', '#926b50', [7.3635, 0.006, -13.681], [0.187, 0.012, 0.77]);
  doubleVanity(b);
  wardrobe(b);
  valetReturn(b);
}
