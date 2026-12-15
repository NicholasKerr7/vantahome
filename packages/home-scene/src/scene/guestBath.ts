import type { InteriorBuilder, Point } from './interiorBuilder';
import type { GuestBathId } from './guestFinishes';
import { guestShower, type ShowerWall } from './guestBathShower';
import { guestVanity, suspendedPan, type MirrorShape } from './guestBathVanity';

interface Wall { x: number; z: number; yaw: number }
interface WetRoom {
  vanity: Wall & { width: number; shape: MirrorShape };
  wc: Wall;
  shower: Wall & ShowerWall;
}

const south = Math.PI, west = Math.PI / 2, east = -west;
// All anchors face along their local +Z. WCs sit below the low south windows. The two end
// entrances on the east side need the shower on the left to preserve the hinged door sweep.
export const bathLayout: Record<GuestBathId, WetRoom> = {
  'bath-1': {
    vanity: { x: 4.595, z: -14.546, yaw: south, width: 1.028, shape: 'porthole' },
    wc: { x: 5.504, z: -14.546, yaw: south },
    shower: { x: 6.785, z: -15.305, yaw: east, width: 1.518, depth: 0.867, screen: 'right' },
  },
  'bath-2': {
    vanity: { x: 6.937, z: -13.512, yaw: west, width: 1.16, shape: 'arch' },
    wc: { x: 6.937, z: -14.605, yaw: west },
    shower: { x: 6.937, z: -15.554, yaw: west, width: 1.02, depth: 1.677, screen: 'return' },
  },
  'bath-3': {
    vanity: { x: 8.079, z: -0.076, yaw: south, width: 0.856, shape: 'oval' },
    wc: { x: 8.926, z: -0.076, yaw: south },
    shower: { x: 10.2, z: -0.9145, yaw: east, width: 1.677, depth: 0.869, screen: 'right' },
  },
  'bath-4': {
    vanity: { x: 11.824, z: -0.076, yaw: south, width: 1.038, shape: 'facet' },
    wc: { x: 12.733, z: -0.076, yaw: south },
    shower: { x: 10.352, z: -1.0615, yaw: west, width: 1.971, depth: 0.882, screen: 'left' },
  },
  'bath-6': {
    vanity: { x: 8.171, z: -0.183, yaw: south, width: 0.877, shape: 'capsule' },
    wc: { x: 9.047, z: -0.183, yaw: south },
    shower: { x: 10.393, z: -0.999, yaw: east, width: 1.632, depth: 0.881, screen: 'right' },
  },
  'bath-7': {
    vanity: { x: 11.89, z: -0.183, yaw: south, width: 0.858, shape: 'chamfer' },
    wc: { x: 12.679, z: -0.183, yaw: south },
    shower: { x: 10.588, z: -1.1515, yaw: west, width: 1.937, depth: 0.829, screen: 'left' },
  },
};

// Stagger lenses along the clear side of each screen. Neither view requires an open door.
export const bathViews: Record<GuestBathId, { eye: Point; aim: Point; showerEye: Point; showerAim: Point }> = {
  'bath-1': {
    eye: [5.14, 1.38, -15.93], aim: [4.68, 1.21, -14.615],
    showerEye: [4.568, 1.41, -15.712], showerAim: [6.62, 1.292, -15.3],
  },
  'bath-2': {
    eye: [8.457, 1.38, -14.046], aim: [7.03, 1.2, -13.55],
    showerEye: [8.44, 1.435, -14.047], showerAim: [7.2, 1.225, -15.463],
  },
  'bath-3': {
    eye: [8.598, 1.38, -1.619], aim: [8.156, 1.21, -0.125],
    showerEye: [8.081, 1.405, -1.405], showerAim: [10.12, 1.29, -0.94],
  },
  'bath-4': {
    eye: [11.537, 1.405, -1.889], aim: [11.873, 1.21, -0.187],
    showerEye: [12.759, 1.418, -1.344], showerAim: [10.59, 1.115, -1.03],
  },
  'bath-6': {
    eye: [8.7, 1.37, -1.69], aim: [8.239, 1.215, -0.246],
    showerEye: [8.2, 1.405, -1.445], showerAim: [10.22, 1.3, -1.03],
  },
  'bath-7': {
    eye: [11.764, 1.39, -1.98], aim: [11.93, 1.185, -0.215],
    showerEye: [12.771, 1.432, -1.294], showerAim: [10.863, 1.166, -1.072],
  },
};

/** Project short, soft shadows under the suspended vanity and pan in the local floor plane. */
export function bathShadowFootprints(id: GuestBathId): [number, number, number, number, number, number][] {
  const { vanity, wc } = bathLayout[id];
  return [vanity, wc].map(({ x, z, yaw }, i) => {
    const w = i ? 0.153 : vanity.width * 0.45, d = i ? 0.242 : 0.186;
    const offset = i ? 0.296 : 0.235;
    return [x + offset * Math.sin(yaw), z + offset * Math.cos(yaw), yaw === south ? w : d,
      yaw === south ? d : w, 0.188, i ? 0.51 : 0.55];
  });
}

/** Place every fitting from the measured room walls rather than moving the plan or its plumbing openings. */
export function addGuestBath(b: InteriorBuilder, id: GuestBathId) {
  const { vanity, wc, shower } = bathLayout[id];
  b.local(vanity.x, vanity.z, vanity.yaw, () => guestVanity(b, id, vanity.width, vanity.shape));
  b.local(wc.x, wc.z, wc.yaw, () => suspendedPan(b, id));
  b.local(shower.x, shower.z, shower.yaw, () => guestShower(b, id, shower));
}
