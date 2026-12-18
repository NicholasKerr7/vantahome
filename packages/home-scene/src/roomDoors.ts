import source from './room-doors.json';

/** Architectural openings measured from the editable Blender house, in floor-local metres. */
export interface RoomDoor {
  id: string;
  name: string;
  roomId: string;
  floor: 'ground' | 'upper';
  security: 'interior' | 'exterior';
  layout: 'hinged' | 'double' | 'bifold';
  position: [number, number, number];
  yaw: number;
  width: number;
  height: number;
  hinge: -1 | 1;
  swing: -1 | 1;
  /** Measured stop for a nearby wall, projecting handle or window trim. */
  stopDegrees?: number;
  /** Original baked leaf coordinates, retained for GLB validation even when A101 corrects the opening. */
  sourceName: string;
  sourceBounds: [[number, number, number], [number, number, number]];
}

export const ROOM_DOORS: readonly RoomDoor[] = source as RoomDoor[];
const doorsById = new Map(ROOM_DOORS.map((door) => [door.id, door]));

interface LowerDoor {
  id: string;
  roomId: string;
  security: RoomDoor['security'];
  layout: 'pocket' | 'sliding' | 'hinged';
}

// The walkout uses separate Blender assemblies. Keep their access rules explicit,
// independent of mutable device labels and the geometry of the other floors.
const lowerDoors: readonly LowerDoor[] = [
  { id: 'lower-lounge-door', roomId: 'lower-lounge', security: 'exterior', layout: 'sliding' },
  { id: 'lower-kitchen-door', roomId: 'lower-kitchen', security: 'exterior', layout: 'hinged' },
  { id: 'lower-bedroom-door', roomId: 'lower-bedroom', security: 'interior', layout: 'pocket' },
  { id: 'lower-guest-door', roomId: 'lower-guest', security: 'interior', layout: 'pocket' },
  { id: 'lower-ensuite-door', roomId: 'lower-ensuite', security: 'interior', layout: 'pocket' },
  { id: 'lower-bath-door', roomId: 'lower-bath', security: 'interior', layout: 'pocket' },
];

/** Resolve a lower-level opening without assigning it a hinged upper-storey mesh. */
export function getLowerDoor(id: string | null | undefined): LowerDoor | undefined {
  return lowerDoors.find((door) => door.id === id);
}

/** Resolve only authored door identities; names and user-entered device metadata confer no access. */
export function getRoomDoor(id: string | null | undefined): RoomDoor | undefined {
  return id ? doorsById.get(id) : undefined;
}

/** Interior opening controls are distinct from exterior entry and physical lock permissions. */
export function isInteriorRoomDoor(id: string | null | undefined): boolean {
  return (getRoomDoor(id) ?? getLowerDoor(id))?.security === 'interior';
}

/** Clamp the rendered pose, including malformed or missing persisted values. */
export function roomDoorAngle(door: RoomDoor, percent: number, hinge = door.hinge): number {
  const fraction = Number.isFinite(percent) ? Math.min(100, Math.max(0, percent)) / 100 : 0;
  if (fraction === 0) return 0;
  // Folding leaves stop just short of parallel to avoid coplanar surfaces at full opening.
  const sweep = door.layout === 'bifold' ? Math.PI * 0.48 : (door.stopDegrees ?? 90) * Math.PI / 180;
  return -hinge * door.swing * sweep * fraction;
}
