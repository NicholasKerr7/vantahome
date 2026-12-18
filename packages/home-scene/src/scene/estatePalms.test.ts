import { Raycaster, Vector3, type Material, type WebGLRenderer } from 'three';
import { describe, expect, it } from 'vitest';
import site from '../site-layout.json';
import { lawnHeight, parcelGrade } from './parcelGrade';
import { landscapeMesh, loadLandscape } from './testing/loadLandscape';
import { prepareVegetationWind } from './vegetationWind';

/** Bind the same wind uniforms Three would read on the GPU. */
function windBindings(material: Material | Material[] | undefined) {
  if (!material || Array.isArray(material)) throw new Error('Missing a single wind-bound material');
  const shader = { uniforms: {}, vertexShader: '#include <begin_vertex>', fragmentShader: '' } as Parameters<Material['onBeforeCompile']>[0];
  material.onBeforeCompile(shader, {} as WebGLRenderer);
  return shader.uniforms;
}

describe('estate palm canopy', () => {
  it('grounds all six authored trunk rings on the slope with a single crown and collar batch', async () => {
    const model = await loadLandscape();
    const lawn = landscapeMesh(model, 'landscape-Site_Lawn');
    const stations = site.planting.palms;
    expect(stations).toHaveLength(6);
    const rings = stations.map(() => ({ center: new Vector3(), count: 0 }));
    const point = new Vector3();
    let triangles = 0, radius = 0, collar = 0;
    for (const part of ['trunks', 'collars', 'fronds']) {
      const mesh = landscapeMesh(model, 'estate-palm-' + part);
      const positions = mesh.geometry.getAttribute('position');
      triangles += (mesh.geometry.index?.count ?? positions.count) / 3;
      for (let i = 0; i < positions.count; i++) {
        point.fromBufferAttribute(positions, i).applyMatrix4(mesh.matrixWorld);
        const distances = stations.map(([x, north]) => Math.hypot(point.x - x, point.z + north));
        const distance = Math.min(...distances);
        radius = Math.max(radius, distance);
        if (part === 'collars') collar = Math.max(collar, distance);
        if (part === 'trunks' && Math.abs(point.y - parcelGrade(point.x)) < 0.001) {
          const ring = rings[distances.indexOf(distance)];
          ring.center.add(point);
          ring.count++;
        }
      }
    }
    const down = new Raycaster(new Vector3(), new Vector3(0, -1, 0));
    for (const [index, { center, count }] of rings.entries()) {
      expect(count).toBeGreaterThan(5);
      center.divideScalar(count);
      const [x, north] = stations[index];
      expect(center.distanceTo(new Vector3(x, parcelGrade(x), -north))).toBeLessThan(0.001);
      down.ray.origin.set(x, 2, -north);
      // The raised landing meets one trunk 13 cm above its root. No root may hang in the air.
      const soil = down.intersectObject(lawn)[0].point.y;
      expect(soil).toBeCloseTo(lawnHeight(x, -north), 4);
      expect(soil - center.y).toBeGreaterThanOrEqual(-0.001);
      expect(soil - center.y).toBeLessThan(0.15);
    }
    expect(radius).toBeLessThan(1.94);
    expect(collar).toBeLessThan(0.64);
    expect(triangles).toBeLessThan(26_000);
  });

  it('moves the fronds and tapered stems with the shared wind, keeping their collars fixed', async () => {
    const detail = await loadLandscape();
    const wind = prepareVegetationWind(detail);
    const fronds = landscapeMesh(detail, 'estate-palm-fronds');
    const stems = landscapeMesh(detail, 'estate-palm-trunks');
    expect(landscapeMesh(detail, 'estate-palm-collars').customDepthMaterial).toBeUndefined();
    const bindings = [fronds.material, fronds.customDepthMaterial, stems.material, stems.customDepthMaterial].map(windBindings);
    wind.update(0.04, 21, 135, true);
    for (const uniforms of bindings) {
      expect(uniforms.landscapeWind!.value).toBeCloseTo(0.7);
      expect(uniforms.landscapeTime).toBe(bindings[0].landscapeTime);
    }
    wind.update(0.04, 21, 135, false);
    expect(bindings[0].landscapeWind!.value).toBe(0);
    wind.dispose();
    expect(fronds.customDepthMaterial).toBeUndefined();
  });
});
