import { PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { PAVILION_EQUIPMENT, PAVILION_ROOF_CORNERS, pavilionCamera, pavilionWorldPoint } from './pavilionLayout';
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
