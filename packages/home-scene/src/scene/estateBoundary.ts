import { Group, Mesh, Vector2 } from 'three';
import site from '../site-layout.json';
import { createHouseTrim, type HouseTrim } from './houseTrim';
import { parcelGrade } from './parcelGrade';

const grade = site.parcel.lawnElevation;
const gate = site.runtime.gate;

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

/** Only the light falloff is dynamic. Blender supplies the fixtures and masonry. */
function addPier(trim: HouseTrim, run: Run, station: number, corner: boolean) {
  const { yaw, point } = run;
  const w = corner ? 0.468 : 0.364;
  const d = corner ? 0.444 : 0.345;
  trim.gradient('rear', point(station, -0.048, d / 2 + 0.004), w, 0.596, 'wash', 0.7, false, yaw);
  trim.gradient('floor', point(station, grade + 0.011, 0.68), 1.48, 1.81, 'pool', 0.54, false, yaw);
}

/** Project a single merged light wash onto the sloping boundary and arrival court. */
export function createEstateLighting(): Group {
  const trim = createHouseTrim();
  const lighting = new Group();
  lighting.name = 'estate-lighting';
  const vertices = site.parcel.vertices.map(([x, north]) => new Vector2(x, -north));
  // The gate cuts the first side into a short return and the long frontage.
  const frontage = course(vertices[0], vertices[1]);
  const side = site.runtime.pedestrianGate;
  addPier(trim, frontage, 0, true);
  for (const [index, corner] of vertices.entries()) {
    const end = vertices[(index + 1) % vertices.length];
    const start = index === 0 ? new Vector2(gate.openingEnd[0] + 4.31, gate.openingEnd[2]) : corner;
    const run = course(start, end);
    const bays = Math.round(run.length / 4.85);
    for (let i = 0; i < bays; i++) {
      const position = run.length * i / bays;
      addPier(trim, run, position, i === 0);
    }
  }
  const z = gate.openingStart[2];
  const left = side.centerX - side.openingWidth / 2;
  const right = side.centerX + side.openingWidth / 2;
  const middle = (right + gate.openingStart[0]) / 2;
  for (const [x, width] of [[left - 0.297, 0.594], [middle, gate.openingStart[0] - right], [gate.openingEnd[0] + 0.297, 0.594]]) {
    trim.gradient('road', [x, 0.722, z - 0.244], width + 0.012, 1.92, 'pool', 0.3);
    trim.gradient('floor', [x, -0.271, z - 0.4], 1.68, 0.74, 'pool', 0.38);
  }
  trim.gradient('road', [side.centerX, 1.296, z - 0.001], side.openingWidth, 1.01, 'wash', 0.31);
  trim.gradient('floor', [side.centerX, site.driveway.elevation + 0.012, z + 0.32], side.openingWidth, 1.73, 'pool', 0.43);
  trim.gradient('road', [gate.openingEnd[0] + 2.453, 0.417, z - 0.197], 2.96, 0.543, 'pool', 0.19);
  // The three short garden lanterns replace the old straight line of recessed path lights.
  for (const [x, north] of [[3, 5.38], [2.99, 10.83], [-0.78, 17.23]]) {
    trim.gradient('floor', [x, grade + 0.012, -north], 1.2, 1.2, 'pool', 0.5);
  }
  trim.build(lighting);
  const wash = lighting.getObjectByName('house-arrival-wash');
  if (wash instanceof Mesh) {
    const points = wash.geometry.getAttribute('position');
    for (let i = 0; i < points.count; i++) {
      points.setY(i, points.getY(i) + parcelGrade(points.getX(i)) - grade);
    }
  }
  return lighting;
}
