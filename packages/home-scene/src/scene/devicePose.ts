import { getRoom, type DeviceDefinition } from '../data';
import { HOUSE_POSE, houseWorldPoint } from '../housePose';
import { getDeviceFixtureGeometry } from './deviceGeometry';

type Point = DeviceDefinition['position'];
type DeviceFrame = typeof HOUSE_POSE;

// Outdoor fixtures in the edited landscape are already in world coordinates.
const site: DeviceFrame = { position: [0, 0, 0], rotation: [0, 0, 0] };

/** A grounds control can be attached to the masonry even though it has no indoor room grant. */
export function deviceFrame(device: DeviceDefinition): DeviceFrame {
  if (!getRoom(device.roomId).outdoor || device.id === 'utility-gas-meter') return HOUSE_POSE;
  return site;
}

/** Match projected anchors and practical lights to the same frame as the animated assembly. */
export function deviceWorldPoint(device: DeviceDefinition, point: Point): Point {
  return deviceFrame(device) === HOUSE_POSE ? houseWorldPoint(point) : point;
}

/** Bollards are anchored at grade. Emit from their lantern while keeping the usual ceiling clearance elsewhere. */
export function practicalLightPoint(device: DeviceDefinition, elevation: number): Point {
  const [x, y, z] = device.position;
  const offset = device.model === 'bollard'
    ? getDeviceFixtureGeometry(device)?.parts.find(part => part.role === 'glow')?.position[1] ?? device.dimensions[1] / 2
    : -0.08;
  return deviceWorldPoint(device, [x, y + elevation + offset, z]);
}
