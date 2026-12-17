import { Box2, ShapeUtils, Vector2 } from 'three';
import site from '../site-layout.json';
import type { HouseTrim } from './houseTrim';
import {
  basalt, border, brass, inset, outline, pearl, sideFaces, triangle, type Course, type PavingBatch,
} from './pavingGeometry';

const [walk] = site.paths;
const stoneBand = 0.08;
const fieldInset = stoneBand + 0.021;
type Section = [outside: Vector2, inside: Vector2];

/** Pair the mitre corners from the driveway to the veranda. Split the straight inner edge at the flare. */
function walkLayout(edge: Vector2[]) {
  const [mouth, turn, garden, corner, returnTurn, flare, shoulder, outerEnd, stepEnd, ...inside] = edge;
  const outside = [mouth, turn, garden, corner, returnTurn];
  inside.reverse();
  const sections = outside.map((point, i): Section => [point, inside[i]]);
  const junction = new Vector2(stepEnd.x, flare.y);
  sections.push([flare, junction]);
  return { sections, landing: [flare, shoulder, outerEnd, stepEnd, junction] };
}

/** Close each slab with two triangles. The coordinates follow the seam instead of the world grid. */
function slab(batch: PavingBatch, from: Section, to: Section, courses: number) {
  const [a, b] = from, [c, d] = to;
  const left: Course = [0, 0, 5], right: Course = [0, 1, 5];
  const farLeft: Course = [courses, 0, 5], farRight: Course = [courses, 1, 5];
  triangle(batch, [a, b, c], walk.elevation, pearl, [left, right, farLeft]);
  triangle(batch, [c, b, d], walk.elevation, pearl, [farLeft, right, farRight]);
}

/** Use the same centre line for transverse stone joints and for pairs of lights, including angled ends. */
function straightRun([a, b]: Section, [c, d]: Section) {
  const axis = c.clone().sub(a).normalize();
  const length = (a.distanceTo(c) + b.distanceTo(d)) / 2;
  const offset = b.clone().sub(a).dot(axis) / 2;
  /** Intersect a line perpendicular to the run with both edges. */
  function sectionAt(distance: number): Section {
    return [a.clone().addScaledVector(axis, distance + offset), b.clone().addScaledVector(axis, distance - offset)];
  }
  return { length, axis, sectionAt };
}

/** Cut only the two end stones on a bias. All middle flags stay perpendicular to the run. */
function paveRun(batch: PavingBatch, from: Section, to: Section) {
  const { length, sectionAt } = straightRun(from, to);
  if (length < 2.4) {
    slab(batch, from, to, 1);
    return;
  }
  const count = Math.max(3, Math.round(length / 1.08));
  const pitch = length / count;
  const first = sectionAt(pitch), last = sectionAt(length - pitch);
  slab(batch, from, first, 1);
  slab(batch, first, last, count - 2);
  slab(batch, last, to, 1);
}

/** Fit a centred grid to a whole landing, including the chamfer where the front path widens. */
function paveLanding(batch: PavingBatch, edge: Vector2[], elevation: number, columns: number, rows: number) {
  const bounds = new Box2().setFromPoints(edge);
  const size = bounds.getSize(new Vector2());
  for (const face of ShapeUtils.triangulateShape(edge, [])) {
    const points = face.map(i => edge[i]);
    triangle(batch, points, elevation, pearl, points.map(({ x, y }) => [
      columns * (x - bounds.min.x) / size.x, rows * (y - bounds.min.y) / size.y, 5,
    ]));
  }
}

/** Finish both walks with flush basalt rails and a slim bronze reveal matching the motor court. */
export function addWalkSurfaces(batch: PavingBatch) {
  for (const path of site.paths) {
    const edge = outline(path.polygon);
    const bronze = inset(edge, stoneBand);
    const field = inset(edge, fieldInset);
    sideFaces(batch, edge, path.elevation, site.parcel.lawnElevation);
    border(batch, edge, bronze, path.elevation, basalt, 0);
    border(batch, bronze, field, path.elevation, brass, 0);
    if (path !== walk) {
      paveLanding(batch, field, path.elevation, 1, 4);
      continue;
    }
    const { sections, landing } = walkLayout(field);
    for (let i = 1; i < sections.length; i++) paveRun(batch, sections[i - 1], sections[i]);
    paveLanding(batch, landing, walk.elevation, 2, 3);
  }
}

/** Recess matching pairs of guides in the basalt. Leave the turning stones and both thresholds clear. */
export function fitWalkLights(trim: HouseTrim) {
  const { sections } = walkLayout(inset(outline(walk.polygon), stoneBand / 2));
  const y = walk.elevation;
  for (let i = 1; i < sections.length; i++) {
    const { axis, length, sectionAt } = straightRun(sections[i - 1], sections[i]);
    const inward = new Vector2(-axis.y, axis.x);
    const yaw = -Math.atan2(axis.y, axis.x);
    const count = Math.floor(length / 3.3);
    for (let k = 0; k < count; k++) {
      const pair = sectionAt(length * (k + 0.5) / count);
      for (const [side, light] of pair.entries()) {
        trim.block('lamp', '#dfbf8d', [light.x, y + 0.004, light.y], [0.42, 0.006, 0.036], yaw);
        light.addScaledVector(inward, side === 0 ? 0.21 : -0.21);
        trim.gradient('floor', [light.x, y + 0.009, light.y], 1.25, 0.98, 'pool', 0.42, false, yaw);
      }
    }
  }
}
