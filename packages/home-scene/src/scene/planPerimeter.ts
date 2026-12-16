import type { BufferGeometry } from 'three';
import type { RoomDefinition } from '../data';
import { interiorBounds } from './interiorBounds';
import { bevel, halfWidth, sectionCaps } from './planCorners';

type Bounds = NonNullable<RoomDefinition['bounds']>;
const thickness = 2 * halfWidth;
// The upper rooms allow an extra 22 mm for plaster, and dining stops 28 mm shy of the front wall.
const finishAllowance = 0.03;
// Single-precision end faces can land a few microns inside a room after the bevel is subtracted.
const endpointTolerance = 0.00001;

/** Keep the two arms of the open kitchen separate so the neighbouring rooms stay excluded. */
export function planFootprints(room: RoomDefinition): Bounds[] {
  if (!room.bounds || room.outdoor) return [];
  if (room.id !== 'kitchen') return [room.bounds];
  const [left, right, back, front] = room.bounds;
  return [
    [left, interiorBounds.dining[1], interiorBounds.dining[2], front],
    [interiorBounds.kitchen[0], right, back, interiorBounds.kitchen[3]],
  ];
}

/** Return plain masonry only along the assigned room's edges. Never reuse a shared face or fill a doorway. */
export function roomPerimeter(geometry: BufferGeometry, room: RoomDefinition) {
  const caps = sectionCaps(geometry);
  const runs: { x: number; z: number; width: number; depth: number }[] = [];
  for (const [left, right, back, front] of planFootprints(room)) {
    for (const cap of caps) {
      const horizontal = Math.abs(cap.front - cap.back + 2 * bevel - thickness) < 0.001;
      const vertical = Math.abs(cap.right - cap.left + 2 * bevel - thickness) < 0.001;
      if (!horizontal && !vertical) continue;
      const centre = horizontal ? (cap.back + cap.front) / 2 : (cap.left + cap.right) / 2;
      const near = horizontal ? back : left;
      const far = horizontal ? front : right;
      if (Math.min(Math.abs(centre - near + halfWidth), Math.abs(centre - far - halfWidth)) > finishAllowance) continue;

      // Let horizontal runs cover the ends of perpendicular walls. Clip shared runs at the room corners.
      const allowance = room.floor === 'upper' ? 0.022 : 0;
      const min = horizontal ? left : back;
      const max = horizontal ? right : front;
      const start = (horizontal ? cap.left : cap.back) - bevel;
      const end = (horizontal ? cap.right : cap.front) + bevel;
      if (end <= min || start >= max) continue;
      const from = horizontal && start <= min + endpointTolerance ? min - thickness - allowance : Math.max(start, min - allowance);
      const to = horizontal && end >= max - endpointTolerance ? max + thickness + allowance : Math.min(end, max + allowance);
      const middle = (from + to) / 2;
      runs.push(horizontal
        ? { x: middle, z: centre, width: to - from, depth: thickness }
        : { x: centre, z: middle, width: thickness, depth: to - from });
    }
  }
  return runs;
}
