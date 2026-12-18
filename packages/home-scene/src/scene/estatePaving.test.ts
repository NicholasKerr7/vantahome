import { Box3, Raycaster, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import site from '../site-layout.json';
import { houseWorldPoint } from '../housePose';
import { disposeEstateGrounds, fitEstateGrounds } from './estateGrounds';
import { landscapeMesh, loadLandscape } from './testing/loadLandscape';

describe('raised entrance, terrace and lower walkout', () => {
  it('keeps the textured court under the rail and removes the old walk and planting', async () => {
    const property = await loadLandscape();
    const court = landscapeMesh(property, 'estate-inlaid-paving');
    const rail = landscapeMesh(property, 'landscape-Site_Gate_metal');
    const down = new Raycaster(new Vector3(-9.79, 1, -22.37), new Vector3(0, -1, 0));
    const paving = down.intersectObject(court)[0];
    expect(paving.point.y).toBeCloseTo(site.driveway.elevation, 5);
    expect(down.intersectObject(rail)[0].point.y).toBeGreaterThan(paving.point.y);
    expect(court.material).toMatchObject({ map: expect.anything() });
    expect(court.geometry.getAttribute('uv').count).toBe(court.geometry.getAttribute('position').count);
    for (const name of ['landscape-Site_Paving', 'landscape-Site_Path', 'landscape-Luxury_device_limestone',
      'house-foundation-rosettes', 'house-foundation-stone']) {
      expect(property.getObjectByName(name)).toBeUndefined();
    }
  });

  it('connects the nine curved paving sections to the raised entry bridge and landing', async () => {
    const property = await loadLandscape();
    const walk = landscapeMesh(property, 'estate-garden');
    const court = landscapeMesh(property, 'estate-inlaid-paving');
    const deck = landscapeMesh(property, 'estate-lower-joinery');
    const [entryX, , entryZ] = houseWorldPoint([1.842, 0, -9.23]);
    const [terraceX, , terraceZ] = houseWorldPoint([16.667, 0, -8.741]);
    const down = new Raycaster(new Vector3(), new Vector3(0, -1, 0));
    const stations = [
      [-0.35, -14.65], [1.25, -14.88], [2.44, -15.75], [3.67, -17.08], [4.87, -18.23],
      [6.17, -18.68], [7.66, -18.73], [8.98, -18.73], [10.31, -18.73], [11.5, -18.73],
      [15, -18.73], [entryX, -18.73], [18.96, -16.4], [18.96, -12.1], [18.96, entryZ],
    ];
    let previous = site.driveway.elevation;
    for (const [x, z] of stations) {
      down.ray.origin.set(x, 0, z);
      const height = down.intersectObjects([walk, deck, court])[0]?.point.y;
      expect(height, 'path at ' + [x, z]).toBeGreaterThan(-0.3);
      expect(Math.abs(height - previous)).toBeLessThan(0.035);
      previous = height;
    }
    down.ray.origin.set(terraceX - 0.001, 0, terraceZ);
    expect(down.intersectObject(court)[0]?.point.y).toBeCloseTo(site.paths[1].elevation, 5);
  });

  it('preserves the two distinct walkable levels and the lower apartment under the existing house', async () => {
    const property = await loadLandscape();
    const detail = fitEstateGrounds(property, false, true);
    const balcony = landscapeMesh(detail, 'estate-balcony');
    const walkout = landscapeMesh(detail, 'estate-garden');
    const rooms = landscapeMesh(detail, 'estate-lower-interior');
    const down = new Raycaster(new Vector3(21, 0, -8), new Vector3(0, -1, 0));
    expect(down.intersectObject(balcony)[0]?.point.y).toBeCloseTo(-0.223, 3);
    expect(down.intersectObject(walkout)[0]?.point.y).toBeCloseTo(-3.09, 3);
    const bounds = new Box3().setFromObject(rooms);
    expect(bounds.min.y).toBeCloseTo(-3.05, 2);
    expect(bounds.max.y).toBeLessThan(-0.3);
    expect(bounds.min.x).toBeGreaterThan(15.76);
    expect(bounds.max.x).toBeLessThan(20.17);
    expect(rooms.userData.placementKeepOut).toBe(true);
    expect(landscapeMesh(detail, 'estate-terrace-grille').userData.placementKeepOut).toBe(true);
    disposeEstateGrounds(detail);
  });
});
