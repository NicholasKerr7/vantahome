import { Shape, ShapeGeometry } from 'three';
import { addBench, addCycle, addTreadmill } from './fitnessEquipment';
import type { InteriorBuilder, Point } from './interiorBuilder';

const oak = '#ad8156';
const eucalyptus = '#365650';
const bronze = '#bf955c';
const ivory = '#eee3d2';
const onyx = '#272c2c';
const opal = '#ffe2aa';

// Stations leave the open landing, north terrace approach and shared bathroom threshold clear.
const strengthX = 11.419;
const recoveryX = 13.681;
const treadmillX = 13.713;
const treadmillZ = -4.835;
const cycleX = 11.416;
const cycleZ = -5.142;
const benchZ = -3.62;

export const fitnessShadows: [number, number, number, number, number, number][] = [
  [strengthX, -2.561, 0.638, 0.167, 0.172, 0.63],
  [recoveryX, -2.501, 0.554, 0.135, 0.224, 0.54],
  [treadmillX, treadmillZ, 0.399, 0.904, 0.169, 0.74],
  [cycleX, cycleZ, 0.491, 0.076, 0.172, 0.47],
  [cycleX - 0.482, cycleZ, 0.057, 0.241, 0.104, 0.65],
  [cycleX + 0.482, cycleZ, 0.057, 0.241, 0.104, 0.65],
  [strengthX, benchZ, 0.459, 0.13, 0.239, 0.38],
  [strengthX - 0.476, benchZ, 0.053, 0.214, 0.081, 0.68],
  [strengthX + 0.476, benchZ, 0.053, 0.214, 0.081, 0.68],
];

/** Cut the three arch profiles at the same spring line so the bezel wraps the glass evenly. */
function archedMirror(b: InteriorBuilder) {
  for (const [finish, tint, inset, z] of [
    ['lamp', opal, 0, 0.072], ['metal', bronze, 0.021, 0.081], ['mirror', '#96a39c', 0.034, 0.09],
  ] as const) {
    const radius = 0.5865 - inset;
    const arch = new Shape();
    arch.moveTo(-radius, 0.617 + inset);
    arch.lineTo(radius, 0.617 + inset);
    arch.lineTo(radius, 1.7685);
    arch.absarc(0, 1.7685, radius, 0, Math.PI, false);
    arch.closePath();
    b.mesh(finish, tint, new ShapeGeometry(arch, 28).translate(0, 0, z));
  }
}

/** Cap a knurled silver grip with two rubber-coated plates and a recessed brass centre. */
function dumbbell(b: InteriorBuilder, x: number, y: number, z: number, radius: number) {
  const axis: Point = [Math.PI / 2, 0, 0];
  b.drum('metal', '#c5c2b6', [x, y, z], [0.027, 0.198, 0.027], 1, axis, 8);
  for (const side of [-1, 1]) {
    const diameter = 2 * radius;
    b.drum('matte', onyx, [x, y, z + side * 0.098], [diameter, 0.07, diameter], 1, axis, 12);
    if (b.cutaway) continue;
    b.drum('metal', bronze, [x, y, z + side * 0.134], [diameter * 0.72, 0.005, diameter * 0.72], 1, axis, 12);
    b.drum('matte', '#181e1f', [x, y, z + side * 0.138], [diameter * 0.57, 0.004, diameter * 0.57], 1, axis, 12);
  }
}

/** Pair the graduated weights across two staggered levels beneath the studio mirror. */
function strengthWall(b: InteriorBuilder) {
  if (!b.cutaway) {
    b.box('matte', eucalyptus, [0, 1.293, 0.023], [1.602, 2.546, 0.046]);
    for (const side of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        b.box('wood', oak, [side * (0.64 + 0.045 * i), 1.293, 0.062], [0.031, 2.543, 0.036]);
      }
      b.box('lamp', opal, [side * 0.613, 1.288, 0.053], [0.009, 2.493, 0.01]);
    }
    archedMirror(b);
  }
  for (const side of [-1, 1]) {
    const x = side * 0.68;
    b.box('metal', onyx, [x, 0.056, 0.269], [0.067, 0.071, 0.409], 0.017);
    b.rod('metal', onyx, [x, 0.065, 0.396], [x, 0.506, 0.186], 0.027);
  }
  for (const level of [0, 1]) {
    const y = 0.154 + level * 0.243, z = 0.336 - 0.119 * level;
    b.box('wood', oak, [0, y, z], [1.407, 0.054, 0.297], 0.014);
    b.box('metal', bronze, [0, y - 0.012, z + 0.149], [1.37, 0.006, 0.004]);
    for (let i = 0; i < 6; i++) {
      const r = 0.088 - 0.024 * level + Math.floor(i / 2) * 0.005;
      dumbbell(b, (i - 2.5) * 0.216, y + 0.027 + r, z, r);
    }
  }
}

/** Folded terry, rolled hand towels, hydration bottles and a living stem on the recovery counter. */
function recoveryService(b: InteriorBuilder) {
  for (const sign of [-1, 1]) {
    const x = sign * 0.563;
    b.box('wood', oak, [x, 0.466, 0.226], [0.045, 0.612, 0.398]);
    b.box('metal', bronze, [x, 0.163, 0.226], [0.046, 0.011, 0.397]);
  }
  b.box('wood', '#674733', [0, 0.458, 0.042], [1.113, 0.573, 0.055]);
  b.box('wood', oak, [0, 0.183, 0.224], [1.113, 0.045, 0.398]);
  b.box('wood', oak, [0, 0.654, 0.235], [1.114, 0.222, 0.397], 0.019);
  b.box('metal', bronze, [0, 0.671, 0.445], [0.231, 0.01, 0.029]);
  b.box('stone', ivory, [0, 0.784, 0.229], [1.209, 0.044, 0.458], 0.019);
  for (let i = 0; i < 3; i++) {
    b.box('fabric', i === 1 ? '#afc2b0' : ivory, [-0.246, 0.25 + i * 0.087, 0.249], [0.394, 0.089, 0.328], 0.038);
    const x = 0.132 + 0.152 * i;
    b.drum('fabric', ivory, [x, 0.279, 0.253], [0.148, 0.318, 0.148], 1, [Math.PI / 2, 0, 0], 20);
    b.drum('fabric', '#bdaa8f', [x, 0.279, 0.414], [0.047, 0.006, 0.047], 1, [Math.PI / 2, 0, 0], 12);
  }
  b.lathe('matte', eucalyptus, [-0.373, 0.806, 0.195], [
    [0, 0], [0.081, 0], [0.108, 0.088], [0.111, 0.153], [0.061, 0.239], [0.061, 0.265], [0.05, 0.265],
  ]);
  b.plant([-0.373, 1.048, 0.195], 0.485, 0.508);
  b.box('wood', '#533726', [0.247, 0.821, 0.223], [0.452, 0.03, 0.276], 0.013);
  for (const x of [0.136, 0.249, 0.363]) {
    b.lathe('glass', '#46726b', [x, 0.836, 0.22], [
      [0, 0], [0.04, 0], [0.044, 0.017], [0.044, 0.169], [0.021, 0.219], [0.021, 0.263],
    ], 12);
    b.drum('metal', bronze, [x, 1.102, 0.22], [0.049, 0.024, 0.049], 1, 0, 12);
  }
  if (b.cutaway) return;
  b.box('stone', '#bfbaa6', [0, 1.293, 0.013], [1.247, 2.548, 0.026]);
  b.art([0, 1.737, 0.031], 0.942, 1.146, 0);
  b.box('lamp', opal, [0, 0.539, 0.394], [1.054, 0.006, 0.011]);
  for (const side of [-1, 1]) b.box('lamp', opal, [side * 0.576, 1.686, 0.034], [0.011, 1.757, 0.014]);
}

/** Separate the two workout bays with a continuous oak aisle from the terrace to the bath. */
export function addFitnessStudio(b: InteriorBuilder) {
  for (const [x, z, width, depth] of [[strengthX, -4.209, 1.556, 3.677], [treadmillX, treadmillZ, 1.11, 2.262]]) {
    b.box('rug', '#454d48', [x, 0.0155, z], [width, 0.007, depth]);
    for (const side of [-1, 1]) {
      b.box('rug', '#899387', [x + side * (width / 2 - 0.035), 0.0195, z], [0.009, 0.001, depth - 0.068]);
      b.box('rug', '#899387', [x, 0.0195, z + side * (depth / 2 - 0.035)], [width - 0.079, 0.001, 0.009]);
    }
  }
  b.local(strengthX, -2.315, Math.PI, () => strengthWall(b));
  b.local(recoveryX, -2.315, Math.PI, () => recoveryService(b));
  b.local(strengthX, benchZ, 0, () => addBench(b));
  b.local(cycleX, cycleZ, Math.PI / 2, () => addCycle(b));
  b.local(treadmillX, treadmillZ, 0, () => addTreadmill(b));
  if (b.cutaway) return;
  // Oak fins flank the treadmill. Recess the sensor and speaker into clear strips of painted wall.
  for (const [centre, count] of [[-5.775, 19], [-3.342, 5]]) {
    const span = count * 0.06;
    b.box('matte', eucalyptus, [14.365, 1.293, centre], [0.024, 2.54, span]);
    for (let i = 0; i < count; i++) {
      b.box('wood', oak, [14.338, 1.293, centre + (i - (count - 1) / 2) * 0.06], [0.032, 2.54, 0.034]);
    }
    b.box('lamp', opal, [14.331, 1.293, centre - span / 2], [0.017, 2.54, 0.009]);
  }
  // Timber surrounds the actual east window without overlapping its adjacent speaker and air sensor.
  b.local(14.377, -4.313, -Math.PI / 2, () => {
    for (const side of [-1, 1]) {
      b.box('wood', oak, [side * 0.788, 1.512, 0.021], [0.041, 1.257, 0.04]);
      b.box('wood', oak, [0, 1.512 + side * 0.63, 0.05], [1.621, 0.046, 0.098]);
    }
    b.box('lamp', opal, [0, 2.114, 0.064], [1.512, 0.01, 0.01]);
  });
}
