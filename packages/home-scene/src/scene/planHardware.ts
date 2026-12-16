import { Box3, Euler, Matrix4, Vector3 } from 'three';
import { AUTHORED_DEVICES, type DeviceDefinition } from '../data';
import { getDeviceFixtureGeometry } from './deviceGeometry';
import { abovePlanWall } from './planSection';

/** Match the actual baked envelope, including AC louvers that extend past the housing. */
function bakedBounds(device: DeviceDefinition): Box3 {
  const bounds = new Box3();
  const partBox = new Box3();
  for (const part of getDeviceFixtureGeometry(device)?.parts ?? []) {
    if (part.role !== 'static') continue;
    partBox.setFromCenterAndSize(new Vector3(...part.position), new Vector3(...part.size));
    bounds.union(partBox);
  }
  const mount = new Matrix4().makeRotationFromEuler(new Euler(...device.rotation)).setPosition(...device.position);
  // The local shells are axis-aligned. Allow 1 mm for the GLB's vertex precision after rotation.
  return bounds.applyMatrix4(mount).expandByScalar(0.001);
}

/** Limit the section to active rooms and baked parts. The living speaker is rebuilt in the gallery. */
export function planHardwareBounds(rooms: ReadonlySet<string | null>): Box3[] {
  return AUTHORED_DEVICES
    .filter((device) => rooms.has(device.roomId) && device.id !== 'living-speaker'
      && (abovePlanWall(device) || device.id === 'master-blinds'))
    .map(bakedBounds);
}
