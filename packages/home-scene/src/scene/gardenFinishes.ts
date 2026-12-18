import { addGardenBathPanel } from './gardenBathPanel';
import { galleyDetails, gardenFloor, gardenTextiles, gardenTracks, loungeDetails } from './gardenJoinery';
import { gardenCoves } from './gardenCoves';
import { InteriorBuilder } from './interiorBuilder';

const brass = '#c99c63';
const walnut = '#805139';
const porcelain = '#faf6ed';

/** Finish the two handed tub surrounds without changing the Blender fixture footprints. */
function tub(b: InteriorBuilder, guest: boolean) {
  const direction = guest ? -1 : 1;
  const x = guest ? 2.275 : 3.565;
  const z = guest ? -14.975 : -1.595;
  b.local(x, z, 0, () => {
    b.box('water', '#80b2ad', [0, 0.509, 0], [0.51, 0.024, 1.47], 0.011);
    // The waterline sits below a continuous porcelain lip, including beneath the teak tray.
    for (const side of [-1, 1]) {
      b.box('matte', porcelain, [side * 0.282, 0.506, 0], [0.07, 0.052, 1.595], 0.008);
      b.box('matte', porcelain, [0, 0.506, side * 0.762], [0.495, 0.052, 0.071], 0.008);
    }
    const faucet = direction * 0.308;
    b.tube('metal', brass, [[faucet, 0.48, 0.22], [faucet, 0.68, 0.22],
      [direction * 0.22, 0.701, 0.22], [direction * 0.166, 0.66, 0.22]], 0.016);
    b.drum('metal', brass, [faucet, 0.524, 0.104], [0.045, 0.08, 0.045]);
    for (let i = 0; i < 4; i++) {
      b.box('wood', walnut, [0, 0.544, -0.44 + i * 0.056], [0.696, 0.031, 0.05], 0.004);
    }
    b.box('fabric', '#eae5db', [-0.089, 0.591, -0.36], [0.30, 0.064, 0.215], 0.024);
    b.box('fabric', porcelain, [-0.089, 0.647, -0.36], [0.265, 0.053, 0.19], 0.021);
    b.drum('matte', '#244749', [0.16, 0.62, -0.36], [0.077, 0.124, 0.077]);
    b.drum('metal', brass, [0.16, 0.693, -0.36], [0.041, 0.022, 0.041]);
    if (b.cutaway) return;
    // A fixed splash panel covers the far end only. Leave the tray and step-in side clear.
    const screen = -direction * 0.314;
    b.box('pane', '#87d3de', [screen, 1.221, 0.51], [0.012, 1.378, 0.544]);
    b.box('glass', '#93e3d7', [screen, 1.912, 0.51], [0.014, 0.006, 0.546]);
    b.box('glass', '#93e3d7', [screen, 1.221, 0.235], [0.014, 1.378, 0.006]);
    for (const foot of [0.316, 0.698]) {
      b.box('metal', brass, [screen, 0.547, foot], [0.033, 0.041, 0.076], 0.006);
    }
    // Fluted stone is set against the side wall, clear of the sliding bathroom door.
    const edge = guest ? -0.354 : 0.578;
    for (let i = 0; i < 8; i++) {
      b.box('stone', guest ? '#848f87' : '#ac9783', [edge, 1.35, -0.742 + i * 0.212], [0.032, 2.69, 0.208], 0.003);
    }
    const shelf = edge - direction * 0.087;
    b.box('wood', walnut, [shelf, 1.07, -0.14], [0.158, 0.037, 0.87], 0.006);
    for (const [i, swatch] of ['#1d3634', '#a86e45', porcelain].entries()) {
      const height = 0.18 - 0.022 * i;
      b.drum('matte', swatch, [shelf, 1.087 + height / 2, -0.41 + i * 0.108], [0.075, height, 0.075]);
      b.drum('metal', brass, [shelf, 1.104 + height, -0.41 + i * 0.108], [0.034, 0.035, 0.034]);
    }
  });
}

/** Pair each mirror with a real curved ceramic bowl, a drain, and a brass wall spout. */
function vanity(b: InteriorBuilder, guest: boolean) {
  const height = guest ? 0.95 : 0.96;
  b.local(guest ? 3.025 : 2.495, guest ? -15.793 : -1.41, guest ? 0 : Math.PI / 2, () => {
    b.lathe('matte', porcelain, [0, height, 0], [
      [0.11, -0.008], [0.21, 0.038], [0.235, 0.085], [0.217, 0.085],
      [0.195, 0.052], [0.115, 0.017], [0, 0.009],
    ], 32, [1, 1, 0.7]);
    b.drum('metal', brass, [0, height + 0.013, 0], [0.042, 0.007, 0.042]);
    b.box('metal', brass, [0, 0.72, 0.224], [0.25, 0.016, 0.046], 0.004);
    if (b.cutaway) return;
    b.tube('metal', brass, [[0.15, height, -0.16], [0.15, 1.168, -0.135],
      [0.074, 1.18, -0.07], [0.064, 1.146, -0.055]], 0.012);
    b.box('metal', brass, [0, 1.105, -0.218], [0.635, 0.012, 0.04], 0.003);
  });
}

/** Set a walnut reveal and a framed landscape above each upholstered headboard. */
function headboard(b: InteriorBuilder, guest: boolean) {
  const x = guest ? 3.385 : 1.355;
  const z = guest ? -9.763 : -0.124;
  const width = guest ? 1.04 : 1.39;
  for (const side of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      b.box('wood', walnut, [x + side * (width / 2 - 0.017 - i * 0.04), 1.35, z - 0.013],
        [0.029, 2.687, 0.026], 0.003);
    }
  }
  b.art([x, 1.702, z], width - 0.414, 0.646, Math.PI, guest ? 0 : 1);
}

/** Add room-owned details in shared material batches, never to the distant landscape. */
export function gardenFinishes(plan: boolean, assignedRoom: string) {
  const b = new InteriorBuilder(plan);
  gardenFloor(b, assignedRoom);
  for (const guest of [true, false]) {
    if (!assignedRoom || assignedRoom === (guest ? 'lower-bath' : 'lower-ensuite')) {
      tub(b, guest);
      vanity(b, guest);
      if (!plan) addGardenBathPanel(b, guest);
    }
    if (!assignedRoom || assignedRoom === (guest ? 'lower-guest' : 'lower-bedroom')) {
      gardenTextiles(b, guest);
      if (!plan) headboard(b, guest);
      if (!guest && !assignedRoom) gardenTracks(b, true);
    }
  }
  if (!assignedRoom || assignedRoom === 'lower-kitchen') {
    b.box('metal', '#526161', [0.352, 0.932, -12.91], [0.378, 0.014, 0.664], 0.006);
    b.drum('metal', '#9daaa8', [0.352, 0.94, -12.91], [0.068, 0.004, 0.068]);
    if (!plan) {
      galleyDetails(b);
      // Keep the washer top clear, with linens on a floating shelf above it.
      b.box('wood', walnut, [1.597, 1.352, -14.55], [0.319, 0.034, 0.75], 0.006);
      for (let i = 0; i < 3; i++) {
        b.box('fabric', i === 1 ? '#adcac6' : porcelain, [1.598, 1.405 + 0.072 * i, -14.41],
          [0.242, 0.073, 0.325], 0.027);
      }
      b.drum('matte', '#355855', [1.579, 1.465, -14.729], [0.106, 0.195, 0.106]);
      b.drum('metal', brass, [1.579, 1.58, -14.729], [0.057, 0.036, 0.057]);
    }
  }
  if (!assignedRoom || assignedRoom === 'lower-lounge') {
    if (!assignedRoom) gardenTracks(b, false);
    loungeDetails(b);
    b.box('matte', '#735747', [3.25, 0.438, -6.53], [0.27, 0.053, 0.32], 0.006, 0.16);
    b.box('matte', '#e9e2ce', [3.25, 0.486, -6.53], [0.24, 0.043, 0.29], 0.006, 0.06);
    b.drum('matte', '#354744', [3.16, 0.50, -7.02], [0.136, 0.18, 0.136], 0.69);
    b.plant([3.16, 0.583, -7.02], 0.27, 0.22);
    if (!plan) {
      b.art([2.774, 1.668, -4.851], 1.58, 0.799, Math.PI, 0);
      for (let i = 0; i < 22; i++) {
        b.box('wood', walnut, [2.856 + 0.047 * i, 1.349, -9.595], [0.038, 2.68, 0.025], 0.003);
      }
    }
  }
  const lighting = plan ? undefined : gardenCoves(b, assignedRoom);
  const group = b.build('garden-finishes');
  if (lighting) group.add(lighting.mesh);
  return { group, illuminate: lighting?.illuminate };
}
