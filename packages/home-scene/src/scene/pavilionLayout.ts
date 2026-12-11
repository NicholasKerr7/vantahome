import type { DeviceDefinition } from '../data';

export type PavilionPoint = [number, number, number];
export const PAVILION_ORIGIN: PavilionPoint = [1.1685, 0, 8.525];
export const PAVILION_ROTATION = 1.960082067006;
export const PAVILION_EQUIPMENT = {
  'utility-battery': { position: [-2.1, 0.94, -1.25], hotspot: [-2.1, 1.02, -0.96] },
  'utility-energy': { position: [-1.00, 1.04, -1.23], hotspot: [-1.00, 1.10, -0.98] },
  'utility-generator': { position: [1.85, 0.51, 0.10], hotspot: [1.85, 0.90, 0.61] },
  'utility-water': { position: [0.24, 0.45, -1.14], hotspot: [0.25, 0.56, -0.82] },
  'utility-water-heater': { position: [-2.61, 1.13, 0.35], hotspot: [-2.36, 1.3, 0.35] },
  'utility-solar': { position: [0, 2.57, 0], hotspot: [0, 2.75, 0] },
  'utility-light': { position: [-1, 2.25, 0], hotspot: [-1, 2.32, 0.30] },
  'utility-shutter': { position: [-1, 1.12, 1.49], hotspot: [-2.66, 1.05, 1.54] },
} satisfies Record<string, { position: PavilionPoint; hotspot: PavilionPoint }>;
export type PavilionDeviceId = keyof typeof PAVILION_EQUIPMENT;

// Equipment lights and housings share these coordinates so refinement never detaches a live indicator.
export const PAVILION_BATTERY_LEVELS = [0.25, 0.94, 1.63] as const;
export const PAVILION_INDICATORS = {
  battery: PAVILION_BATTERY_LEVELS.map((y): PavilionPoint => [-1.97, y + 0.17, -1.086]),
  inverter: [-0.92, 0.71, -1.026],
  generator: [1.43, 0.82, 0.635],
  heater: [-2.438, 1.16, 0.35],
} satisfies Record<string, PavilionPoint | PavilionPoint[]>;

/** Convert the reference layout into the property's unchanged authored coordinate system. */
export function pavilionWorldPoint([x, y, z]: PavilionPoint): PavilionPoint {
  return [PAVILION_ORIGIN[0] + x * Math.cos(PAVILION_ROTATION) + z * Math.sin(PAVILION_ROTATION), y,
    PAVILION_ORIGIN[2] - x * Math.sin(PAVILION_ROTATION) + z * Math.cos(PAVILION_ROTATION)];
}

/** Only the eight authored pavilion devices use this appearance; saved and added devices keep their identities. */
export function isPavilionDevice(id: string): id is PavilionDeviceId {
  return Object.hasOwn(PAVILION_EQUIPMENT, id);
}

/** Keep projected controls and practical lights attached to the upgraded device shells. */
export function presentPavilionDevice(device: DeviceDefinition): DeviceDefinition {
  if (!isPavilionDevice(device.id)) return device;
  const placement = PAVILION_EQUIPMENT[device.id];
  return { ...device, position: pavilionWorldPoint(placement.position), hotspot: pavilionWorldPoint(placement.hotspot) };
}

/** Fit the complete canopy and terrace ahead of the camera, including narrow portrait viewports. */
export function pavilionCamera(aspect: number): { position: PavilionPoint; target: PavilionPoint } {
  const safeAspect = Number.isFinite(aspect) && aspect > 0 ? aspect : 1;
  const distance = Math.max(6.1, 2.5 + 3.28 / (Math.tan(Math.PI / 5) * safeAspect));
  // Look just below the equipment midpoint: ceiling feeders remain visible and the terrace clears the readout.
  return { position: pavilionWorldPoint([0.16, 1.60, distance]), target: pavilionWorldPoint([0, 0.75, 0]) };
}
