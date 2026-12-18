import { getDevice, getRoom, type RoomDefinition } from '../data';
import type { SimulationDevicePlacement } from '../devicePlacement';
import { HOUSE_SCENE_BOUNDS } from '../houseBounds';
import { parcelSurfaceHeight } from '../scene/parcelGrade';
import { getRoomDoor } from '../roomDoors';

/** The v1 storage contract in migration 026 remains readable across old and current clients. */
export const HOUSE_PLACEMENT_EXCLUSION_BOUNDS = [-0.7, 17.3, -16.9, 0.7] as const;
/** New placements must also clear the rotated house, including its porch and roof overhangs. */
export const CURRENT_HOUSE_EXCLUSION_BOUNDS = [HOUSE_SCENE_BOUNDS.min[0], HOUSE_SCENE_BOUNDS.max[0], HOUSE_SCENE_BOUNDS.min[2], HOUSE_SCENE_BOUNDS.max[2]] as const;
const SAVED_ENVELOPES = [HOUSE_PLACEMENT_EXCLUSION_BOUNDS] as const;
const DRAFT_ENVELOPES = [...SAVED_ENVELOPES, CURRENT_HOUSE_EXCLUSION_BOUNDS] as const;

// Migration 025 stores Bedroom 2 fixtures relative to the original partition.
// Its A101 correction extended the visible room while leaving v1 payloads in circulation.
const originalFront = -12.856;

/** Match the deployed placement catalog even when the visible floor reaches a newer wall. */
export function placementRoomBounds(room: RoomDefinition): RoomDefinition['bounds'] {
  if (room.id !== 'bedroom-2' || !room.bounds) return room.bounds;
  const [left, right, back] = room.bounds;
  return [left, right, back, originalFront];
}

/** Project the v1 storage pose onto the sloping lawn or corrected bedroom wall without rewriting saves. */
export function presentedPosition(placement: SimulationDevicePlacement): [number, number, number] {
  const [x, y, z] = placement.position;
  if (placement.modelRoomId === 'grounds') return [x, parcelSurfaceHeight(x, z), z];
  if (placement.modelRoomId !== 'bedroom-2' || placement.mount !== 'wall' || placement.rotationY !== -Math.PI) {
    return [x, y, z];
  }
  const front = getRoom('bedroom-2').bounds![3];
  const width = getDevice(placement.templateId)!.dimensions[0];
  const door = getRoomDoor('bedroom-2-closet-door')!;
  const jamb = door.position[0] - door.width / 2 - 0.09;
  return [Math.min(x, jamb - width / 2 - 0.04), y, z + front - originalFront];
}

/** The nearest clear point may lie at a corner shared by two overlapping envelopes.
 * Check each projection and intersection so snapping away from one never enters the other.
 */
export function clearHouse(
  x: number, z: number, xMargin: number, zMargin: number, purpose: 'saved' | 'draft',
): [number, number] {
  const envelopes = purpose === 'saved' ? SAVED_ENVELOPES : DRAFT_ENVELOPES;
  const edges = envelopes.map(([left, right, back, front]) =>
    [left - xMargin, right + xMargin, back - zMargin, front + zMargin] as const);
  const xs = [x, ...edges.flatMap(([left, right]) => [left, right])];
  const zs = [z, ...edges.flatMap(([, , back, front]) => [back, front])];
  let nearest: [number, number] = [x, z];
  let distance = Infinity;
  for (const nextZ of zs) {
    for (const nextX of xs) {
      if (edges.some(([left, right, back, front]) => nextX > left && nextX < right && nextZ > back && nextZ < front)) continue;
      const gap = (x - nextX) ** 2 + (z - nextZ) ** 2;
      if (gap === 0) return [x, z];
      if (gap < distance) {
        nearest = [nextX, nextZ];
        distance = gap;
      }
    }
  }
  return nearest;
}
