import { readFileSync } from 'node:fs';
import { Mesh, MeshStandardMaterial, Raycaster, Texture, Vector3, type Object3D } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { describe, expect, it, vi } from 'vitest';
import { getDevice, getRoom } from '../data';
import { disposePlacementModel, preparePlacementModel } from '../placement/placementModels';
import { EMPTY_SCENE_ACCESS, FULL_SCENE_ACCESS } from '../sceneAccess';
import { disposeInteriors, fitInteriors, INTERIOR, lightInteriors } from './interiorRooms';

/** Inspect the actual shipped buffers without needing a browser image decoder. */
async function loadHouse(name: 'ground' | 'exterior') {
  const bytes = readFileSync(new URL(`../../public/models/${name}.glb`, import.meta.url));
  const loader = new GLTFLoader().register(() => ({ name: 'GeometryOnly', loadTexture: async () => new Texture() }));
  return (await loader.parseAsync(Uint8Array.from(bytes).buffer, '')).scene;
}

/** A missing surface is a broken fixture, even when the rest of the model is present. */
function surface(model: Object3D, name: string) {
  const mesh = model.getObjectByName(name);
  if (!(mesh instanceof Mesh && mesh.material instanceof MeshStandardMaterial)) throw new Error('Missing ' + name);
  return mesh;
}

/** Probe rendered faces, since the original batches can retain unused vertices outside their new index. */
function surfaceHeight(model: Object3D, name: string, x: number, z: number) {
  const mesh = surface(model, name);
  if (!mesh.visible) return undefined;
  const ray = new Raycaster(new Vector3(x, 1.5, z), new Vector3(0, -1, 0));
  return ray.intersectObject(mesh, false)[0]?.point.y;
}

describe('Seaview living, dining and kitchen', () => {
  it('replaces the old furniture in the cutaway while retaining reusable source geometry for the adjacent bedroom', async () => {
    const cached = await loadHouse('ground');
    const model = cached.clone(true);
    const original = surface(cached, 'ground--furniture-linen').geometry;
    const releaseSource = vi.spyOn(original, 'dispose');
    fitInteriors(model, true);
    model.updateMatrixWorld(true);
    cached.updateMatrixWorld(true);
    const cut = surface(model, 'ground--furniture-linen').geometry;
    expect(cut).not.toBe(original);
    expect(surfaceHeight(cached, 'ground--furniture-linen', 7.878, -9.92)).toBeCloseTo(0.6);
    expect(surfaceHeight(model, 'ground--furniture-linen', 7.878, -9.92)).toBeUndefined();
    expect(surfaceHeight(cached, 'ground--furniture-linen', 11.4, -13.7)).toBeCloseTo(0.76);
    expect(surfaceHeight(model, 'ground--furniture-linen', 11.4, -13.7)).toBeUndefined();
    expect(surfaceHeight(model, 'bedroom-2-fabric', 11.4, -13.7)).toBeGreaterThan(0.55);
    expect(surfaceHeight(model, 'bedroom-2-stone', 11.9, -13.2)).toBeCloseTo(0.62);
    expect(surfaceHeight(model, 'living-fabric', 7.878, -9.92)).toBeCloseTo(0.476);
    expect(surfaceHeight(model, 'dining-stone', 12.72, -8.775)).toBeCloseTo(0.787, 3);
    expect(surfaceHeight(model, 'kitchen-stone', 14.54, -13.99)).toBeCloseTo(0.9475, 4);
    expect(model.getObjectByName('kitchen-lamp')).toBeUndefined();
    const { hotspot: [x, , z] } = getDevice('living-speaker')!;
    expect(surfaceHeight(model, 'living-matte', x, z)).toBeUndefined();
    expect(surfaceHeight(cached, 'ground--luxury-device-walnut', 9.82, -11.405)).toBeCloseTo(1.45);
    expect(surfaceHeight(model, 'ground--luxury-device-walnut', 9.82, -11.405)).toBeUndefined();
    const releaseCut = vi.spyOn(cut, 'dispose');
    const releaseFloor = vi.spyOn(surface(model, 'living-floor').geometry, 'dispose');
    const releaseShadow = vi.spyOn(surface(model, 'living-floor').material.map!, 'dispose');
    disposeInteriors(model);
    expect(releaseShadow).toHaveBeenCalledOnce();
    expect(releaseCut).toHaveBeenCalledOnce();
    expect(releaseFloor).toHaveBeenCalledOnce();
    expect(releaseSource).not.toHaveBeenCalled();
    expect(cached.getObjectByName(INTERIOR)).toBeUndefined();
  });

  it('batches the immersive furniture and honours each room light independently, including revoked access', async () => {
    const model = (await loadHouse('exterior')).clone(true);
    fitInteriors(model, false);
    model.updateMatrixWorld(true);
    const { hotspot: [x, , z] } = getDevice('living-speaker')!;
    expect(surfaceHeight(model, 'living-matte', x, z)).toBeCloseTo(1.45);
    const interiors = model.getObjectByName(INTERIOR)!;
    let batches = 0, triangles = 0;
    interiors.traverseVisible((node) => {
      if (!(node instanceof Mesh)) return;
      batches++;
      triangles += node.geometry.getIndex()!.count / 3;
    });
    expect(batches).toBeLessThan(40);
    expect(triangles).toBeLessThan(80000);
    const living = surface(model, 'living-lamp').material;
    const dining = surface(model, 'dining-lamp').material;
    const kitchen = surface(model, 'kitchen-lamp').material;
    const states = {
      'living-light': { on: true, level: 20, settings: { color: '#ffa976', lightColorMode: 'color' } },
      'dining-light': { on: true, level: 40 },
      'kitchen-light': { on: false, level: 90 },
    };
    lightInteriors(model, FULL_SCENE_ACCESS, states);
    expect(living.emissive.getHexString()).toBe('ffa976');
    expect(living.emissiveIntensity).toBeGreaterThan(0);
    expect(dining.emissiveIntensity).toBeCloseTo(2 * living.emissiveIntensity);
    expect(kitchen.emissiveIntensity).toBe(0);
    states['kitchen-light'].on = true;
    lightInteriors(model, { ...EMPTY_SCENE_ACCESS, roomIds: ['kitchen'], deviceIds: ['kitchen-light'] }, states);
    expect(kitchen.emissiveIntensity).toBeGreaterThan(0);
    expect(dining.emissiveIntensity).toBe(0);
    expect(living.emissiveIntensity).toBe(0);
    expect(living.emissive.getHex()).toBe(0);
    lightInteriors(model, EMPTY_SCENE_ACCESS, states);
    expect(kitchen.emissiveIntensity).toBe(0);
    disposeInteriors(model);
  });

  it('shows only the assigned furniture during placement and never furnishes an unrelated room', async () => {
    const cached = await loadHouse('ground');
    for (const id of ['living', 'kitchen', 'laundry']) {
      const isolated = preparePlacementModel([cached], getRoom(id));
      isolated.updateMatrixWorld(true);
      expect(Boolean(isolated.getObjectByName('living-floor'))).toBe(id === 'living');
      expect(Boolean(isolated.getObjectByName('dining-floor'))).toBe(id === 'kitchen');
      expect(Boolean(isolated.getObjectByName('kitchen-floor'))).toBe(id === 'kitchen');
      expect(surfaceHeight(isolated, 'ground--furniture-linen', 11.4, -13.7)).toBeUndefined();
      expect(surfaceHeight(isolated, 'ground--furniture-stone', 11.9, -13.2)).toBeUndefined();
      disposePlacementModel(isolated);
    }
    expect(cached.getObjectByName(INTERIOR)).toBeUndefined();
  });
});
