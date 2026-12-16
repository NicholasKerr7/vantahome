import { getDevice } from '../data';
import type { InteriorBuilder, Point } from './interiorBuilder';
import { PLAN_STACK, planMachineCentre } from './planSection';

const enamel = '#d9d8cf';
const graphite = '#1e2529';
const champagne = '#d2aa72';
const satin = '#839093';
const forward: Point = [Math.PI / 2, 0, 0];

/** Concentric spun-metal lips surround a recessed drum. Leave the middle clear for the animated load. */
function porthole(b: InteriorBuilder, y: number) {
  // The lathe turns about local Y. Keep its depth while scaling both radii equally.
  const radius = b.cutaway ? PLAN_STACK.drumScale : 1;
  const centre: Point = [0, y, 0];
  const detail = b.cutaway ? 24 : 56;
  b.lathe('metal', graphite, centre, [
    [0.169, 0.325], [0.251, 0.325], [0.26, 0.333], [0.26, 0.348], [0.252, 0.356],
    [0.242, 0.359], [0.235, 0.371], [0.228, 0.4], [0.221, 0.412], [0.213, 0.415],
    [0.184, 0.415], [0.172, 0.406], [0.168, 0.382], [0.169, 0.325],
  ], detail, [radius, 1, radius], forward);
  b.lathe('metal', champagne, centre, [
    [0.227, 0.402], [0.223, 0.411], [0.216, 0.417], [0.211, 0.417], [0.208, 0.414],
  ], detail, [radius, 1, radius], forward);
  b.drum('glass', '#182931', [0, y, 0.362], [0.341 * radius, 0.012, 0.341 * radius], 1, forward, detail);
  b.drum('pane', '#799da7', [0, y, 0.413], [0.37 * radius, 0.002, 0.37 * radius], 1, forward, detail);
  if (b.cutaway) return;
  // A crescent reflection tracks the rolled edge of the glass, outside the turning vanes.
  const glint: Point[] = [];
  for (let i = 0; i <= 8; i++) {
    const angle = 1.88 + i * 0.123;
    glint.push([0.158 * Math.cos(angle), y + 0.158 * Math.sin(angle), 0.416]);
  }
  b.tube('pane', '#dae7ee', glint, 0.005);
  b.box('metal', satin, [0.241, y, 0.363], [0.018, 0.077, 0.027], 0.008);
}

/** Frame the real cycle readout at its stock anchor. All metal keys and printed ticks stay unlit. */
function instrumentStrip(b: InteriorBuilder, y: number) {
  b.box('metal', graphite, [0, y, 0.336], [0.597, 0.122, 0.026], 0.012);
  b.box('glass', '#0e1c24', [-0.08, y, 0.352], [0.171, 0.061, 0.009], 0.004);
  b.box('metal', satin, [-0.231, y, 0.352], [0.1, 0.079, 0.012], 0.005);
  b.box('metal', graphite, [-0.231, y + 0.019, 0.36], [0.074, 0.01, 0.007]);
  b.drum('metal', champagne, [0.092, y, 0.363], [0.084, 0.031, 0.084], 0.965, forward, 28);
  b.drum('metal', '#465155', [0.092, y, 0.381], [0.07, 0.009, 0.07], 1, forward, 24);
  b.box('metal', enamel, [0.092, y + 0.026, 0.386], [0.004, 0.012, 0.003]);
  for (let i = -5; i <= 5; i++) {
    const a = i * 0.43;
    b.box('metal', satin, [0.092 + 0.05 * Math.sin(a), y + 0.05 * Math.cos(a), 0.35],
      [0.003, 0.007, 0.003], 0, [0, 0, -a]);
  }
  for (const x of [0.184, 0.219, 0.254]) {
    b.drum('metal', x === 0.254 ? champagne : satin, [x, y, 0.352], [0.022, 0.01, 0.022], 1, forward, 14);
  }
}

/**
 * A shorter fascia fits a circular window beside each cycle display. The stacking tray
 * separates the two machines, preserving their order and original floor footprint.
 */
function planMachine(b: InteriorBuilder, id: string, width: number, depth: number) {
  const y = planMachineCentre(id);
  b.box('matte', enamel, [0, y, 0], [width, PLAN_STACK.machineHeight, depth], 0.016);
  b.box('metal', satin, [0, y, 0.319], [0.598, 0.342, 0.017], 0.008);
  b.box('matte', '#eceae2', [0, y, 0.328], [0.592, 0.335, 0.011], 0.005);
  b.local(PLAN_STACK.drumX, 0, 0, () => porthole(b, y));
  b.local(PLAN_STACK.panelX, 0, 0, () => {
    b.box('metal', graphite, [0, y, 0.34], [0.199, 0.226, 0.026], 0.011);
    b.box('glass', '#0e1c24', [0, y + PLAN_STACK.displayRise, 0.352], [0.17, 0.061, 0.009], 0.004);
    b.drum('metal', champagne, [0, y - 0.043, 0.359], [0.082, 0.024, 0.082], 1, forward, 20);
    b.drum('metal', graphite, [0, y - 0.043, 0.373], [0.066, 0.009, 0.066], 1, forward, 20);
    b.box('metal', enamel, [0, y - 0.019, 0.378], [0.004, 0.012, 0.003]);
  });
  if (id === 'laundry-washer') {
    const seam = y + (PLAN_STACK.machineHeight + PLAN_STACK.trayHeight) / 2;
    b.box('metal', graphite, [0, seam, 0], [width, PLAN_STACK.trayHeight, depth + 0.004]);
    b.box('metal', champagne, [0, seam, 0.324], [0.556, 0.004, 0.004]);
  }
}

/** Keep both front loaders on their own manifest bases with a single stacking tray between them. */
export function addLaundryStack(b: InteriorBuilder) {
  for (const id of ['laundry-washer', 'laundry-dryer']) {
    const d = getDevice(id);
    if (!d) continue;
    const [x, y, z] = d.position;
    const [width, height, depth] = d.dimensions;
    b.local(x, z, 0, () => {
      if (b.cutaway) return planMachine(b, id, width, depth);
      b.box('matte', enamel, [0, y + height / 2, 0], [width, height, depth], 0.024);
      b.box('metal', satin, [0, y + 0.403, 0.319], [0.598, 0.605, 0.017], 0.008);
      b.box('matte', '#eceae2', [0, y + 0.404, 0.328], [0.592, 0.598, 0.011], 0.005);
      porthole(b, y + 0.4);
      instrumentStrip(b, y + 0.78);
      if (id === 'laundry-washer') {
        b.box('metal', graphite, [0, y + height + 0.015, 0], [0.616, 0.03, 0.644], 0.006);
        b.box('metal', champagne, [0, y + height + 0.022, 0.324], [0.556, 0.004, 0.004]);
        b.drum('metal', satin, [0.235, y + 0.058, 0.323], [0.067, 0.008, 0.067], 1, forward, 16);
      } else {
        for (let i = 0; i < 4; i++) {
          b.box('metal', '#506065', [0, y + 0.039 + i * 0.012, 0.321], [0.519, 0.006, 0.004]);
        }
      }
    });
  }
}
