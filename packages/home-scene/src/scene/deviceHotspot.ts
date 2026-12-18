import type { DeviceDefinition, ViewId } from '../data';
import { canExploreInteriorLayout, type SceneAccess } from '../sceneAccess';
import { suiteHotspot } from './bedroomWindowViews';
import { gardenSwitchAnchor } from './gardenBathPanel';
import { sectionHotspot } from './planSection';
import type { SuiteView } from './suiteViews';

/** Resolve one floor-local point for the touch target, leader line and 3D projection. */
export function deviceHotspot(
  device: DeviceDefinition, view: ViewId, access: SceneAccess, lens?: SuiteView,
): DeviceDefinition['hotspot'] {
  if (view === 'immersive' && lens?.id === device.roomId) {
    const panel = gardenSwitchAnchor(device);
    if (panel) return panel;
  }
  // In the close-up the vanity strips share the ceiling circuit and stay within reach.
  if (view === 'immersive' && lens?.id === 'ensuite-vanity' && device.id === 'lower-ensuite-light') return [2.3, 1.56, -1.8];
  if (view === 'immersive' && lens?.id === 'bath-vanity' && device.id === 'lower-bath-light') return [3.4, 1.56, -16];
  const point = view === 'ground' || view === 'upper' || view === 'lower' ? sectionHotspot(device) : suiteHotspot(device, lens);
  // Hall cupboards belong to the adjacent living/family room. Only an isolated room
  // needs the manifest's proxy at its edge. A furnished plan shows the actual door.
  if ((device.id === 'hall-storage-door' || device.id === 'upper-storage-door') && canExploreInteriorLayout(access)) {
    return [device.position[0], point[1], device.position[2]];
  }
  return point;
}
