import { Matrix4 } from 'three';
import { PLAN_SASH_HEIGHT, PLAN_WINDOW_HEAD } from './planSection';
import { getRoom, type DeviceDefinition } from '../data';
import { openingFraction } from './deviceMotion';
import { UPPER_ELEVATION } from './types';

export const SASH_FINISHES = {
  rail: { color: '#293238', roughness: 0.37, metalness: 0.55 },
  brass: { color: '#cba06a', roughness: 0.26, metalness: 0.74 },
  pane: { color: '#72939f', roughness: 0.16, metalness: 0.24, transparent: true, opacity: 0.48, depthWrite: false },
} as const;
export type SashFinish = keyof typeof SASH_FINISHES;
export interface SashPart {
  id: string;
  finish: SashFinish;
  hinge: Matrix4;
  local: Matrix4;
}

/** Two glazed leaves clear the fixed 54 mm centre mullion and share one motor per opening. */
export function createSashParts(devices: readonly DeviceDefinition[], complete: boolean) {
  const parts: SashPart[] = [];
  for (const device of devices) {
    const [width, height] = device.dimensions;
    const [x, sill, z] = device.position;
    const elevation = complete && getRoom(device.roomId).floor === 'upper' ? UPPER_ELEVATION : 0;
    // A plan represents the awning as a short section on top of the 780 mm cut wall.
    const drop = complete ? height - 0.12 : PLAN_SASH_HEIGHT;
    const leaf = width / 2 - 0.07;
    const head = complete ? elevation + sill + height - 0.06 : PLAN_WINDOW_HEAD;
    const hinge = new Matrix4().makeTranslation(x, head, z).multiply(new Matrix4().makeRotationY(device.rotation[1]));
    for (const side of [-1, 1]) {
      const axis = side * (width / 4 - 0.003);
      /** Precompose offsets from the hinge for a single instanced box. */
      function box(finish: SashFinish, dx: number, y: number, dz: number, w: number, h: number, depth: number) {
        const local = new Matrix4().makeTranslation(axis + dx, y, dz).multiply(new Matrix4().makeScale(w, h, depth));
        parts.push({ id: device.id, finish, hinge, local });
      }
      box('pane', 0, -drop / 2, 0, leaf - 0.042, drop - 0.06, 0.013);
      for (const edge of [-1, 1]) {
        box('rail', edge * (leaf / 2 - 0.011), -drop / 2, 0, 0.022, drop - 0.06, 0.036);
        box('rail', 0, -drop / 2 + edge * (drop / 2 - 0.015), 0, leaf, 0.03, 0.036);
      }
      box('brass', 0, -drop + 0.035, 0.022, 0.035, 0.064, 0.012);
      box('brass', -side * 0.049, -drop + 0.043, 0.041, 0.124, 0.017, 0.023);
      box('brass', 0, -0.017, -0.019, leaf - 0.012, 0.006, 0.003);
    }
  }
  return parts;
}

const tilt = new Matrix4();

/** Local +Z faces the room. Rotate outward around the head, leaving the interior shade clear. */
export function sashMatrix(part: SashPart, level: number, result = new Matrix4()) {
  return result.copy(part.hinge).multiply(tilt.makeRotationX(openingFraction(level) * Math.PI / 3)).multiply(part.local);
}
