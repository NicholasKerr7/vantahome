import { BRASS, GRAPHITE, SHADOW, wallAxes, type Face, type HouseTrim } from './houseTrim';

const blocks = ['#c2ad94', '#cfbda7', '#c9b69e', '#beae99', '#d0c1ac', '#c6b49c'];
const timber = ['#94552f', '#ab6b43', '#925634', '#a46137', '#b5794a'];
const ashlarHeight = 0.36;

/** Lay offset courses with fine recessed joints, keeping the perimeter clear of the reveals. */
export function stoneField(trim: HouseTrim, face: Face, plane: number, from: number, to: number, bottom: number, top: number) {
  const count = Math.round((top - bottom) / ashlarHeight);
  const step = (top - bottom) / count;
  trim.panel(face, plane, from, to, bottom, top, 0.045, 'stone', '#766b5e');
  for (let row = 0; row < count; row++) {
    const split = (to - from) * (row % 2 ? 0.36 : 0.64) + from;
    const joints = to - from > 1.28 ? [from, split, to] : [from, to];
    const y = bottom + row * step;
    for (let i = 1; i < joints.length; i++) {
      trim.panel(face, plane, joints[i - 1] + 0.004, joints[i] - 0.004, y + 0.004, y + step - 0.004,
        0.034 + 0.003 * ((row + i) % 3), 'stone', blocks[(row * 5 + i * 2) % blocks.length], 0.045);
    }
  }
}

/** Alternate deep and shallow cedar battens over a dark vent or a clear balcony opening. */
export function cedarScreen(trim: HouseTrim, face: Face, plane: number, from: number, to: number,
  bottom: number, top: number, open = false) {
  const count = Math.round((to - from) / (open ? 0.155 : 0.104));
  const step = (to - from) / count;
  if (!open) trim.panel(face, plane, from, to, bottom, top, 0.032, 'metal', SHADOW);
  for (let index = 0; index < count; index++) {
    const centre = from + (index + 0.5) * step;
    const half = open ? 0.032 : step * 0.35;
    trim.panel(face, plane, centre - half, centre + half, bottom, top, open ? 0.18 : 0.086,
      'wood', timber[index % timber.length], open ? 0 : 0.032);
  }
}

/** The diffuser and warm falloff share the simulated arrival circuit, including its off state. */
export function lantern(trim: HouseTrim, face: Face, plane: number, centre: number, y: number) {
  const { alongZ, sign } = wallAxes(face);
  trim.panel(face, plane, centre - 0.087, centre + 0.087, y - 0.32, y + 0.32, 0.077, 'metal', GRAPHITE);
  trim.panel(face, plane, centre - 0.043, centre + 0.043, y - 0.28, y + 0.28, 0.019, 'metal', BRASS, 0.077);
  trim.panel(face, plane, centre - 0.028, centre + 0.028, y - 0.26, y + 0.26, 0.016, 'lamp', '#d6bf98', 0.096);
  const axis = plane + sign * 0.014;
  trim.gradient(face, alongZ ? [axis, y + 0.74, centre] : [centre, y + 0.74, axis], 1.28, 0.88, 'wash', 0.62, true);
  trim.gradient(face, alongZ ? [axis, y - 1.02, centre] : [centre, y - 1.02, axis], 1.85, 1.44, 'wash', 0.9);
}

/** A slim projecting coping, bronze drip and shaded underside make the original slabs legible. */
export function fascia(trim: HouseTrim, face: Face, plane: number, from: number, to: number, top: number, projection = 0.18) {
  trim.panel(face, plane, from, to, top - 0.197, top - 0.047, projection, 'stone', '#e5dac6');
  trim.panel(face, plane, from, to, top - 0.048, top + 0.012, projection + 0.012, 'metal', GRAPHITE);
  trim.panel(face, plane, from, to, top - 0.248, top - 0.197, projection - 0.018, 'metal', '#48403a');
  trim.panel(face, plane, from, to, top - 0.208, top - 0.188, 0.016, 'metal', BRASS, projection - 0.009);
}

/** Ground the walls where the lawn falls away and shade the recessed plaster under each floor edge. */
function wall(trim: HouseTrim, face: Face, plane: number, from: number, to: number, upper = false) {
  const { alongZ, sign } = wallAxes(face);
  const top = upper ? 5.54 : 2.795;
  const axis = plane + sign * 0.004;
  const middle = (from + to) / 2;
  trim.gradient(face, alongZ ? [axis, top - 0.35, middle] : [middle, top - 0.35, axis], to - from, 0.7, 'shade', 0.45);
  if (upper) return;
  // Keep the plinth continuous, 1 mm clear of the garden suite ceiling at −0.35 m.
  const footing = -0.349;
  trim.panel(face, plane, from, to, footing, -0.036, 0.034, 'stone', '#83776a');
  trim.panel(face, plane, from, to, -0.036, 0.004, 0.046, 'metal', '#514c48');
}

/** Wrap all four elevations using the surveyed wall offsets of the two different floor plans. */
export function addHouseMasonry(trim: HouseTrim) {
  const lower: [Face, number, number, number][] = [
    ['west', -0.076, -16.21, -11.5], ['west', 3.007, -4.64, 0.07], ['west', 4.724, -6.95, -4.57],
    ['road', -16.216, -0.077, 16.682], ['road', -4.648, 3.025, 4.725], ['rear', 0.076, 3.01, 13.302],
    ['rear', -11.492, -0.075, 2.63], ['rear', -2.047, 13.3, 14.63], ['east', 13.302, -2.048, 0.074],
    ['east', 14.629, -6.3, -2.048], ['east', 16.682, -16.217, -10.43],
  ];
  const upper: [Face, number, number, number][] = [
    ['west', 2.885, -16.05, -11.65], ['west', 3.08, -4.52, -0.012], ['rear', -0.009, 3.08, 13.21],
    ['road', -16.134, 2.96, 7.36], ['road', -16.718, 7.36, 12.57], ['east', 14.55, -6.99, -2.17],
    ['east', 13.222, -2.2, -0.085],
  ];
  for (const segment of lower) wall(trim, ...segment);
  for (const segment of upper) wall(trim, ...segment, true);

  // The garden elevation steps out over the laundry and back over the bedroom wing.
  fascia(trim, 'road', -16.216, 2.87, 16.83, 2.946, 0.227);
  fascia(trim, 'road', -16.134, 2.676, 7.36, 5.69, 0.245);
  fascia(trim, 'road', -16.718, 7.29, 12.7, 5.69);
  fascia(trim, 'west', 2.885, -16.379, -11.62, 5.69, 0.21);
  stoneField(trim, 'road', -16.216, -0.08, 2.27, 0, 2.68);
  cedarScreen(trim, 'road', -16.216, 3.88, 4.61, 0.015, 2.696);
  stoneField(trim, 'road', -16.134, 4.9, 7.29, 2.96, 5.45);
  cedarScreen(trim, 'road', -16.718, 9.03, 10.93, 2.955, 5.455);
  stoneField(trim, 'road', -16.216, 11.92, 13.45, 0, 2.716);
  lantern(trim, 'road', -16.302, 12.7, 1.62);
  lantern(trim, 'road', -16.302, 1.1, 1.62);
  for (const x of [13.73, 14.667]) trim.panel('road', -16.216, x, x + 0.06, 0, 2.09, 0.092, 'metal', GRAPHITE);
  trim.panel('road', -16.216, 13.73, 14.727, 2.028, 2.09, 0.092, 'metal', GRAPHITE);
  trim.panel('road', -16.216, 13.47, 15.01, 2.176, 2.254, 0.48, 'metal', GRAPHITE);

  // The veranda returns flank the portico. Keep both bedroom windows clear.
  cedarScreen(trim, 'west', 2.885, -14.46, -13.26, 2.95, 5.46);
  stoneField(trim, 'west', -0.076, -12.46, -11.49, 0, 2.67);
  lantern(trim, 'west', -0.162, -11.96, 1.62);
  stoneField(trim, 'west', 3.007, -4.64, -3.29, 0, 2.706);
  stoneField(trim, 'west', 3.08, -4.56, -3.29, 2.95, 5.53);
  lantern(trim, 'west', 2.921, -3.944, 1.62);
  cedarScreen(trim, 'west', 4.724, -6.51, -4.72, 0, 2.704);
  cedarScreen(trim, 'west', 4.81, -6.51, -4.72, 2.96, 5.52);
  fascia(trim, 'west', 3.007, -4.77, 0.245, 2.946);
  fascia(trim, 'road', -4.648, 2.827, 4.724, 2.946, 0.122);
  fascia(trim, 'west', 4.724, -6.9, -4.64, 2.946);

  // Carry the same finishes around the road-facing suites and the terrace return.
  for (const [plane, bottom, top] of [[0.076, 0, 2.703], [-0.009, 2.953, 5.46]]) {
    stoneField(trim, 'rear', plane, 3.08, 4.9, bottom, top);
    cedarScreen(trim, 'rear', plane, 7.624, 8.286, bottom, top);
    stoneField(trim, 'rear', plane, 11.44, 13.203, bottom, top);
  }
  fascia(trim, 'rear', 0.076, 2.83, 13.476, 2.946);
  fascia(trim, 'rear', -0.009, 7.61, 13.45, 5.69, 0.246);
  fascia(trim, 'east', 13.302, -2.12, 0.255, 2.946);
  fascia(trim, 'east', 13.222, -2.16, 0.237, 5.69, 0.228);
  fascia(trim, 'east', 14.629, -6.49, -1.9, 2.946);
  fascia(trim, 'rear', -2.047, 13.28, 14.809, 2.946, 0.147);
  stoneField(trim, 'east', 14.629, -3.56, -2.045, 0, 2.702);
  stoneField(trim, 'east', 14.55, -3.32, -2.14, 2.951, 5.53);
  cedarScreen(trim, 'east', 14.55, -6.85, -5.48, 2.955, 5.53);
  lantern(trim, 'east', 14.714, -2.778, 1.62);
  lantern(trim, 'rear', 0.162, 3.966, 1.62);
  lantern(trim, 'rear', 0.162, 12.32, 1.62);
}
