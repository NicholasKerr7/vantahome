import { AUTHORED_DEVICES, ROOMS } from '../../packages/home-scene/src/data';

// The original model registry predates the 180° house placement. Keep its IDs
// intact so a room grant, scene or schedule still targets the same fixtures.
const previousNames = new Map([
  ['bedroom-1', 'Northwest suite'], ['bath-1', 'Northwest bathroom'],
  ['bedroom-2', 'Northeast suite'], ['bath-2', 'Northeast bathroom'],
  ['bedroom-3', 'Southwest suite'], ['bath-3', 'Southwest bathroom'],
  ['bedroom-4', 'Southeast suite'], ['bath-4', 'Southeast bathroom'],
]);
const authoredRooms = new Map(ROOMS.map(room => [room.id, room]));
const authoredDevices = new Map(AUTHORED_DEVICES.map(device => [device.id, device]));

/** Match an authored simulation fixture to its room before translating older server defaults. */
export function matchesModelFixture(modelRoomId: string, modelDeviceId: string, kind: string): boolean {
  const device = authoredDevices.get(modelDeviceId);
  return device?.roomId === modelRoomId && device.kind === kind;
}

/** A household nickname or a label already migrated by the server always wins. */
export function modelRoomLabel(modelRoomId: string, name: string): string {
  return previousNames.get(modelRoomId) === name ? authoredRooms.get(modelRoomId)?.name ?? name : name;
}

/** Doors and closets originally included the room name. Never rewrite an arbitrary substring in a custom name. */
export function modelDoorLabel(modelRoomId: string, modelDeviceId: string, name: string): string {
  const previous = previousNames.get(modelRoomId);
  const room = authoredRooms.get(modelRoomId);
  const door = authoredDevices.get(modelDeviceId);
  if (!previous || !room || door?.kind !== 'door' || door.roomId !== modelRoomId
    || !door.name.startsWith(room.name + ' ')) return name;
  return name === previous + door.name.slice(room.name.length) ? door.name : name;
}
