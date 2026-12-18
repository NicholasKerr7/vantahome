import { Vector2 } from 'three';
import site from '../site-layout.json';
import { BRASS, GRAPHITE, LIMESTONE, SHADOW, type HouseTrim } from './houseTrim';

const grade = site.parcel.lawnElevation;
const gate = site.runtime.gate;
const baseHeight = site.boundary.wallHeight;
const baseTop = grade + baseHeight;
const finishTop = baseTop + site.boundary.capThickness;
const stones = ['#c4b39b', '#c9bba8', '#d2c5b3', '#cabbab', '#cbbaa4'];

/** Trace a wall in the original plan direction. Positive offset always points into the garden. */
function course(a: Vector2, b: Vector2) {
  const direction = b.clone().sub(a);
  const length = direction.length();
  direction.normalize();
  const yaw = -Math.atan2(direction.y, direction.x);
  /** Place any trim relative to this boundary rather than approximating the lot by a rectangle. */
  function point(distance: number, y: number, offset = 0): [number, number, number] {
    return [a.x + distance * direction.x - offset * direction.y, y, a.y + distance * direction.y + offset * direction.x];
  }
  return { point, length, yaw };
}

type Run = ReturnType<typeof course>;

/** Pier stations follow the parcel vertices, with west and south counted from their far ends. */
function hasPierRiser(edge: number, station: number, bays: number) {
  const frontWalk = edge === 0 && station === 3;
  const southReturn = edge === 2 && bays - station === 5;
  const driveway = edge === 3 && (bays - station === 1 || bays - station === 2);
  return frontWalk || southReturn || driveway;
}

/** Slim graphite risers sit on existing coping stones, clear of the gate tracks and pedestrian routes. */
function addPierRiser(trim: HouseTrim, [x, base, z]: [number, number, number]) {
  const top = 2.82;
  trim.block('metal', GRAPHITE, [x, base + 0.04, z], [0.22, 0.08, 0.22]);
  trim.block('metal', GRAPHITE, [x, (base + top) / 2, z], [0.12, top - base, 0.12]);
  trim.block('metal', BRASS, [x, top, z], [0.125, 0.016, 0.125]);
  trim.block('metal', SHADOW, [x, top + 0.02, z], [0.14, 0.025, 0.14]);
}

/** A recessed lantern washes the garden face without an additional real-time light or shadow map. */
function addPier(trim: HouseTrim, run: Run, station: number, corner: boolean, riser = false) {
  const { yaw, point } = run;
  const w = corner ? 0.468 : 0.364;
  const top = corner ? 0.758 : 0.702;
  const d = corner ? 0.444 : 0.345;
  trim.block('stone', '#94846f', point(station, (grade + top) / 2), [w - 0.018, top - grade, d - 0.014], yaw);
  const h = (top - grade) / 3;
  for (let i = 0; i < 3; i++) {
    trim.block('stone', stones[i], point(station, grade + (i + 0.5) * h), [w, h - 0.009, d], yaw);
  }
  trim.block('metal', GRAPHITE, point(station, top + 0.019), [w + 0.012, 0.041, d + 0.012], yaw);
  const capHeight = 0.059;
  const capCenter = top + 0.066;
  trim.block('stone', '#9f9483', point(station, capCenter), [w + 0.042, capHeight, d + 0.042], yaw);
  if (riser) addPierRiser(trim, point(station, capCenter + capHeight / 2));
  trim.block('metal', SHADOW, point(station, 0.356, d / 2 + 0.018), [0.193, 0.28, 0.063], yaw);
  trim.block('metal', BRASS, point(station, 0.274, d / 2 + 0.059), [0.184, 0.069, 0.026], yaw);
  trim.block('lamp', '#f2d09a', point(station, 0.265, d / 2 + 0.075), [0.159, 0.033, 0.009], yaw);
  trim.gradient('rear', point(station, -0.048, d / 2 + 0.004), w, 0.596, 'wash', 0.7, false, yaw);
  trim.gradient('floor', point(station, grade + 0.011, 0.68), 1.48, 1.81, 'pool', 0.54, false, yaw);
}

/** Honed limestone courses, a shadow gap and slim open rails preserve sightlines from the drive. */
function addBay(trim: HouseTrim, { point, yaw }: Run, start: number, end: number, index: number) {
  const span = end - start;
  const centre = (start + end) / 2;
  trim.block('stone', '#63594e', point(centre, grade + 0.07), [span, 0.14, 0.272], yaw);
  trim.block('stone', '#928475', point(centre, 0.03), [span, 0.506, 0.24], yaw);
  const panels = Math.ceil(span / 1.48);
  for (let k = 0; k < panels; k++) {
    trim.block('stone', stones[(k + 2 * index) % stones.length], point(start + span * (k + 0.5) / panels, 0.032),
      [span / panels - 0.014, 0.465, 0.259], yaw);
  }
  trim.block('metal', '#514943', point(centre, baseTop + 0.018), [span, 0.049, 0.276], yaw);
  trim.block('stone', LIMESTONE, point(centre, finishTop + 0.005), [span, 0.058, 0.294], yaw);
  for (const h of [0.437, 0.573]) {
    trim.block(h < 0.5 ? 'wood' : 'metal', h < 0.5 ? '#875032' : GRAPHITE, point(centre, h),
      [span, h < 0.5 ? 0.078 : 0.055, 0.064], yaw);
  }
  trim.block('metal', BRASS, point(centre, 0.544), [span, 0.014, 0.067], yaw);
  for (const offset of [-0.19, 0.19]) {
    trim.block('metal', GRAPHITE, point(centre + span * offset, 0.467), [0.038, 0.19, 0.088], yaw);
  }
  // Contact shading at the foot of long runs grounds the walls even at low shadow-map resolution.
  trim.gradient('floor', point(centre, grade + 0.006, 0.35), span, 0.58, 'shade', 0.45, false, yaw);
}

/** Close the short return between the corner and the pedestrian jamb, leaving both openings clear. */
export function addEstateBoundary(trim: HouseTrim) {
  const vertices = site.parcel.vertices.map(([x, north]) => new Vector2(x, -north));
  // The gate cuts the first side into a short return and the long frontage.
  const frontage = course(vertices[0], vertices[1]);
  const side = site.runtime.pedestrianGate;
  addPier(trim, frontage, 0, true);
  addBay(trim, frontage, 0.224, side.centerX - side.openingWidth / 2 - 0.59 - vertices[0].x, 0);
  for (const [index, corner] of vertices.entries()) {
    const end = vertices[(index + 1) % vertices.length];
    const start = index === 0 ? new Vector2(gate.openingEnd[0] + 4.31, gate.openingEnd[2]) : corner;
    const run = course(start, end);
    const bays = Math.round(run.length / 4.85);
    for (let i = 0; i < bays; i++) {
      const position = run.length * i / bays;
      addPier(trim, run, position, i === 0, hasPierRiser(index, i, bays));
      addBay(trim, run, position, run.length * (i + 1) / bays, i);
    }
  }
}

/** Trim an east-facing light run to start beyond the walk or terrace sharing its edge. */
function driveLightRun(start: Vector2, end: Vector2) {
  if (start.x !== end.x || start.y >= end.y) return course(start, end);
  const clear = start.clone();
  for (const { polygon } of site.paths) {
    for (const [x, north] of polygon) {
      if (x === start.x && -north < end.y) clear.y = Math.max(clear.y, -north);
    }
  }
  return course(clear, end);
}

/** Flush guide lights sit on the dark inlay, clear of the gate's motor and moving wheels. */
export function addDriveLights(trim: HouseTrim) {
  const contour = site.driveway.polygon.map(([x, north]) => new Vector2(x, -north));
  for (const [edge, count] of [[1, 3], [2, 1], [3, 1], [5, 1], [6, 3], [7, 8]]) {
    const run = driveLightRun(contour[edge], contour[(edge + 1) % contour.length]);
    for (let i = 0; i < count; i++) {
      const station = run.length * (i + 0.5) / count;
      const y = site.driveway.elevation;
      trim.block('metal', GRAPHITE, run.point(station, y + 0.007, 0.164), [0.46, 0.014, 0.077], run.yaw);
      trim.block('lamp', '#dfbf8d', run.point(station, y + 0.016, 0.164), [0.382, 0.006, 0.034], run.yaw);
      trim.gradient('floor', run.point(station, y + 0.012, 0.312), 1.35, 1.12, 'pool', 0.38, false, run.yaw);
    }
  }
}
