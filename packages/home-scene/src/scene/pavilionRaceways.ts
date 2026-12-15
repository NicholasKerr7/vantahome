import type { PavilionGeometryBuilder } from './pavilionGeometry';
import type { PavilionPoint } from './pavilionLayout';
import {
  createPavilionCableRoutes, PavilionCableSweep, PAVILION_BUS_POSITION, PAVILION_BUS_SIZE, PAVILION_FLOOR_Y,
  PAVILION_RACEWAY_RADIUS, roundedPavilionCurve, type PavilionCableRoute,
} from './pavilionCableGeometry';

/** Recess long runs into the stone. The three violet exits and standby input use the same trim. */
function addFloorChannel({ add }: PavilionGeometryBuilder, points: PavilionPoint[]): void {
  const floor = points.filter(([, y]) => y < 0).map(([x, , z]): PavilionPoint => [x, 0, z]);
  if (floor.length < 2) return;
  const path = roundedPavilionCurve(floor);
  const trim = new PavilionCableSweep(path).tube(0.041, 4);
  trim.scale(1, 0.1, 1).translate(0, PAVILION_FLOOR_Y + 0.003, 0);
  add('grout', trim, [0, 0, 0]);
}

/** Backing saddles bridge the gap between panel faces and the recessed equipment wall. */
function addSaddles({ box }: PavilionGeometryBuilder, points: PavilionPoint[]): void {
  const wallZ = -1.44;
  for (let index = 1; index < points.length; index += 1) {
    const [x, start, z] = points[index - 1];
    const [endX, end, endZ] = points[index];
    if (z > -1 || x !== endX || z !== endZ || Math.abs(end - start) < 0.46) continue;
    const count = Math.ceil(Math.abs(end - start) / 0.68);
    for (let step = 0; step < count; step += 1) {
      const y = start + (end - start) * (step + 0.5) / count;
      box('frame', [x, y, (wallZ + z) / 2], [0.071, 0.026, z - wallZ]);
      box('metal', [x, y, z - 0.012], [0.085, 0.019, 0.047]);
    }
  }
}

/** Finish each path at its actual equipment gland, avoiding a second sleeve on the battery bank. */
function addTerminals({ box }: PavilionGeometryBuilder, { id, points }: PavilionCableRoute): void {
  const first = points[0];
  const last = points[points.length - 1];
  if (id === 'generator') {
    box('metal', first, [0.103, 0.076, 0.032]);
    box('metal', last, [0.044, 0.086, 0.086]);
    return;
  }
  if (id !== 'battery') box('metal', first, [0.086, 0.038, 0.086]);
  if (last[1] < 0) {
    box('bronze', last, [0.109, 0.044, 0.038]);
  } else {
    box('metal', last, [0.086, 0.038, 0.086]);
  }
}

/** Batch the P06 overhead service rail and neutral conduits for both exterior and cutaway views.
 * This geometry contains no energy state. Only the separately authorized insets can illuminate.
 */
export function addPavilionRaceways(builder: PavilionGeometryBuilder): void {
  const { box, add } = builder;
  const [x, y, z] = PAVILION_BUS_POSITION;
  const [width, , depth] = PAVILION_BUS_SIZE;
  box('graphite', PAVILION_BUS_POSITION, PAVILION_BUS_SIZE, 0.012);
  box('glass', [x, y, z + depth / 2], [width - 0.048, 0.070, 0.008]);
  box('bronze', [x, y + 0.043, z + depth / 2], [width - 0.052, 0.009, 0.006]);
  for (const route of createPavilionCableRoutes()) {
    const curve = roundedPavilionCurve(route.points);
    const sweep = new PavilionCableSweep(curve);
    const onTerrace = route.points.some(([, y]) => y < 0);
    // Bronze inserts echo the entrance trim and read as fine inlaid lines with the signal off.
    const radius = onTerrace ? 0.019 : PAVILION_RACEWAY_RADIUS;
    add(onTerrace ? 'bronze' : 'frame', sweep.tube(radius, 6), [0, 0, 0]);
    addSaddles(builder, route.points);
    addFloorChannel(builder, route.points);
    addTerminals(builder, route);
  }
}
