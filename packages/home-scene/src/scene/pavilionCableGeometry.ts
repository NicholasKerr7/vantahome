import { CurvePath, LineCurve3, QuadraticBezierCurve3, Vector3 } from 'three';
import { getDevice, getRoom } from '../data';
import type { PavilionEnergyFlow } from './pavilionEnergyFlow';

type Point = [number, number, number];
export type PavilionCircuitId = 'solar' | 'battery' | 'grid' | 'generator' | 'ground' | 'upper' | 'services';
export interface PavilionCableRoute {
  id: PavilionCircuitId;
  color: string;
  points: Point[];
}

/** Keep every raceway attached to the existing pavilion without moving exported equipment. */
export const PAVILION_TRANSFORM = {
  position: [1.1685, 0, 8.525] as Point,
  rotation: [0, 1.960082067006, 0] as Point,
};
export const PAVILION_BUS_POSITION: Point = [-0.86, 1.84, -1.16];
export const PAVILION_PACKET_COUNT = 3;

/** Invert the authored pavilion rotation to anchor new routes to actual device positions. */
export function pavilionDevicePosition(id: string): Point {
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
  const battery = pavilionDevicePosition('utility-battery');
  const generator = pavilionDevicePosition('utility-generator');
  const solar = pavilionDevicePosition('utility-solar');
  const rearZ = -1.12;
  const floorY = -0.155;
  return [
    { id: 'solar', color: '#ffe3a3', points: [
      [-2.34, solar[1] - 0.08, -1.18], [-2.34, 2.08, rearZ],
      [-1.38, 2.08, rearZ], [-1.38, 1.87, rearZ],
    ] },
    { id: 'battery', color: '#c290ff', points: [
      [battery[0] + 0.45, battery[1] + 0.72, rearZ],
      [-1.44, battery[1] + 0.72, rearZ], [-1.44, 1.64, rearZ],
      [-1.08, 1.64, rearZ], [-1.08, 1.80, rearZ],
    ] },
    { id: 'grid', color: '#7edeea', points: [
      [-2.59, floorY, -1.30], [-2.59, 2.25, -1.30],
      [-0.65, 2.25, rearZ], [-0.65, 1.87, rearZ],
    ] },
    { id: 'generator', color: '#f1b875', points: [
      [generator[0] - 0.70, generator[1] + 0.37, generator[2] - 0.24],
      [generator[0] - 0.70, 0.17, rearZ], [1.13, 0.17, rearZ],
      [1.13, 2.04, rearZ], [-0.34, 2.04, rearZ], [-0.34, 1.87, rearZ],
    ] },
    ...(['ground', 'upper', 'services'] as const).map((id, index): PavilionCableRoute => {
      const x = -1.40 + index * 0.14;
      return { id, color: ['#b684ff', '#d5b5ff', '#998cfa'][index], points: [
        [-1.05 + index * 0.15, 1.77, -0.99],
        [x, 1.55 - index * 0.10, -0.99], [x, floorY, -0.99],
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
