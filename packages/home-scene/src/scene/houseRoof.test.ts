import { readFileSync } from 'node:fs';
import { Box3, Group, Mesh, MeshStandardMaterial, Texture, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { describe, expect, it } from 'vitest';
import { addHouseRoof } from './houseRoof';

/** Use the shipped exterior without decoding any embedded images in the headless runner. */
async function loadHouse() {
  const bytes = readFileSync(new URL('../../public/models/exterior.glb', import.meta.url));
  const loader = new GLTFLoader().register(() => ({ name: 'GeometryOnly', loadTexture: async () => new Texture() }));
  return (await loader.parseAsync(Uint8Array.from(bytes).buffer, '')).scene;
}

describe('roof finishes', () => {
  it('respects the existing hip profiles, keeps the original reusable and stays within a mobile render budget', async () => {
    const original = await loadHouse();
    const source = original.clone(true);
    const detail = new Group();
    addHouseRoof(source, detail);
    expect(detail.children).toHaveLength(4);
    for (const name of ['roof--clay', 'roof--claylight', 'roof--claydark']) {
      expect(original.getObjectByName(name)?.visible).toBe(true);
      expect(source.getObjectByName(name)?.visible).toBe(false);
    }
    expect(source.getObjectByName('roof--chalk')?.visible).toBe(true);
    const tiles = detail.getObjectByName('house-roof-terracotta') as Mesh;
    const bounds = new Box3().setFromObject(tiles);
    expect(bounds.min.distanceTo(new Vector3(-0.32, 2.88, -17))).toBeLessThan(0.001);
    expect(bounds.max.distanceTo(new Vector3(14.88, 7.9, 0.32))).toBeLessThan(0.001);
    expect(tiles.geometry.getAttribute('position').count).toBe(5 * 6 * 3);
    let triangles = 0;
    for (const surface of detail.children) {
      if (!(surface instanceof Mesh) || !(surface.material instanceof MeshStandardMaterial)) throw new Error('Unexpected roof batch');
      triangles += (surface.geometry.index?.count ?? surface.geometry.getAttribute('position').count) / 3;
      expect(surface.geometry.getAttribute('uv').array.every(Number.isFinite)).toBe(true);
      surface.geometry.dispose();
      surface.material.map?.dispose();
      surface.material.normalMap?.dispose();
      surface.material.dispose();
    }
    expect(triangles).toBeLessThan(12_000);
  });

  it('leaves a floor plan or isolated room alone when the roof is absent', () => {
    const detail = new Group();
    addHouseRoof(new Group(), detail);
    expect(detail.children).toHaveLength(0);
  });
});
