import type { Device, Room } from '../../store/useHomeStore';

/**
 * Prefix repeated names with their visible room in cross-room lists. Use only
 * the caller's permitted directory and keep original devices for saves and presets.
 */
export function labelSharedDeviceNames(devices: readonly Device[], rooms: readonly Room[]): Device[] {
  const roomNames = new Map(rooms.map(room => [room.id, room.name.trim()]));
  const firstRoom = new Map<string, string>();
  const sharedNames = new Set<string>();
  for (const device of devices) {
    if (!roomNames.get(device.roomId)) continue;
    const key = device.name.trim().toLowerCase();
    if (!firstRoom.has(key)) firstRoom.set(key, device.roomId);
    else if (firstRoom.get(key) !== device.roomId) sharedNames.add(key);
  }
  return devices.map(device => {
    const room = roomNames.get(device.roomId);
    return room && sharedNames.has(device.name.trim().toLowerCase())
      ? { ...device, name: `${room} · ${device.name}` }
      : device;
  });
}
