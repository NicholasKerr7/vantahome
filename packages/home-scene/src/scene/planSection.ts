import { isSmartCurtain } from '../bedroomTreatments';
import { BLINDS_GEOMETRY } from '../blinds';
import type { DeviceDefinition } from '../data';

/** Both floor models are sectioned 780 mm above their local finished floors. */
export const PLAN_WALL_HEIGHT = 0.78;
export const PLAN_DOOR_HEIGHT = PLAN_WALL_HEIGHT - 0.03;
export const PLAN_SILL = PLAN_WALL_HEIGHT + 0.01;
export const PLAN_SASH_HEIGHT = 0.36;
export const PLAN_WINDOW_HEAD = PLAN_SILL + PLAN_SASH_HEIGHT;
export const PLAN_BLIND_RAIL = PLAN_WINDOW_HEAD + 0.04;
export const PLAN_TRACK = PLAN_WINDOW_HEAD + 0.14;

type Point = DeviceDefinition['position'];

/** The kitchen counter is 947.5 mm high, above the standard wall cut. Clear its stone upstand. */
export function sectionSill(device: DeviceDefinition) {
  return device.id === 'kitchen-window' ? 0.99 : PLAN_SILL;
}

/** Hide the fixture and its moving details together, without affecting its marker or controls. */
export function abovePlanWall(device: DeviceDefinition): boolean {
  return device.mount === 'wall' && device.position[1] > PLAN_WALL_HEIGHT
    && (device.kind === 'ac' || device.kind === 'air' || device.kind === 'speaker');
}

/** Keep the original hinges. Fit each moving assembly to the corresponding plan opening. */
export function sectionPose(device: DeviceDefinition): { position: Point; scale: Point } | undefined {
  const [x, bottom, z] = device.position;
  const height = device.dimensions[1];
  switch (device.id) {
    case 'entry-door':
      return { position: device.position, scale: [1, PLAN_DOOR_HEIGHT / height, 1] };
    case 'kitchen-window': {
      // Scale depth as well as height so the top-hung sash keeps its true angle as it opens.
      const scale = PLAN_SASH_HEIGHT / height;
      return { position: [x, sectionSill(device), z], scale: [1, scale, scale] };
    }
    case 'master-blinds': {
      const drop = PLAN_BLIND_RAIL - PLAN_SILL;
      const scale = drop / (BLINDS_GEOMETRY.headrailHeight - bottom);
      return { position: [x, PLAN_SILL, z], scale: [1, scale, 1] };
    }
    default: return undefined;
  }
}

/** Terminate leader lines on the section instead of pointing into removed upper walls. */
export function sectionHotspot(device: DeviceDefinition): Point {
  const [x, y, z] = device.hotspot;
  if (abovePlanWall(device)) return [x, PLAN_WALL_HEIGHT, z];
  if (device.mount !== 'wall' || device.templateDeviceId) return device.hotspot;
  if (isSmartCurtain(device)) return [x, PLAN_TRACK, z];
  if (device.kind === 'window') return [x, sectionSill(device) + PLAN_SASH_HEIGHT / 2, z];
  if (device.id === 'master-blinds') return [x, PLAN_BLIND_RAIL, z];
  if (device.kind === 'door') return [x, Math.min(y, PLAN_WALL_HEIGHT), z];
  return device.hotspot;
}
