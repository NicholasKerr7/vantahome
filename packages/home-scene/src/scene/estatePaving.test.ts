import { readFileSync } from 'node:fs';
import { Group, Mesh, Raycaster, Texture, Vector2, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { describe, expect, it } from 'vitest';
import plan from '../site-layout.json';
import { houseWorldPoint } from '../housePose';
import { fitEstateGrounds } from './estateGrounds';
import { disposeHouseDetail } from './houseExterior';
import { addHousePlanting } from './housePlanting';
import { addEstatePaving } from './estatePaving';
import { disposePavilionReplacement, replaceBakedPavilion } from './pavilionReplacement';

/** The site polygons use plan northings; their absolute area is unchanged by the world Z reflection. */
function planArea(polygon: number[][]) {
  return Math.abs(polygon.reduce((sum, [x, y], i) => {
    const [nextX, nextY] = polygon[(i + 1) % polygon.length];
    return sum + x * nextY - y * nextX;
  }, 0)) / 2;
}

/** Test the actual slab heights, including the recessed approach after removing the retired pavilion. */
async function loadLandscape() {
  const bytes = readFileSync(new URL('../../public/models/landscape.glb', import.meta.url));
  const loader = new GLTFLoader().register(() => ({ name: 'GeometryOnly', loadTexture: async () => new Texture() }));
  return (await loader.parseAsync(Uint8Array.from(bytes).buffer, '')).scene;
}

describe('estate paving', () => {
  it('keeps all mitres on the traced footprint in one batch and leaves the rail and thresholds clear', async () => {
    const original = await loadLandscape();
    const site = original.clone(true);
    replaceBakedPavilion(site);
    const detail = new Group();
    addEstatePaving(site, detail);
    expect(detail.children).toHaveLength(1);
    const mesh = detail.children[0];
    if (!(mesh instanceof Mesh)) throw new Error('Missing motor-court surface');
    const positions = mesh.geometry.getAttribute('position');
    const courses = mesh.geometry.getAttribute('course');
    expect(courses.count).toBe(positions.count);
    expect(positions.count / 3).toBeLessThan(160);
    const areas = new Map<number, number>();
    const a = new Vector3(), b = new Vector3(), c = new Vector3();
    for (let i = 0; i < positions.count; i += 3) {
      a.fromBufferAttribute(positions, i);
      b.fromBufferAttribute(positions, i + 1);
      c.fromBufferAttribute(positions, i + 2);
      expect(a.y).toBe(b.y);
      expect(a.y).toBe(c.y);
      const area = b.sub(a).cross(c.sub(a)).y / 2;
      expect(area).toBeGreaterThan(0);
      const elevation = Math.round(a.y * 1000);
      areas.set(elevation, (areas.get(elevation) ?? 0) + area);
    }
    for (const slab of [plan.driveway, plan.apron, ...plan.paths]) {
      expect(areas.get(slab.elevation * 1000)).toBeCloseTo(planArea(slab.polygon), 4);
    }
    const rail = new Raycaster(new Vector3(-9.79, 1, -22.37), new Vector3(0, -1, 0));
    const paverHit = rail.intersectObject(mesh)[0];
    expect(paverHit.point.y).toBeCloseTo(plan.driveway.elevation, 5);
    const gate = site.getObjectByName('landscape-Site_Gate_metal');
    if (!gate) throw new Error('Missing gate rail');
    expect(rail.intersectObject(gate)[0].point.y).toBeGreaterThan(paverHit.point.y);
    expect(areas.get(-213)).toBeCloseTo(0.784 * 6.674, 3);
    expect(areas.get(-212)).toBeCloseTo(0.784 * 1.718, 3);
    expect(areas.size).toBe(6);
    expect(original.getObjectByName('estate-inlaid-paving')).toBeUndefined();
    expect(site.getObjectByName('landscape-Site_Paving')).toMatchObject({ visible: true });
    mesh.geometry.dispose();
    mesh.material.dispose();
    disposePavilionReplacement(site);
  });

  it('connects both relocated thresholds without leaving the previous steps or planting across the walk', async () => {
    const original = await loadLandscape();
    const site = original.clone(true);
    replaceBakedPavilion(site);
    const detail = fitEstateGrounds(site);
    const surface = detail.getObjectByName('estate-inlaid-paving');
    if (!(surface instanceof Mesh)) throw new Error('Missing arrival paving');
    expect(original.getObjectByName('landscape-Site_Path')?.visible).toBe(true);
    expect(site.getObjectByName('landscape-Site_Path')?.visible).toBe(false);

    const down = new Raycaster(new Vector3(), new Vector3(0, -1, 0));
    const [entryX, , entryZ] = houseWorldPoint([1.842, 0, -9.23]);
    const [terraceX, , terraceZ] = houseWorldPoint([16.667, 0, -8.741]);
    const [walk, landing] = plan.paths;
    const route = [
      [-0.929, -14.84], [3.35, -19.12], [17.73, -19.12], [18.818, -18.032],
      [18.818, entryZ], [entryX + 0.001, entryZ],
    ].map(([x, z]) => new Vector2(x, z));
    for (let i = 1; i < route.length; i++) {
      const from = route[i - 1], to = route[i];
      const count = Math.ceil(from.distanceTo(to) / 0.1);
      for (let step = 0; step <= count; step++) {
        const point = from.clone().lerp(to, step / count);
        down.ray.origin.set(point.x, 1, point.y);
        expect(down.intersectObject(surface)[0]?.point.y).toBeCloseTo(walk.elevation, 5);
      }
    }
    for (const offset of [-1.289, 1.289]) {
      down.ray.origin.set(entryX + 0.001, 1, entryZ + offset);
      expect(down.intersectObject(surface)[0]?.point.y).toBeCloseTo(walk.elevation, 5);
    }
    for (const x of [2.531, terraceX - 0.001]) {
      down.ray.origin.set(x, 1, terraceZ);
      expect(down.intersectObject(surface)[0]?.point.y).toBeCloseTo(landing.elevation, 5);
    }

    // Compare the foundations in their new site coordinates with the fixed palm collars and borders.
    const foundation = new Group();
    addHousePlanting(foundation);
    const point = new Vector3();
    for (const node of [...foundation.children, ...detail.children]) {
      if (!(node instanceof Mesh) || !/^(house-foundation|estate-palm|estate-border)/.test(node.name)) continue;
      const positions = node.geometry.getAttribute('position');
      let collisions = 0;
      for (let i = 0; i < positions.count; i++) {
        point.fromBufferAttribute(positions, i);
        if (node.parent === foundation) point.set(...houseWorldPoint([point.x, point.y, point.z]));
        if (point.y > walk.elevation + 2.15) continue;
        down.ray.origin.set(point.x, 1, point.z);
        const hit = down.intersectObject(surface)[0];
        if (hit && hit.point.y > plan.driveway.elevation + 0.01) collisions++;
      }
      expect(collisions, node.name).toBe(0);
    }
    disposeHouseDetail(foundation);
    disposeHouseDetail(detail);
    disposePavilionReplacement(site);
  });

  it('does not invent an outdoor court on indoor or incomplete models', () => {
    const detail = new Group();
    addEstatePaving(new Group(), detail);
    expect(detail.children).toHaveLength(0);
  });
});
