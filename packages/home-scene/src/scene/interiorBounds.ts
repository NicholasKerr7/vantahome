import { fittedRooms, type FittedRoom } from './roomViews';
import { getRoom } from '../data';
import { guestBaths, guestBedrooms, type GuestRoomId } from './guestFinishes';

type Rect = [number, number, number, number];

// These rooms match their rectangular grants exactly. Never pad into the stairwell.
const measuredBounds = Object.fromEntries([...guestBedrooms, ...guestBaths, ...fittedRooms].map((id) => {
  const room = getRoom(id);
  if (room.id !== id || !room.bounds) throw new Error('Missing room bounds for ' + id);
  return [id, room.bounds];
})) as Record<GuestRoomId | FittedRoom, Rect>;

// Interior wall faces [left, right, back, front] in metres. The two kitchen rectangles meet at the opening.
export const interiorBounds = {
  ...measuredBounds,
  living: [4.876, 10.52, -11.492, -7.072],
  dining: [10.52, 14.477, -10.434, -7.072],
  kitchen: [12.726, 16.53, -14.38, -10.434],
  master: [7.457, 12.476, -16.545, -11.745],
  dressing: [5.16, 7.27, -15.97, -11.74],
  spa: [3.059, 4.971, -15.96, -11.745],
} as const;
