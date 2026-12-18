import { FLOOR_LABELS, ROOMS, type RoomDefinition } from '../../../packages/home-scene/src/data';
import type { Room } from '../../store/useHomeStore';

/** Resolve visible display metadata only. Signed-in rooms require an explicit model binding. */
export function visibleRoomModel(room: Room, demo: boolean): RoomDefinition | undefined {
  const id = demo ? room.id : room.modelRoomId;
  return id ? ROOMS.find(candidate => candidate.id === id) : undefined;
}

/** Use one floor vocabulary for room cards, accessible pickers and placement reviews. */
export function roomLocation(room: RoomDefinition, outdoorLabel = 'Outside'): string {
  return room.outdoor ? outdoorLabel : `${FLOOR_LABELS[room.floor]} floor`;
}
