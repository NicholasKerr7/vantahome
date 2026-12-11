import { CurvePath, LineCurve3, QuadraticBezierCurve3, Vector3 } from 'three';
import { PAVILION_EQUIPMENT, PAVILION_ORIGIN, PAVILION_ROTATION, isPavilionDevice } from './pavilionLayout';
import { getDevice, getRoom } from '../data';
import type { PavilionEnergyFlow } from './pavilionEnergyFlow';

type Point = [number, number, number];
export type PavilionCircuitId = 'solar' | 'battery' | 'grid' | 'generator' | 'ground' | 'upper' | 'services';
export interface PavilionCableRoute {
  id: PavilionCircuitId;
  color: string;
  points: Point[];
}

/** Keep every raceway attached to the existing pavilion in the property's unchanged authored transform. */
export const PAVILION_TRANSFORM = {
  position: PAVILION_ORIGIN,
  rotation: [0, PAVILION_ROTATION, 0] as Point,
};
export const PAVILION_BUS_POSITION: Point = [-0.65, 1.91, -1.14];
export const PAVILION_PACKET_COUNT = 3;

/** Invert the authored pavilion rotation to anchor new routes to actual device positions. */
export function pavilionDevicePosition(id: string): Point {
  if (isPavilionDevice(id)) return [...PAVILION_EQUIPMENT[id].position];
  const device = getDevice(id);
  if (!device) throw new Error(`Missing pavilion equipment: ${id}`);
  const [x, y, z] = device.position;
  const [originX, , originZ] = PAVILION_TRANSFORM.position;
  const angle = PAVILION_TRANSFORM.rotation[1];
  return [
    (x - originX) * Math.cos(angle) - (z - originZ) * Math.sin(angle),
    y,
    (x - originX) * Math.sin(angle) + (z - originZ) * Math.cos(angle),
  ];
}

/** Fixed, schematic cable routing follows equipment surfaces; it is not an electrical installation plan. */
export function createPavilionCableRoutes(): PavilionCableRoute[] {
  const rearZ = -1.12;
  const floorY = -0.155;
  return [
    { id: 'solar', color: '#ffe3a3', points: [
      [-1.12, 2.40, rearZ], [-1.12, 2.05, rearZ], [-1.12, 1.98, rearZ],
    ] },
    { id: 'battery', color: '#c290ff', points: [
      [-1.66, 0.25, rearZ], [-1.52, 0.25, rearZ], [-1.52, 1.91, rearZ], [-1.29, 1.91, rearZ],
    ] },
    { id: 'grid', color: '#7edeea', points: [
      [-0.48, 2.40, rearZ], [-0.48, 1.98, rearZ],
    ] },
    { id: 'generator', color: '#f1b875', points: [
      [1.85, 1.05, -0.38], [1.85, 1.18, rearZ], [1.85, 2.04, rearZ],
      [-0.18, 2.04, rearZ], [-0.18, 1.98, rearZ],
    ] },
    ...(['ground', 'upper', 'services'] as const).map((id, index): PavilionCableRoute => {
      const x = -0.31 + index * 0.13;
      return { id, color: ['#b684ff', '#d5b5ff', '#998cfa'][index], points: [
        [-0.92 + index * 0.14, 1.81, -0.96],
        [x, 1.69 + index * 0.04, -0.96], [x, floorY, -0.96],
        [x, floorY, 1.72], [x + (index - 1) * 0.19, floorY, 2.28],
      ] };
    }),
  ];
}

/** Round conduit corners without overshooting short segments or clipping the adjacent equipment. */
export function roundedPavilionCurve(points: readonly Point[], radius = 0.10): CurvePath<Vector3> {
  if (points.length < 2 || points.some((point) => point.some((value) => !Number.isFinite(value)))) {
    throw new Error('Pavilion cable routes require at least two finite points.');
  }
  const vertices = points.map((point) => new Vector3(...point));
  const curve = new CurvePath<Vector3>();
  let cursor = vertices[0];
  for (let index = 1; index < vertices.length - 1; index += 1) {
    const vertex = vertices[index];
    const distance = Math.min(Math.max(radius, 0), vertex.distanceTo(vertices[index - 1]) * 0.4, vertex.distanceTo(vertices[index + 1]) * 0.4);
    const entrance = vertex.clone().lerp(vertices[index - 1], distance / Math.max(vertex.distanceTo(vertices[index - 1]), 1e-8));
    const exit = vertex.clone().lerp(vertices[index + 1], distance / Math.max(vertex.distanceTo(vertices[index + 1]), 1e-8));
    if (cursor.distanceToSquared(entrance) > 1e-12) curve.add(new LineCurve3(cursor, entrance));
    if (entrance.distanceToSquared(exit) > 1e-12) curve.add(new QuadraticBezierCurve3(entrance, vertex, exit));
    cursor = exit;
  }
  if (cursor.distanceToSquared(vertices.at(-1)!) > 1e-12) curve.add(new LineCurve3(cursor, vertices.at(-1)!));
  if (!curve.curves.length) throw new Error('Pavilion cable routes need a nonzero length.');
  return curve;
}

/** Lift the luminous inset just above its dark protective raceway, including the floor turn. */
export function pavilionCorePoints(points: readonly Point[]): Point[] {
  return points.map(([x, y, z]) => y < 0.02 ? [x, y + 0.033, z] : [x, y, z + 0.033]);
}

/** Sum supplied demand into three schematic exits without inferring wiring or requested-but-unserved power. */
export function pavilionCircuitPower(flow: PavilionEnergyFlow | null, id: PavilionCircuitId): { kw: number; direction: number } {
  if (!flow) return { kw: 0, direction: 0 };
  const source = flow.sources.find((entry) => entry.id === id);
  if (source) return { kw: source.kw, direction: source.direction === 'from-bus' ? -1 : source.direction === 'to-bus' ? 1 : 0 };
  let kw = 0;
  for (const room of flow.rooms) {
    const definition = getRoom(room.roomId);
    const group = definition.outdoor ? 'services' : definition.floor;
    if (group === id) kw += room.kw;
  }
  return { kw, direction: kw > 0.000001 ? 1 : 0 };
}
