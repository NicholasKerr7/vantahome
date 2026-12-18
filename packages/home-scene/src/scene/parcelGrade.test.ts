import { Raycaster, Vector3 } from 'three';
import { landscapeMesh, loadLandscape } from './testing/loadLandscape';
import { describe, expect, it } from 'vitest';
import { PARCEL_GRADE_BREAKS, parcelGrade, parcelSurfaceHeight } from './parcelGrade';

describe('terrain from the revised Blender property', () => {
  it.each([
    [-13.88, -0.35], [7.831818, -0.35], [10.97, -1.0404], [18.55, -2.708],
    [20.65, -3.17], [21.8, -3.17], [22.25, -3.17], [34.02, -4.17045], [34.71, -4.2291],
  ])('matches the authored ground profile at site X %s', (x, elevation) => {
    expect(parcelGrade(x)).toBeCloseTo(elevation, 5);
  });

  it('joins both ramps to the level landings continuously', () => {
    for (const x of PARCEL_GRADE_BREAKS) expect(parcelGrade(x - 0.00001)).toBeCloseTo(parcelGrade(x + 0.00001), 5);
  });

  it('matches the actual Blender bank, bridge and side terrace where a fixture can be placed', async () => {
    const scene = await loadLandscape();
    const surfaces = ['landscape-Site_Lawn', 'estate-garden', 'estate-balcony'].map(name => landscapeMesh(scene, name));
    const ray = new Raycaster(new Vector3(), new Vector3(0, -1, 0));
    for (const [x, z] of [[9, -20.72], [10.97, -20.72], [17.3, -19.96], [16, -19.5], [21.3, -6], [22.15, -6]]) {
      ray.ray.origin.set(x, 0, z);
      expect(ray.intersectObjects(surfaces)[0]?.point.y, `site ${x}, ${z}`).toBeCloseTo(parcelSurfaceHeight(x, z), 4);
    }
  });

  it('distinguishes the raised walks from adjacent open lawn', () => {
    expect(parcelSurfaceHeight(16, -19.5)).toBeCloseTo(-0.223);
    expect(parcelSurfaceHeight(16, -22)).toBeCloseTo(parcelGrade(16));
    expect(parcelSurfaceHeight(21.5, -8)).toBeCloseTo(-0.223);
    expect(parcelSurfaceHeight(22, -8)).toBeCloseTo(-3.17);
  });
});
