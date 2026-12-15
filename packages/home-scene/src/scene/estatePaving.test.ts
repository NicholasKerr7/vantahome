import { readFileSync } from 'node:fs';
import { Group, Mesh, Raycaster, Texture, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { describe, expect, it } from 'vitest';
import plan from '../site-layout.json';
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
    for (const slab of [plan.driveway, plan.apron, plan.paths[1]]) {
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
    expect(areas.size).toBe(5);
    expect(original.getObjectByName('estate-inlaid-paving')).toBeUndefined();
    expect(site.getObjectByName('landscape-Site_Paving')).toMatchObject({ visible: true });
    mesh.geometry.dispose();
    mesh.material.dispose();
    disposePavilionReplacement(site);
  });

  it('does not invent an outdoor court on indoor or incomplete models', () => {
    const detail = new Group();
    addEstatePaving(new Group(), detail);
    expect(detail.children).toHaveLength(0);
  });
});
