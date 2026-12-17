import type { DeviceDefinition, ViewId } from '../data';
import { canExploreInteriorLayout, type SceneAccess } from '../sceneAccess';
import { suiteHotspot } from './bedroomWindowViews';
import { sectionHotspot } from './planSection';
import type { SuiteView } from './suiteViews';

/** Resolve one floor-local point for the touch target, leader line and 3D projection. */
export function deviceHotspot(
  device: DeviceDefinition, view: ViewId, access: SceneAccess, lens?: SuiteView,
): DeviceDefinition['hotspot'] {
  const point = view === 'ground' || view === 'upper' ? sectionHotspot(device) : suiteHotspot(device, lens);
  // Hall cupboards belong to the adjacent living/family room. Only an isolated room
  // needs the manifest's proxy at its edge. A furnished plan shows the actual door.
  if ((device.id === 'hall-storage-door' || device.id === 'upper-storage-door') && canExploreInteriorLayout(access)) {
    return [device.position[0], point[1], device.position[2]];
  }
  return point;
}
