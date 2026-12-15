import { Vector3 } from 'three';
import { arrangeHotspots, type ScreenAnchor } from './arrangeHotspots';
import type { PavilionPoint } from './pavilionLayout';

export type PavilionView = 'all' | 'power' | 'water' | 'backup' | 'roof';

interface Study {
  center: PavilionPoint;
  extent: PavilionPoint;
  elevation: number;
  angle: number;
  devices?: readonly string[];
}

// Keep the sightline within each bay's front opening. A modest tilt reveals floor routes and service depth.
const STUDIES: Record<PavilionView, Study> = {
  all: { center: [1.9, 1.1, 0.4], extent: [9.7, 3.2, 4.1], elevation: 19, angle: -7 },
  power: { center: [-1.0, 1.0, -0.85], extent: [3.65, 2.62, 1.12], elevation: 10, angle: 4,
    devices: ['utility-battery', 'utility-energy', 'utility-light'] },
  water: { center: [1.83, 0.99, -0.28], extent: [1.88, 2.54, 1.94], elevation: 12, angle: -7,
    devices: ['utility-water', 'utility-water-heater'] },
  backup: { center: [4.78, 0.57, 0.04], extent: [3.15, 1.83, 1.85], elevation: 17, angle: -12,
    devices: ['utility-generator'] },
  roof: { center: [1.9, 1.28, 0.4], extent: [9.7, 3.5, 4.1], elevation: 28, angle: 21,
    devices: ['utility-solar', 'utility-shutter', 'utility-light', 'utility-generator'] },
};

/** Keep added devices discoverable in All, and only display relevant markers in a close-up. */
export function inPavilionView(view: PavilionView, id: string): boolean {
  return STUDIES[view].devices?.includes(id) ?? true;
}

/** Match the overlay bands while leaving the same view stable as readings and selections change. */
export function pavilionWindow(width: number, height: number) {
  const tall = width <= 520 && height >= 620;
  const top = tall ? 244 : width >= 685 ? 92 : height < 620 ? 70 : 152;
  const bottom = tall ? 139 : height <= 420 ? 114 : height <= 460 ? 131 : height <= 760 ? 178 : 234;
  return { top, bottom };
}

const ABOVE_EQUIPMENT = new Set(['utility-energy', 'utility-water-heater', 'utility-light', 'utility-solar']);

/** Keep markers off the equipment faces while their leader lines stay attached to the original mounts. */
export function arrangePavilionMarkers(anchors: ScreenAnchor[], view: PavilionView, width: number, height: number) {
  const distance = view === 'all' ? Math.min(62, width * 0.14) : 42;
  const targets = anchors.map(({ id, x, y }) => ({ id, x, y: y + (ABOVE_EQUIPMENT.has(id) ? -distance : distance) }));
  return arrangeHotspots(targets, width, height, pavilionWindow(width, height));
}

/** Fit a local box between the header and controls without changing the shared camera's projection. */
export function fitPavilionView(view: PavilionView, aspect: number, height?: number) {
  const { center, extent, elevation, angle } = STUDIES[view];
  const width = height ? Math.round(aspect * height) : 0;
  const { top, bottom } = height ? pavilionWindow(width, height) : { top: 0, bottom: 0 };
  // A short canvas still gets a usable minimum window if the display is collapsed or obscured.
  const available = height ? Math.max(0.35, 1 - (top + bottom) / height) : 1;
  const bias = height ? Math.max(-0.24, Math.min(0.24, (top - bottom) / height)) : 0;
  const halfFov = Math.PI / 5;
  const slope = Math.tan(halfFov);
  const pitch = elevation * Math.PI / 180;
  const yaw = angle * Math.PI / 180;
  const outward = new Vector3(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch));
  const right = new Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
  const up = new Vector3().crossVectors(outward, right);
  const radius = new Vector3(...extent).multiplyScalar(0.5);
  let distance = 0;
  // The nearest corner of a tilted roof can be much closer than its centre, especially on tablets.
  for (const x of [-radius.x, radius.x]) for (const y of [-radius.y, radius.y]) for (const z of [-radius.z, radius.z]) {
    const corner = new Vector3(x, y, z);
    const span = Math.max(Math.abs(corner.dot(right)) / aspect, Math.abs(corner.dot(up)) / available);
    distance = Math.max(distance, corner.dot(outward) + span / (slope * 0.925));
  }
  const target = new Vector3(...center);
  const eye = target.clone().addScaledVector(outward, distance);
  target.addScaledVector(up, bias * distance * slope);
  return { position: eye.toArray(), target: target.toArray() };
}
