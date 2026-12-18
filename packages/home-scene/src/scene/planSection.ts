import { isSmartCurtain } from '../bedroomTreatments';
import { BLINDS_GEOMETRY } from '../blinds';
import type { DeviceDefinition } from '../data';
import { getDeviceFixtureGeometry } from './deviceGeometry';

/** All floor models are sectioned 780 mm above their local finished floors. */
export const PLAN_WALL_HEIGHT = 0.78;
export const PLAN_DOOR_HEIGHT = PLAN_WALL_HEIGHT - 0.03;
export const PLAN_SILL = PLAN_WALL_HEIGHT + 0.01;
export const PLAN_SASH_HEIGHT = 0.36;
export const PLAN_WINDOW_HEAD = PLAN_SILL + PLAN_SASH_HEIGHT;
export const PLAN_BLIND_RAIL = PLAN_WINDOW_HEAD + 0.04;
export const PLAN_TRACK = PLAN_WINDOW_HEAD + 0.14;

type Point = DeviceDefinition['position'];

// Leave a small reveal under the wall cap. Both appliances retain their actual footprint.
export const PLAN_APPLIANCE_TOP = PLAN_WALL_HEIGHT - 0.01;
export const PLAN_FRIDGE_DISPLAY = 0.555;
const stackBase = 0.02;
const trayHeight = 0.018;
export const PLAN_STACK = {
  trayHeight,
  machineHeight: (PLAN_APPLIANCE_TOP - stackBase - trayHeight) / 2,
  drumScale: 0.55,
  drumX: -0.102,
  panelX: 0.168,
  displayRise: 0.048,
} as const;

/** Keep the drum, its contents and the display registered to the same half of the stack. */
export function planMachineCentre(id: string) {
  const offset = id === 'laundry-dryer' ? PLAN_STACK.machineHeight + trayHeight : 0;
  return stackBase + offset + PLAN_STACK.machineHeight / 2;
}

/** Only the screen is live. Move its local centre onto the compact bezel, keeping the original depth. */
function applianceReadout(device: DeviceDefinition, offsetX: number, y: number, scaleY = 1) {
  const screen = getDeviceFixtureGeometry(device)?.parts.find(part => part.role === 'display');
  if (!screen) return undefined;
  const [x, , z] = device.position;
  const position: Point = [x + offsetX - screen.position[0], y - screen.position[1] * scaleY, z];
  const scale: Point = [1, scaleY, 1];
  return { position, scale };
}

/** The kitchen counter is 947.5 mm high, above the standard wall cut. Clear its stone upstand. */
export function sectionSill(device: DeviceDefinition) {
  return device.id === 'kitchen-window' ? 0.99 : PLAN_SILL;
}

/** Hide the fixture and its moving details together, without affecting its marker or controls. */
export function abovePlanWall(device: DeviceDefinition): boolean {
  return device.mount === 'wall' && device.position[1] > PLAN_WALL_HEIGHT
    && (device.kind === 'ac' || device.kind === 'air' || device.kind === 'speaker');
}

/** Align moving assemblies and live readouts with their cutaway counterparts. */
export function sectionPose(device: DeviceDefinition): { position: Point; scale: Point } | undefined {
  const [x, bottom, z] = device.position;
  const height = device.dimensions[1];
  switch (device.id) {
    case 'lower-kitchen-fridge':
      return { position: device.position, scale: [1, 0.351, 1] };
    case 'lower-lounge-tv':
      return { position: [x, 0.54, z], scale: [1, 0.48, 1] };
    case 'kitchen-fridge':
      return applianceReadout(device, 0.14, PLAN_FRIDGE_DISPLAY, 0.68);
    case 'laundry-washer':
    case 'laundry-dryer':
      return applianceReadout(device, PLAN_STACK.panelX, planMachineCentre(device.id) + PLAN_STACK.displayRise);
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
  // The awning sash and drapery are sectioned within the lower GLB itself.
  if (device.id === 'lower-kitchen-window') return [x, 0.56, z];
  if (device.id === 'lower-bedroom-curtains') return [x, 0.766, z];
  if (device.roomId.startsWith('lower-')) return [x, Math.min(y, PLAN_WALL_HEIGHT), z];
  if (device.id === 'kitchen-fridge') return [x, PLAN_APPLIANCE_TOP, z];
  if (device.id === 'laundry-washer' || device.id === 'laundry-dryer') {
    return [device.position[0] + PLAN_STACK.drumX, planMachineCentre(device.id), device.position[2] + 0.415];
  }
  if (abovePlanWall(device)) return [x, PLAN_WALL_HEIGHT, z];
  if (device.mount !== 'wall' || device.templateDeviceId) return device.hotspot;
  if (isSmartCurtain(device)) return [x, PLAN_TRACK, z];
  if (device.kind === 'window') return [x, sectionSill(device) + PLAN_SASH_HEIGHT / 2, z];
  if (device.id === 'master-blinds') return [x, PLAN_BLIND_RAIL, z];
  if (device.kind === 'door') return [x, Math.min(y, PLAN_WALL_HEIGHT), z];
  return device.hotspot;
}
