import { Group, PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { getDevice } from '../data';
import {
  PAVILION_DETAIL, PAVILION_EQUIPMENT, PAVILION_ROOF_CORNERS, PAVILION_ROTATION, PAVILION_SITE,
  pavilionCamera, pavilionWorldPoint, presentPavilionDevice,
} from './pavilionLayout';
import { arrangePavilionMarkers, inPavilionView, pavilionWindow } from './pavilionViews';
import { projectHotspotAnchors } from './arrangeHotspots';
import { isInsideWeatherParcel, weatherLandingHeight, weatherWindLandingHeight } from './weatherGeometry';

describe('P06 sightlines', () => {
  it.each([[294, 310], [334, 475], [390, 619], [414, 698], [760, 860], [710, 639], [907, 697]])(
    'keeps the cutaway, bay close-ups and roof controls reachable in a %i by %i canvas',
    (width, height) => {
      for (const view of ['all', 'power', 'water', 'backup', 'roof'] as const) {
        const camera = new PerspectiveCamera(72, width / height, 0.08, 500);
        const frame = pavilionCamera(camera.aspect, view, height);
        camera.position.set(...frame.position);
        camera.lookAt(...frame.target);
        camera.updateMatrixWorld(true);
        const anchors = Object.entries(PAVILION_EQUIPMENT).filter(([id]) => inPavilionView(view, id))
          .map(([id, device]) => ({ id, world: new Vector3(...pavilionWorldPoint(device.hotspot)) }));
        const projected = projectHotspotAnchors(anchors, camera, { width, height });
        expect(projected.map(({ id }) => id), view).toEqual(anchors.map(({ id }) => id));
        const insets = pavilionWindow(width, height);
        const placed = Object.values(arrangePavilionMarkers(projected, view, width, height));
        for (const [index, [x, y]] of placed.entries()) {
          expect(y).toBeGreaterThanOrEqual(insets.top + 22);
          expect(y).toBeLessThanOrEqual(height - insets.bottom - 22);
          for (const [px, py] of placed.slice(index + 1)) expect(Math.hypot(x - px, y - py)).toBeGreaterThanOrEqual(44);
        }
      }
    },
  );

  it('keeps the reduced terrace grounded and connected to the existing approach', () => {
    const left = new Vector3(...pavilionWorldPoint([-2.95, -0.2, 2.45], PAVILION_SITE));
    const right = new Vector3(...pavilionWorldPoint([6.75, -0.2, 2.45], PAVILION_SITE));
    expect(left.distanceTo(right)).toBeCloseTo(6.984);
    expect(PAVILION_DETAIL.scale).toBe(1);
    expect(pavilionWorldPoint([0, -0.4, 0], PAVILION_SITE)[1]).toBeLessThanOrEqual(-0.35);
    // The original walkway ends inside the apron, just below the finished floor.
    const building = new Group();
    building.position.set(...PAVILION_SITE.position);
    building.rotation.y = PAVILION_ROTATION;
    building.scale.setScalar(PAVILION_SITE.scale);
    for (const [x, z] of [[2.485, 2.248], [2.777, 1.521]]) {
      const end = new Vector3(...pavilionWorldPoint([x, -0.212, z]));
      expect(left.y - end.y).toBeCloseTo(0.005, 4);
      const local = building.worldToLocal(end);
      expect(local.x).toBeGreaterThan(-2.95);
      expect(local.x).toBeLessThan(6.75);
      expect(local.z).toBeGreaterThan(-1.65);
      expect(local.z).toBeLessThan(2.45);
    }
  });

  it.each([PAVILION_SITE, PAVILION_DETAIL])('aligns all eight fixtures and markers at scale $scale', (pose) => {
    const building = new Group();
    building.position.set(...pose.position);
    building.rotation.y = PAVILION_ROTATION;
    building.scale.setScalar(pose.scale);
    for (const [id, mount] of Object.entries(PAVILION_EQUIPMENT)) {
      const device = presentPavilionDevice(getDevice(id)!, pose);
      for (const field of ['position', 'hotspot'] as const) {
        const expected = building.localToWorld(new Vector3(...mount[field]));
        expect(expected.distanceTo(new Vector3(...device[field]))).toBeLessThan(1e-8);
      }
    }
  });

  it('extends rain interception over the full rotated standby bay inside the original lot', () => {
    for (const [x, y, z] of PAVILION_ROOF_CORNERS) {
      expect(isInsideWeatherParcel(x, z)).toBe(true);
      expect(weatherLandingHeight(x, z)).toBeGreaterThan(y);
      for (const bearing of [0, 90, 180, 270]) {
        expect(weatherWindLandingHeight(x, z, 55, bearing)).toBeGreaterThan(y);
      }
    }
  });
});
