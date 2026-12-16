import { Mesh, type Object3D } from 'three';
import { isBedroomTreatment } from '../bedroomTreatments';
import { AUTHORED_DEVICES, getRoom, type DeviceDefinition, type FloorId } from '../data';
import { canExploreInteriorLayout, canViewSceneDevice, type SceneAccess } from '../sceneAccess';
import { glazingRanges } from './houseWindows';
import { UPPER_ELEVATION, type HouseView } from './types';

/** Placed copies and the existing kitchen awning retain their own fixture renderer. */
export function isBedroomWindow(device: DeviceDefinition) {
  return device.kind === 'window' && isBedroomTreatment(device.id);
}

const windows = AUTHORED_DEVICES.filter(isBedroomWindow);

/** Stable across ordinary snapshots so opening a window never rebuilds the house model. */
export function bedroomWindowScope(access: SceneAccess) {
  if (!canExploreInteriorLayout(access)) return '';
  return windows.filter(device => canViewSceneDevice(access, device.id)).map(device => device.id).join('|');
}

/** Both plans cut below the glazing. An isolated plan may show only the active room's sashes. */
export function visibleBedroomWindows(access: SceneAccess, view: HouseView, floor: FloorId, roomId: string) {
  const complete = view === 'immersive' || view === 'exterior';
  const layout = canExploreInteriorLayout(access);
  if (complete && !layout) return [];
  return windows.filter(device => canViewSceneDevice(access, device.id)
    && (complete || (getRoom(device.roomId).floor === floor && (layout || device.roomId === roomId))));
}

/** Retire the exact granted GLB panes on a clone, preserving opaque overview glass and surrounding trim. */
export function prepareBedroomWindows(model: Object3D, scope: string) {
  if (!scope) return;
  const granted = new Set(scope.split('|'));
  for (const floor of ['ground', 'upper'] as const) {
    const glass = model.getObjectByName(floor + '--glass');
    if (!(glass instanceof Mesh) || !glass.visible || glass.userData.exteriorPrivacyMaterial) continue;
    const options = windows.filter(w => granted.has(w.id) && getRoom(w.roomId).floor === floor);
    if (!options.length) continue;
    const elevation = floor === 'upper' ? UPPER_ELEVATION : 0;
    const moving = glazingRanges(glass).filter(({ centre, width, height }) => options.some(device => {
      const [x, sill, z] = device.position;
      return Math.abs(centre.x - x) < 0.002 && Math.abs(centre.z - z) < 0.002
        && Math.abs(centre.y - elevation - sill - height / 2) < 0.002
        && Math.abs(width - device.dimensions[0]) < 0.002 && Math.abs(height - device.dimensions[1]) < 0.002;
    }));
    if (!moving.length) continue;
    const geometry = glass.geometry.clone();
    const excluded = new Uint8Array(geometry.getAttribute('position').count);
    for (const { start, end } of moving) excluded.fill(1, start, end);
    const index = geometry.getIndex();
    const retained: number[] = [];
    for (let i = 0; i < (index?.count ?? excluded.length); i += 3) {
      const a = index?.getX(i) ?? i, b = index?.getX(i + 1) ?? i + 1, c = index?.getX(i + 2) ?? i + 2;
      if (!(excluded[a] && excluded[b] && excluded[c])) retained.push(a, b, c);
    }
    geometry.setIndex(retained);
    glass.geometry = geometry;
    glass.userData.movingPaneStarts = moving.map(pane => pane.start);
  }
}

/** Only the two floor batches can own replacement indices. Their source geometry remains cached. */
export function disposeBedroomWindows(model: Object3D) {
  for (const floor of ['ground', 'upper']) {
    const glass = model.getObjectByName(floor + '--glass');
    if (glass instanceof Mesh && glass.userData.movingPaneStarts) glass.geometry.dispose();
  }
}
