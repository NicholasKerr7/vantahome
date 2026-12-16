import {
  BufferGeometry, Color, CubicBezierCurve, CurvePath, Float32BufferAttribute, LineCurve,
  Mesh, MeshStandardMaterial, Vector2, type Group,
} from 'three';
import site from '../site-layout.json';
import { BRASS, GRAPHITE, SHADOW, type HouseTrim } from './houseTrim';

const gate = site.runtime.pedestrianGate;
const halfWidth = gate.openingWidth / 2;
const road = -site.road.bounds[2];
const apron = site.runtime.gate.openingStart[2] - road;
const tread = new Vector2(1.842, -9.23); // West edge of the floating step in addEntryVeranda.
const flags = ['#ddceb4', '#d9cbb6', '#e4d7c0', '#dac9ae', '#dfd1ba'];

/** Hold a straight landing through the gate swing, then skirt the motor court's bronze medallion. */
function walkRoute() {
  const route = new CurvePath<Vector2>();
  const landing = new Vector2(gate.centerX, -21.45);
  const shoulder = new Vector2(-10.12, -18);
  const approach = new Vector2(-7.38, -11.925);
  const turn = new Vector2(-4.65, -10.2);
  const crossing = new Vector2(-2.4, turn.y);
  route.add(new LineCurve(new Vector2(gate.centerX, road), landing));
  route.add(new CubicBezierCurve(landing, new Vector2(landing.x, -20.39), new Vector2(-10.57, -19), shoulder));
  route.add(new LineCurve(shoulder, approach));
  route.add(new CubicBezierCurve(approach, new Vector2(-6.89, -10.84), new Vector2(-5.96, turn.y), turn));
  route.add(new LineCurve(turn, crossing));
  route.add(new CubicBezierCurve(crossing, new Vector2(-0.85, turn.y), new Vector2(-0.38, tread.y), new Vector2(1, tread.y)));
  route.add(new LineCurve(new Vector2(1, tread.y), tread));
  return route;
}

/** Clear the original rail and raised kerb, easing down to a near-flush crossing before the veranda. */
function elevation(distance: number) {
  const start = site.apron.elevation + 0.006;
  if (distance < apron) return start + (gate.thresholdY - start) * distance / apron;
  const descent = Math.min(1, Math.max(0, (distance - 5.7) / 3.2));
  return gate.thresholdY + descent * (site.driveway.elevation + 0.018 - gate.thresholdY);
}

/** CurvePath parameterizes its constituent curves by length. Measure every light and flag in metres. */
function station(route: CurvePath<Vector2>, distance: number) {
  const t = Math.min(1, distance / route.getLength());
  const centre = route.getPoint(t);
  const tangent = route.getTangent(t);
  const normal = new Vector2(tangent.y, -tangent.x);
  const y = elevation(distance);
  /** Offset from the centreline without pinching the inside of a curve. */
  function point(offset: number, rise = 0): [number, number, number] {
    return [centre.x + normal.x * offset, y + rise, centre.y + normal.y * offset];
  }
  return { point, yaw: -Math.atan2(tangent.y, tangent.x) };
}

type Station = ReturnType<typeof station>;

/** Place recessed diffusers on the outer basalt band using the existing dimmable arrival circuit. */
function addGuide(trim: HouseTrim, { point, yaw }: Station) {
  const edge = -halfWidth + 0.056;
  trim.block('metal', SHADOW, point(edge, 0.002), [0.294, 0.009, 0.074], yaw);
  trim.block('lamp', '#f5dba5', point(edge, 0.007), [0.242, 0.006, 0.032], yaw);
  trim.gradient('floor', point(edge + 0.125, 0.012), 1.14, 0.89, 'pool', 0.42, false, yaw);
}

/** Batch the continuous stone skirt, brass borders and radiating flag joints into one static surface. */
export function addEstateWalk(trim: HouseTrim, detail: Group) {
  const route = walkRoute();
  const positions: number[] = [], colors: number[] = [], indices: number[] = [];
  const color = new Color();
  let previous = station(route, 0);

  /** Duplicate only the seams between finishes to keep the vertical skirt and inlays sharp. */
  function span(distance: number, stone: string) {
    const next = station(route, distance);
    /** Wind a cross-section strip upwards, or outwards for a vertical edge. */
    function band(a: number, b: number, tint: string, low = 0, high = 0) {
      const first = positions.length / 3;
      positions.push(...previous.point(a, low), ...previous.point(b, high), ...next.point(a, low), ...next.point(b, high));
      color.set(tint);
      for (let i = 0; i < 4; i++) colors.push(color.r, color.g, color.b);
      indices.push(first, first + 2, first + 1, first + 1, first + 2, first + 3);
    }
    const edge = halfWidth;
    band(-edge, -edge, '#61554a', -0.145);
    band(-edge, -edge + 0.102, GRAPHITE);
    band(-edge + 0.102, -edge + 0.124, BRASS);
    band(-edge + 0.124, -edge + 0.14, '#756352');
    band(-edge + 0.14, edge - 0.14, stone);
    band(edge - 0.14, edge - 0.124, '#756352');
    band(edge - 0.124, edge - 0.102, BRASS);
    band(edge - 0.102, edge, GRAPHITE);
    band(edge, edge, '#61554a', 0, -0.145);
    previous = next;
  }

  // A complete sill at the road and whole, evenly sized limestone flags through the last step.
  const lip = elevation(0) - site.road.elevation;
  trim.block('stone', '#776b5c', [gate.centerX, site.road.elevation + lip / 2, road + 0.012],
    [gate.openingWidth, lip, 0.024]);
  span(apron, '#c0b29d');
  const length = route.getLength() - apron;
  const count = Math.round(length / 0.72);
  const pitch = length / count;
  for (let i = 0; i < count; i++) {
    const start = apron + i * pitch;
    span(start + 0.014, '#786b5d');
    for (let slice = 1; slice <= 3; slice++) span(start + pitch * slice / 3, flags[i % flags.length]);
    const middle = start + pitch / 2;
    if (i % 3 === 1 && middle > 2.5) addGuide(trim, station(route, middle));
  }

  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  const walk = new Mesh(geometry, new MeshStandardMaterial({ vertexColors: true, roughness: 0.71 }));
  walk.name = 'estate-pedestrian-walk';
  walk.receiveShadow = true;
  detail.add(walk);
}
