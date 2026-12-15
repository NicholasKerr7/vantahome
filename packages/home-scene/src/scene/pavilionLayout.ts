import { fitPavilionView, type PavilionView } from './pavilionViews';
import type { DeviceDefinition } from '../data';

export type PavilionPoint = [number, number, number];
export const PAVILION_ORIGIN: PavilionPoint = [1.1685, 0, 8.525];
export const PAVILION_ROTATION = 1.960082067006;

/** Map P06 plan millimetres (right, back, above finished floor) into the original local metre axes. */
export function pavilionPlanPoint(x: number, y: number, height: number): PavilionPoint {
  return [(x - 2950) / 1000, (height - 200) / 1000, (2450 - y) / 1000];
}

export const PAVILION_SW1 = pavilionPlanPoint(2990, 3680, 1300);
export const PAVILION_CENTER = pavilionPlanPoint(4850, 2050, 0);
export const PAVILION_EQUIPMENT = {
  'utility-battery': { position: pavilionPlanPoint(850, 3685, 1140), hotspot: [-2.1, 0.94, -1.05] },
  'utility-energy': { position: pavilionPlanPoint(1950, 3662, 1240), hotspot: [-1, 1.15, -1.01] },
  'utility-generator': { position: pavilionPlanPoint(7730, 2520, 622.5), hotspot: [4.78, 0.51, 0.45] },
  'utility-water': { position: pavilionPlanPoint(4780, 3430, 400), hotspot: [1.83, 0.46, -0.6] },
  'utility-water-heater': { position: pavilionPlanPoint(5530, 2175, 1330), hotspot: [2.39, 1.23, 0.275] },
  'utility-solar': { position: pavilionPlanPoint(4850, 2050, 3265), hotspot: [1.9, 3.17, 0.4] },
  'utility-light': { position: pavilionPlanPoint(2760, 2100, 2509), hotspot: [-0.19, 2.24, 0.35] },
  'utility-shutter': { position: pavilionPlanPoint(1460, 960, 1150), hotspot: [-2.74, 0.61, 1.55] },
} satisfies Record<string, { position: PavilionPoint; hotspot: PavilionPoint }>;
export type PavilionDeviceId = keyof typeof PAVILION_EQUIPMENT;

// Tiny face insets follow the same local axes as each cabinet.
export const PAVILION_BATTERY_LEVELS = [0.25, 0.94, 1.63] as const;
export const PAVILION_INDICATORS = {
  battery: PAVILION_BATTERY_LEVELS.map((y): PavilionPoint => [-1.864, y + 0.208, -1.08]),
  inverter: [-1, 0.794, -1.033],
  generator: [5.055, 0.49, 0.417],
  heater: [2.422, 1.15, 0.275],
} satisfies Record<string, PavilionPoint | PavilionPoint[]>;

interface PavilionPose {
  position: PavilionPoint;
  scale: number;
}

export const PAVILION_DETAIL: PavilionPose = { position: PAVILION_ORIGIN, scale: 1 };

/** Convert local metres into the same rotated frame used by the building and its attached controls. */
export function pavilionWorldPoint([x, y, z]: PavilionPoint, pose = PAVILION_DETAIL): PavilionPoint {
  const { position, scale } = pose;
  const cos = Math.cos(PAVILION_ROTATION), sin = Math.sin(PAVILION_ROTATION);
  return [position[0] + scale * (x * cos + z * sin), position[1] + scale * y,
    position[2] + scale * (z * cos - x * sin)];
}

// The overview uses a compact representation. Anchor near the front edge so the paving still
// reaches the terrace and the base meets the lawn. Keep the original P06 frame for inspection.
const SITE_SCALE = 0.72;
const [anchorX, anchorY, anchorZ] = pavilionPlanPoint(1300, 0, -25);
const inset = 1 - SITE_SCALE;
export const PAVILION_SITE: PavilionPose = {
  position: pavilionWorldPoint([anchorX * inset, anchorY * inset, anchorZ * inset]),
  scale: SITE_SCALE,
};

/** Only the eight authored pavilion devices use this appearance; saved and added devices keep their identities. */
export function isPavilionDevice(id: string): id is PavilionDeviceId {
  return Object.hasOwn(PAVILION_EQUIPMENT, id);
}

/** Keep projected controls and practical lights attached to the upgraded device shells. */
export function presentPavilionDevice(device: DeviceDefinition, pose = PAVILION_DETAIL): DeviceDefinition {
  if (!isPavilionDevice(device.id)) return device;
  const placement = PAVILION_EQUIPMENT[device.id];
  return { ...device, position: pavilionWorldPoint(placement.position, pose), hotspot: pavilionWorldPoint(placement.hotspot, pose) };
}

// Rain falls in the property scene, where it must stop at the smaller roof.
export const PAVILION_ROOF_CORNERS = [0, 9700].flatMap((x) =>
  [0, 4100].map((y) => pavilionWorldPoint(pavilionPlanPoint(x, y, 3290), PAVILION_SITE)));

/** Author the camera locally so the existing property orientation never changes. */
export function pavilionCamera(aspect: number, view: PavilionView = 'all', height?: number, pose = PAVILION_DETAIL) {
  const fitted = fitPavilionView(view, Number.isFinite(aspect) && aspect > 0 ? aspect : 1, height);
  return { position: pavilionWorldPoint(fitted.position, pose), target: pavilionWorldPoint(fitted.target, pose) };
}
