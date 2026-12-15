import { readFileSync } from 'node:fs';
import { Group, InstancedMesh, Mesh, MeshBasicMaterial, MeshStandardMaterial, Raycaster, Texture, Vector3, type Object3D } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { describe, expect, it, vi } from 'vitest';
import { FIXTURE_LIBRARY } from './deviceGeometry';
import { createEntryFinish, createHouseExterior, disposeHouseDetail, keepEntryPart, updateHouseExterior } from './houseExterior';
import { disposeExteriorOverview, prepareExteriorOverview } from './roomPrivacy';

/** Use the shipping geometry so a change to the masonry, hinges or privacy panels breaks the test. */
async function loadSource() {
  const bytes = readFileSync(new URL('../../public/models/exterior.glb', import.meta.url));
  const loader = new GLTFLoader().register(() => ({ name: 'GeometryOnly', loadTexture: async () => new Texture() }));
  return (await loader.parseAsync(Uint8Array.from(bytes).buffer, '')).scene;
}

/** Raycaster includes hidden objects by default. Restrict sight lines to currently displayed meshes. */
function solidAt(detail: Object3D, point: Vector3, direction: Vector3) {
  const surfaces: Mesh[] = [];
  detail.traverseVisible((node) => {
    if (node instanceof Mesh && !node.material.transparent) surfaces.push(node);
  });
  return new Raycaster(point, direction, 0, 1.5).intersectObjects(surfaces, false).length > 0;
}

describe('exterior and entrance', () => {
  it('seals the two openings in a shared overview, then clears each independently for its moving device', async () => {
    const overview = prepareExteriorOverview(await loadSource());
    const detail = createHouseExterior(overview);
    detail.updateMatrixWorld(true);
    const entry = new Vector3(1, 0, 0);
    const kitchen = new Vector3(-1, 0, 0);
    for (const y of [0.015, 1.06, 2.012]) {
      for (const z of [-10.194, -9.32, -8.45]) {
        expect(solidAt(detail, new Vector3(4.04, y, z), entry)).toBe(true);
      }
    }
    for (const y of [1.27, 1.58, 1.92]) {
      expect(solidAt(detail, new Vector3(17.5, y, -11.71), kitchen)).toBe(true);
    }
    updateHouseExterior(detail, { showEntryDevice: true, showWindowDevice: false });
    expect(solidAt(detail, new Vector3(4.04, 1, -9.32), entry)).toBe(false);
    expect(solidAt(detail, new Vector3(17.5, 1.58, -11.71), kitchen)).toBe(true);
    updateHouseExterior(detail, { showEntryDevice: false, showWindowDevice: true });
    expect(solidAt(detail, new Vector3(4.04, 1, -9.32), entry)).toBe(true);
    expect(solidAt(detail, new Vector3(17.5, 1.58, -11.71), kitchen)).toBe(false);
    disposeHouseDetail(detail);
    disposeExteriorOverview(overview);
  });

  it('follows the arrival circuit and drops all light on loss of access, power or brightness', async () => {
    const detail = createHouseExterior(await loadSource());
    const lamp = detail.getObjectByName('house-trim-lamp') as InstancedMesh;
    const wash = detail.getObjectByName('house-arrival-wash') as Mesh;
    if (!(lamp.material instanceof MeshStandardMaterial) || !(wash.material instanceof MeshBasicMaterial)) {
      throw new Error('Missing arrival materials');
    }
    const live = { showEntryDevice: true, showWindowDevice: true };
    const arrival = { on: true, colorHex: '#f0ba7c', brightness: 40, colorTemperature: 3200 };
    expect(wash.visible).toBe(false);
    updateHouseExterior(detail, { ...live, arrival });
    expect(wash.visible).toBe(true);
    expect(wash.material.opacity).toBe(0.4);
    expect(wash.material.color.getHexString()).toBe('f0ba7c');
    expect(lamp.material.emissiveIntensity).toBeCloseTo(1.8);
    for (const off of [undefined, { ...arrival, brightness: 0 }, { ...arrival, on: false }]) {
      updateHouseExterior(detail, { ...live, arrival: off });
      expect(lamp.material.emissiveIntensity).toBe(0);
      expect(wash.visible).toBe(false);
    }
    disposeHouseDetail(detail);
  });

  it('keeps a bounded batch count and releases owned resources without touching the original asset', async () => {
    const source = await loadSource();
    const original = source.getObjectByName('roof--clay') as Mesh;
    const shared = vi.spyOn(original.geometry, 'dispose');
    const detail = createHouseExterior(source.clone(true));
    const tile = detail.getObjectByName('house-roof-terracotta') as Mesh;
    if (!(tile.material instanceof MeshStandardMaterial) || !tile.material.map || !tile.material.normalMap) {
      throw new Error('Missing terracotta maps');
    }
    const map = vi.spyOn(tile.material.map, 'dispose');
    const normal = vi.spyOn(tile.material.normalMap, 'dispose');
    const stone = vi.spyOn(detail.getObjectByName('house-trim-stone') as InstancedMesh, 'dispose');
    expect(detail.getObjectByName('house-roof-deck')).toBeDefined();
    detail.updateMatrixWorld(true);
    expect(solidAt(detail, new Vector3(15.5, 1.65, -6.65), new Vector3(-1, 0, 0))).toBe(true);
    let batches = 0;
    let triangles = 0;
    detail.traverse((node) => {
      if (!(node instanceof Mesh)) return;
      batches++;
      const count = node.geometry.index?.count ?? node.geometry.getAttribute('position').count;
      triangles += count / 3 * (node instanceof InstancedMesh ? node.count : 1);
    });
    expect(batches).toBeLessThanOrEqual(21);
    expect(triangles).toBeLessThan(36000);
    disposeHouseDetail(detail);
    expect(map).toHaveBeenCalledOnce();
    expect(normal).toHaveBeenCalledOnce();
    expect(stone).toHaveBeenCalledOnce();
    expect(shared).not.toHaveBeenCalled();
    expect(original.visible).toBe(true);
    expect(createHouseExterior(new Group()).children).toHaveLength(0);
  });

  it('replaces only the outside lever and follows the original pivot at full swing', () => {
    const parts = FIXTURE_LIBRARY.devices['entry-door'].parts.filter(keepEntryPart);
    const levers = parts.filter((part) => part.name === 'lever handle');
    expect(levers).toHaveLength(1);
    expect(levers[0].position[2]).toBeGreaterThan(0);
    expect(parts.some((part) => part.name === 'teak leaf')).toBe(true);
    const leaf = createEntryFinish();
    leaf.rotation.y = -Math.PI / 2;
    leaf.updateMatrixWorld(true);
    const end = leaf.localToWorld(new Vector3(1.749, 0, 0));
    expect(end.z).toBeCloseTo(1.749);
    expect(end.x).toBeCloseTo(0);
    disposeHouseDetail(leaf);
  });
});
