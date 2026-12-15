import { readFileSync } from 'node:fs';
import { Group, Mesh, Texture, Vector3, type Material, type WebGLRenderer } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { describe, expect, it } from 'vitest';
import site from '../site-layout.json';
import { addEstatePalms } from './estatePalms';
import { disposePavilionReplacement, replaceBakedPavilion } from './pavilionReplacement';
import { prepareVegetationWind } from './vegetationWind';

/** Load production batches in Node without requiring an image decoder. */
async function loadSite() {
  const bytes = readFileSync(new URL('../../public/models/landscape.glb', import.meta.url));
  const loader = new GLTFLoader().register(() => ({ name: 'GeometryOnly', loadTexture: async () => new Texture() }));
  return (await loader.parseAsync(Uint8Array.from(bytes).buffer, '')).scene;
}

/** Bind the same wind uniforms Three would read on the GPU. */
function windBindings(material: Material | Material[] | undefined) {
  if (!material || Array.isArray(material)) throw new Error('Missing a single wind-bound material');
  const shader = { uniforms: {}, vertexShader: '#include <begin_vertex>', fragmentShader: '' } as Parameters<Material['onBeforeCompile']>[0];
  material.onBeforeCompile(shader, {} as WebGLRenderer);
  return shader.uniforms;
}

/** Generated palms have one mesh per finish and never own the GLB terrain. */
function release(detail: Group) {
  detail.traverse((node) => {
    if (node instanceof Mesh) {
      node.geometry.dispose();
      node.material.dispose();
    }
  });
}

describe('estate palm canopy', () => {
  it('replants exactly the six surviving roots and leaves the original terrain intact', async () => {
    const original = await loadSite();
    const model = original.clone(true);
    replaceBakedPavilion(model);
    const detail = new Group();
    model.add(detail);
    addEstatePalms(model, detail);
    addEstatePalms(model, detail);
    expect(detail.children).toHaveLength(3);
    for (const material of ['Trunk', 'Bark', 'Soil', 'Leaf_dark', 'Leaf_middle', 'Leaf_light']) {
      const name = 'landscape-Site_' + material;
      expect(model.getObjectByName(name)?.visible).toBe(false);
      expect(original.getObjectByName(name)?.visible).toBe(true);
    }
    expect(model.getObjectByName('landscape-Site_Lawn')?.visible).toBe(true);
    const stations = site.planting.palms.slice(0, 6);
    const roots = new Set<number>();
    const point = new Vector3();
    let triangles = 0, radius = 0, collar = 0;
    for (const mesh of detail.children) {
      if (!(mesh instanceof Mesh)) throw new Error('Expected a palm batch');
      const positions = mesh.geometry.getAttribute('position');
      triangles += mesh.geometry.getIndex().count / 3;
      for (let i = 0; i < positions.count; i++) {
        point.fromBufferAttribute(positions, i);
        const distances = stations.map(([x, north]) => Math.hypot(point.x - x, point.z + north));
        const distance = Math.min(...distances);
        radius = Math.max(radius, distance);
        if (mesh.name === 'estate-palm-collars') collar = Math.max(collar, distance);
        if (mesh.name === 'estate-palm-trunks' && Math.abs(point.y - site.parcel.lawnElevation) < 0.001) {
          roots.add(distances.indexOf(distance));
        }
      }
    }
    expect(roots.size).toBe(6);
    expect(radius).toBeLessThan(1.94);
    expect(collar).toBeLessThan(0.64);
    expect(triangles).toBeLessThan(25_000);
    release(detail);
    disposePavilionReplacement(model);
  });

  it('moves the fronds and tapered stems with the shared wind, keeping their collars fixed', async () => {
    const detail = new Group();
    addEstatePalms(await loadSite(), detail);
    const wind = prepareVegetationWind(detail);
    const fronds = detail.getObjectByName('estate-palm-fronds') as Mesh;
    const stems = detail.getObjectByName('estate-palm-trunks') as Mesh;
    expect(detail.getObjectByName('estate-palm-collars')?.customDepthMaterial).toBeUndefined();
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
    release(detail);
  });
});
