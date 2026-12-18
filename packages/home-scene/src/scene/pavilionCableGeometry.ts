import { CurvePath, LineCurve3, QuadraticBezierCurve3, TubeGeometry, Vector3 } from 'three';
import { getRoom, isFloorId, type FloorId } from '../data';
import { PAVILION_ORIGIN, PAVILION_ROTATION, PAVILION_SW1, pavilionPlanPoint, type PavilionPoint } from './pavilionLayout';
import type { PavilionEnergyFlow, PavilionEnergySourceId } from './pavilionEnergyFlow';

export type PavilionCircuitId = PavilionEnergySourceId | 'inverter' | FloorId | 'services';
export interface PavilionCableRoute {
  id: PavilionCircuitId;
  color: string;
  points: PavilionPoint[];
}

/** Share the authored building transform with the animated insets, including isolated room views. */
export const PAVILION_TRANSFORM = {
  position: PAVILION_ORIGIN,
  rotation: [0, PAVILION_ROTATION, 0] as PavilionPoint,
};
export const PAVILION_BUS_POSITION = pavilionPlanPoint(1898, 3770, 2265);
export const PAVILION_BUS_SIZE: PavilionPoint = [2.928, 0.112, 0.240];
export const PAVILION_RACEWAY_RADIUS = 0.028;
export const PAVILION_FLOOR_Y = -0.2;
export const PAVILION_PACKET_COUNT = 3;
const MIN_VISIBLE_KW = 0.000001;

/** One gland per storey plus services. The four insets leave the board at 140 mm centres. */
export const PAVILION_OUTPUT_CHANNELS = [
  { id: 'lower', offset: -0.21, color: '#86e6c6' },
  { id: 'ground', offset: -0.07, color: '#bc88ff' },
  { id: 'upper', offset: 0.07, color: '#e2c6ff' },
  { id: 'services', offset: 0.21, color: '#9785ff' },
] as const;
export type PavilionOutputChannel = typeof PAVILION_OUTPUT_CHANNELS[number];

/** These signal paths follow P06 equipment surfaces and illustrate allocation, not installation wiring. */
export function createPavilionCableRoutes(): PavilionCableRoute[] {
  const [boardX, boardY, boardZ] = PAVILION_SW1;
  const outputs = PAVILION_OUTPUT_CHANNELS.map(({ id, offset, color }): PavilionCableRoute => {
    const x = boardX + offset;
    const terraceX = x + offset * 0.9;
    return { id, color, points: [
      [x, boardY - 0.68, boardZ + 0.06], [x, PAVILION_FLOOR_Y, boardZ + 0.06],
      [x, PAVILION_FLOOR_Y, 1.57], [terraceX, PAVILION_FLOOR_Y, 2.09],
      [terraceX, PAVILION_FLOOR_Y, 2.36],
    ] };
  });

  // Millimetres along the rear service rail align the solar and storage paths to INV1,
  // and the two firm sources to SW1. Ceiling collars remain visible with the roof lifted.
  return [
    { id: 'solar', color: '#ffe3a3', points: [
      pavilionPlanPoint(1890, 3660, 2540), pavilionPlanPoint(1890, 3660, 1750),
    ] },
    { id: 'battery', color: '#c290ff', points: [
      pavilionPlanPoint(1280, 3660, 450), pavilionPlanPoint(1410, 3660, 450),
      pavilionPlanPoint(1410, 3660, 2265), pavilionPlanPoint(1670, 3660, 2265),
      pavilionPlanPoint(1670, 3660, 1750),
    ] },
    { id: 'grid', color: '#7edeea', points: [
      pavilionPlanPoint(3100, 3660, 2540), pavilionPlanPoint(3100, 3660, 1980),
    ] },
    // Wrap the generator connection around the front of the wet bay. The small ramp
    // meets the equipment base while the rest of the run stays inlaid in the terrace.
    { id: 'generator', color: '#ffae5d', points: [
      pavilionPlanPoint(7730, 1880, 45), pavilionPlanPoint(7730, 1770, 45),
      pavilionPlanPoint(7730, 1660, 0), pavilionPlanPoint(7730, 610, 0),
      pavilionPlanPoint(3530, 610, 0), pavilionPlanPoint(3530, 3660, 0),
      pavilionPlanPoint(3530, 3660, 1720), pavilionPlanPoint(3350, 3660, 1720),
    ] },
    { id: 'inverter', color: '#fff2dc', points: [
      pavilionPlanPoint(2130, 3660, 1750), pavilionPlanPoint(2130, 3660, 2265),
      pavilionPlanPoint(2880, 3660, 2265), pavilionPlanPoint(2880, 3660, 1980),
    ] },
    ...outputs,
  ];
}

/** Round conduit corners without overshooting short segments or clipping the adjacent equipment. */
export function roundedPavilionCurve(points: readonly PavilionPoint[], radius = 0.10): CurvePath<Vector3> {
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
export function pavilionCorePoints(points: readonly PavilionPoint[]): PavilionPoint[] {
  return points.map(([x, y, z], i) => {
    const floor = y < 0;
    // Offset both axes at a wall-to-floor elbow so the inset never dives inside its sleeve.
    const wall = !floor || points[i - 1]?.[1] > 0 || points[i + 1]?.[1] > 0;
    return [x, y + (floor ? 0.024 : 0), z + (wall ? 0.024 : 0)];
  });
}

/** Spend vertices on bends instead of long straight runs. The UVs and markers below use the
 * real distance of each ring, preserving constant signal speed through every turn.
 */
export class PavilionCableSweep extends CurvePath<Vector3> {
  readonly distances = [0];

  /** One span suffices for a straight section. A quarter turn gets eight smooth subdivisions. */
  constructor(path: CurvePath<Vector3>) {
    super();
    this.curves = path.curves;
    const ends = path.getCurveLengths();
    const total = path.getLength();
    for (const [index, part] of this.curves.entries()) {
      const start = ends[index - 1] ?? 0;
      const steps = part instanceof LineCurve3 ? 1 : 8;
      for (let i = 1; i <= steps; i += 1) {
        this.distances.push((start + (ends[index] - start) * i / steps) / total);
      }
    }
  }

  /** TubeGeometry requests equally spaced ring indices for both vertices and tangents. */
  override getUtoTmapping(u: number): number {
    const ring = u * (this.distances.length - 1);
    const index = Math.floor(ring);
    const next = this.distances[index + 1] ?? 1;
    return this.distances[index] + (next - this.distances[index]) * (ring - index);
  }

  /** Use the same sampling for the dark sleeve, bright filament and soft spill. */
  tube(radius: number, sides: number): TubeGeometry {
    const tube = new TubeGeometry(this, this.distances.length - 1, radius, sides, false);
    const uv = tube.getAttribute('uv');
    for (let i = 0; i < uv.count; i += 1) uv.setX(i, this.distances[Math.floor(i / (sides + 1))]);
    return tube;
  }
}

/** Short ceiling drops carry one legible marker, while long floor paths have at most three. */
export function pavilionPacketCount(length: number): number {
  return Math.max(1, Math.min(PAVILION_PACKET_COUNT, Math.round(length / 1.1)));
}

/** Normalize low, inactive or inconsistent source readings before showing a directional signal. */
function signedSource(flow: PavilionEnergyFlow, id: PavilionEnergySourceId): number {
  const source = flow.sources.find((entry) => entry.id === id);
  if (!source?.active || !Number.isFinite(source.kw) || source.kw <= MIN_VISIBLE_KW) return 0;
  if (source.direction === 'from-bus') return -source.kw;
  return source.direction === 'to-bus' ? source.kw : 0;
}

/** Only net conversion crosses INV1 to SW1. PV-to-battery charging stays on the DC side.
 * The load circuits count actual supplied power, so waiting demand never lights a cable.
 */
export function pavilionCircuitPower(flow: PavilionEnergyFlow | null, id: PavilionCircuitId): { kw: number; direction: number } {
  if (!flow) return { kw: 0, direction: 0 };
  let power = 0;
  if (id === 'inverter') {
    power = signedSource(flow, 'solar') + signedSource(flow, 'battery');
  } else if (isFloorId(id) || id === 'services') {
    for (const room of flow.rooms) {
      const definition = getRoom(room.roomId);
      const group = definition.outdoor ? 'services' : definition.floor;
      if (group === id) power += room.kw;
    }
  } else {
    power = signedSource(flow, id);
  }
  if (!Number.isFinite(power) || Math.abs(power) <= MIN_VISIBLE_KW) return { kw: 0, direction: 0 };
  return { kw: Math.abs(power), direction: Math.sign(power) };
}
