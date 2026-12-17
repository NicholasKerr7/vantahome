import { getDevice, getRoom, type DeviceDefinition } from '../data';
import { HOUSE_POSE, houseWorldPoint } from '../housePose';
import siteLayout from '../site-layout.json';
import { getDeviceFixtureGeometry } from './deviceGeometry';

type Point = DeviceDefinition['position'];
type DeviceFrame = typeof HOUSE_POSE;

/** Preserve the orientation of a site fixture remounted at a new anchor. */
function relocate(id: string, target: Point): DeviceFrame {
  const [x, y, z] = getDevice(id)!.position;
  return { position: [target[0] - x, target[1] - y, target[2] - z], rotation: [0, 0, 0] };
}

const site: DeviceFrame = { position: [0, 0, 0], rotation: [0, 0, 0] };
// The driveway camera retains its westward view from the former kitchen wall.
// Keep the sprinkler on open lawn, clear of the new porch and the approach.
const driveCamera = relocate('drive-camera', [3.283, 2.48, -6.45]);
const sprinkler = relocate('grounds-sprinkler', [24, -0.35, -5.2]);
// Seat the original path lantern on the lawn outside the diagonal turn off the motor court.
const arrivalBollard = relocate('grounds-light', [-0.41, siteLayout.parcel.lawnElevation, -17.02]);

/** A grounds control can be attached to the masonry even though it has no indoor room grant. */
export function deviceFrame(device: DeviceDefinition): DeviceFrame {
  if (!getRoom(device.roomId).outdoor || device.id === 'terrace-camera' || device.id === 'utility-gas-meter') return HOUSE_POSE;
  if (device.id === 'drive-camera') return driveCamera;
  if (device.id === 'grounds-sprinkler') return sprinkler;
  if (device.id === 'grounds-light') return arrivalBollard;
  return site;
}

/** Match projected anchors and practical lights to the same frame as the animated assembly. */
export function deviceWorldPoint(device: DeviceDefinition, point: Point): Point {
  const frame = deviceFrame(device);
  if (frame === HOUSE_POSE) return houseWorldPoint(point);
  const [x, y, z] = frame.position;
  return [x + point[0], y + point[1], z + point[2]];
}

/** Bollards are anchored at grade. Emit from their lantern while keeping the usual ceiling clearance elsewhere. */
export function practicalLightPoint(device: DeviceDefinition, elevation: number): Point {
  const [x, y, z] = device.position;
  const offset = device.model === 'bollard'
    ? getDeviceFixtureGeometry(device)?.parts.find(part => part.role === 'glow')?.position[1] ?? device.dimensions[1] / 2
    : -0.08;
  return deviceWorldPoint(device, [x, y + elevation + offset, z]);
}
