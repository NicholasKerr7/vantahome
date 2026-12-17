import { readFileSync } from 'node:fs';
import { Group, InstancedMesh, Matrix4, Mesh, Raycaster, Texture, Vector2, Vector3 } from 'three';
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
  // Compare at the same coordinate precision as the GPU position buffer.
  const points = polygon.map(pair => pair.map(Math.fround));
  return Math.abs(points.reduce((sum, [x, y], i) => {
    const [nextX, nextY] = points[(i + 1) % points.length];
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
    // Includes risers that previously needed fourteen separate 12-triangle boxes on top of the 160-face budget.
    expect(positions.count / 3).toBeLessThan(280);
    expect(mesh.receiveShadow).toBe(true);
    expect(mesh.material.polygonOffset).toBe(true);
    let sides = 0;
    const areas = new Map<number, number>();
    const a = new Vector3(), b = new Vector3(), c = new Vector3();
    for (let i = 0; i < positions.count; i += 3) {
      a.fromBufferAttribute(positions, i);
      b.fromBufferAttribute(positions, i + 1);
      c.fromBufferAttribute(positions, i + 2);
      if (a.y !== b.y || b.y !== c.y) {
        expect(Math.min(a.y, b.y, c.y)).toBeCloseTo(plan.parcel.lawnElevation, 5);
        const normal = b.sub(a).cross(c.sub(a));
        expect(normal.y).toBeCloseTo(0, 6);
        expect(normal.length()).toBeGreaterThan(0);
        sides++;
        continue;
      }
      const area = b.sub(a).cross(c.sub(a)).y / 2;
      expect(area).toBeGreaterThan(0);
      const elevation = Math.round(a.y * 1000);
      areas.set(elevation, (areas.get(elevation) ?? 0) + area);
    }
    const slabs = [plan.driveway, plan.apron, ...plan.paths];
    expect(sides).toBe(slabs.reduce((sum, slab) => sum + slab.polygon.length * 2, 0));
    for (const slab of slabs) {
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
    expect(original.getObjectByName('landscape-Site_Paving')).toMatchObject({ visible: true });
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
      [-0.929, -15.27], [-0.0375, -15.27], [3.9025, -19.21], [17.7675, -19.21],
      [18.908, -18.0695], [18.908, entryZ], [entryX + 0.001, entryZ],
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
      for (const x of [entryX + 0.001, entryX + 1.939]) {
        down.ray.origin.set(x, 1, entryZ + offset);
        expect(down.intersectObject(surface)[0]?.point.y).toBeCloseTo(walk.elevation, 5);
      }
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

  it('removes the old raised kerb and recess without cutting the gate base or roadside kerbs', async () => {
    const source = await loadLandscape();
    const site = source.clone(true);
    replaceBakedPavilion(site);
    const detail = fitEstateGrounds(site, true);
    const originalCurb = source.getObjectByName('landscape-Site_Curb')!;
    const curb = detail.getObjectByName('landscape-Site_Curb')!;
    const paving = detail.getObjectByName('estate-inlaid-paving')!;
    const down = new Raycaster(new Vector3(), new Vector3(0, -1, 0));
    for (const name of ['landscape-Site_Path', 'landscape-Site_Paving']) {
      expect(site.getObjectByName(name)?.visible).toBe(false);
      expect(source.getObjectByName(name)?.visible).toBe(true);
      expect(site.getObjectByName(name)?.layers.test(down.layers)).toBe(false);
    }
    for (const [x, z] of [[1.92, -10.56], [2.25, -10.24], [2.51, -8.3], [-0.95, -15.2]]) {
      down.ray.origin.set(x, 1, z);
      expect(down.intersectObject(originalCurb)[0]?.point.y).toBeCloseTo(-0.23, 4);
      expect(down.intersectObject(curb)).toHaveLength(0);
      expect(down.intersectObject(paving)[0]?.point.y).toBeCloseTo(plan.driveway.elevation, 5);
    }
    for (const [x, z] of [[-14.6, -23.5], [1, -23.5], [-6.1, -22.04]]) {
      down.ray.origin.set(x, 1, z);
      expect(down.intersectObject(curb)[0].point.y).toBeCloseTo(down.intersectObject(originalCurb)[0].point.y, 5);
    }
    disposeHouseDetail(detail);
    disposePavilionReplacement(site);
  });

  it('keeps the guides in opposing pairs on the dark border and out of both drive crossings', async () => {
    const site = await loadLandscape();
    replaceBakedPavilion(site);
    const detail = fitEstateGrounds(site);
    const lamps = detail.getObjectByName('house-trim-lamp');
    const surface = detail.getObjectByName('estate-inlaid-paving');
    if (!(lamps instanceof InstancedMesh && surface instanceof Mesh)) throw new Error('Missing arrival lighting');
    const down = new Raycaster(new Vector3(), new Vector3(0, -1, 0));
    const matrix = new Matrix4();
    const guides: Vector3[] = [];
    for (let i = 0; i < lamps.count; i++) {
      lamps.getMatrixAt(i, matrix);
      const centre = new Vector3().setFromMatrixPosition(matrix);
      if (Math.abs(centre.y - plan.driveway.elevation) < 0.02) {
        expect(centre.x < -0.93 && centre.x > -1.2 && centre.z < -14.4 && centre.z > -15.94).toBe(false);
        expect(centre.x > 2.28 && centre.x < 2.53 && centre.z < -6.85 && centre.z > -10.7).toBe(false);
      }
      if (Math.abs(centre.y - plan.paths[0].elevation) > 0.008) continue;
      guides.push(centre);
      for (const end of [-0.5, 0.5]) {
        down.ray.origin.set(end, 0, 0).applyMatrix4(matrix);
        const hit = down.intersectObject(surface)[0];
        expect(hit.point.y).toBeCloseTo(plan.paths[0].elevation, 5);
        expect(surface.geometry.getAttribute('course').getZ(hit.face!.a)).toBe(0);
      }
    }
    expect(guides).toHaveLength(14);
    for (let i = 0; i < guides.length; i += 2) {
      expect(guides[i].distanceTo(guides[i + 1])).toBeCloseTo(1.34 - 0.08, 3);
    }
    disposeHouseDetail(detail);
    disposePavilionReplacement(site);
  });

  it('does not invent an outdoor court on indoor or incomplete models', () => {
    const detail = new Group();
    addEstatePaving(new Group(), detail);
    expect(detail.children).toHaveLength(0);
  });
});
