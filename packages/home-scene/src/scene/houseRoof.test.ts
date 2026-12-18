import { readFileSync } from 'node:fs';
import { Box3, DataTexture, Group, Mesh, MeshStandardMaterial, Texture, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { describe, expect, it } from 'vitest';
import { addHouseRoof } from './houseRoof';
import { addRoofDeck } from './houseRoofDeck';
import { disposeHouseDetail } from './houseExterior';

/** Use the shipped exterior without decoding any embedded images in the headless runner. */
async function loadHouse() {
  const bytes = readFileSync(new URL('../../public/models/exterior.glb', import.meta.url));
  const loader = new GLTFLoader().register(() => ({ name: 'GeometryOnly', loadTexture: async () => new Texture() }));
  return (await loader.parseAsync(Uint8Array.from(bytes).buffer, '')).scene;
}

describe('roof finishes', () => {
  it('keeps the paving in front of the chalk slab without changing the slab or bypassing depth tests', async () => {
    const source = await loadHouse();
    const chalk = source.getObjectByName('roof--chalk');
    if (!(chalk instanceof Mesh)) throw new Error('Missing roof slab');
    const slabGeometry = chalk.geometry;
    const slabMaterial = chalk.material;
    const detail = new Group();
    addRoofDeck(source, detail);
    const deck = detail.getObjectByName('house-roof-deck');
    if (!(deck instanceof Mesh && deck.material instanceof MeshStandardMaterial)) throw new Error('Missing roof paving');

    // Three depth units still exposed white patches at maximum zoom-out on portrait tablets.
    expect(deck.material).toMatchObject({
      polygonOffset: true, polygonOffsetUnits: -4, polygonOffsetFactor: 0,
      depthTest: true, depthWrite: true,
    });
    expect(deck.receiveShadow).toBe(true);
    expect(chalk.visible).toBe(true);
    expect(chalk.geometry).toBe(slabGeometry);
    expect(chalk.material).toBe(slabMaterial);
    expect(chalk.material).toMatchObject({ polygonOffset: false });
    disposeHouseDetail(detail);
  });

  it('reuses the authored pixels across tour transitions with independently disposable textures', async () => {
    const original = await loadHouse();
    const landscape = new Group(), tour = new Group();
    addHouseRoof(original.clone(true), landscape);
    addHouseRoof(original.clone(true), tour);
    const first = landscape.getObjectByName('house-roof-terracotta') as Mesh;
    const second = tour.getObjectByName('house-roof-terracotta') as Mesh;
    if (!(first.material instanceof MeshStandardMaterial && second.material instanceof MeshStandardMaterial)) {
      throw new Error('Expected a clay finish on both roofs');
    }
    for (const name of ['map', 'normalMap'] as const) {
      const a = first.material[name], b = second.material[name];
      if (!(a instanceof DataTexture && b instanceof DataTexture)) throw new Error('Missing roof texture');
      expect(a).not.toBe(b);
      expect(a.source).not.toBe(b.source);
      expect(a.image.data).toBe(b.image.data);
      expect(a.image.data).toHaveLength(256 * 256 * 4);
      // A tile edge exercises the normal profile and the dark lap in the original finish.
      expect(Array.from(a.image.data.slice(-4))).toEqual(name === 'map' ? [88, 42, 29, 255] : [128, 156, 247, 255]);
    }
    disposeHouseDetail(landscape);
    disposeHouseDetail(tour);
  });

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
