import { readFileSync } from 'node:fs';
import { Mesh, MeshStandardMaterial, Raycaster, Texture, Vector3, type Object3D } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { describe, expect, it, vi } from 'vitest';
import { getDevice, getRoom } from '../data';
import { preparePlacementModel, disposePlacementModel } from '../placement/placementModels';
import { ROOM_DOORS } from '../roomDoors';
import { EMPTY_SCENE_ACCESS, FULL_SCENE_ACCESS } from '../sceneAccess';
import { disposeInteriors, fitInteriors, INTERIOR, lightInteriors } from './interiorRooms';
import { createRoomDoorParts, roomDoorPartMatrix } from './roomDoorGeometry';
import { disposeRoomGeometry, isolateRoomGeometry } from './roomPrivacy';
import { onSuiteCeiling, showsSuiteMarker, suiteViews } from './suiteViews';
import { UPPER_ELEVATION } from './types';

/** Load the production floor geometry, bypassing only the image decoder unavailable in Node. */
async function loadModel(name: 'upper' | 'exterior') {
  const bytes = readFileSync(new URL(`../../public/models/${name}.glb`, import.meta.url));
  const loader = new GLTFLoader().register(() => ({ name: 'GeometryOnly', loadTexture: async () => new Texture() }));
  const { scene } = await loader.parseAsync(Uint8Array.from(bytes).buffer, '');
  scene.updateMatrixWorld(true);
  return scene;
}

/** Missing originals or generated batches should fail the test before any visibility checks. */
function surface(model: Object3D, name: string) {
  const mesh = model.getObjectByName(name);
  if (!(mesh instanceof Mesh && mesh.material instanceof MeshStandardMaterial)) throw new Error('Missing ' + name);
  return mesh;
}

/** Probe the actual rendered triangles in world coordinates instead of counting unused source vertices. */
function height(model: Object3D, name: string, x: number, z: number) {
  const mesh = surface(model, name);
  const ray = new Raycaster(new Vector3(x, 6, z), new Vector3(0, -1, 0));
  return mesh.visible ? ray.intersectObject(mesh, false)[0]?.point.y : undefined;
}

/** Sample each moving slab from its hinge to its free edge at bedside and handle heights. */
function checkDoorClearance(interior: Object3D) {
  const doors = ROOM_DOORS.filter((door) => door.roomId === 'master');
  const leaves = createRoomDoorParts(doors).filter((part) => part.surface === 'edge');
  expect(leaves).toHaveLength(4);
  for (const part of leaves) {
    for (const open of [0, 50, 100]) {
      const matrix = roomDoorPartMatrix(part, open, true);
      for (const level of [-0.23, 0]) {
        const start = new Vector3(-0.5, level, 0).applyMatrix4(matrix);
        const end = new Vector3(0.5, level, 0).applyMatrix4(matrix);
        const ray = new Raycaster(start, end.clone().sub(start).normalize(), 0, start.distanceTo(end));
        const collisions = ray.intersectObject(interior).map((hit) => hit.object.name);
        expect(collisions, `${part.door.id} at ${open}%`).toEqual([]);
      }
    }
  }
}

describe('Primary suite, dressing room and spa', () => {
  it.each(['upper', 'exterior'] as const)('fits the %s model without overwriting the other floor or source', async (name) => {
    const cached = await loadModel(name);
    const model = cached.clone(true);
    const cutaway = name === 'upper';
    const elevation = cutaway ? 0 : UPPER_ELEVATION;
    const source = surface(cached, 'upper--furniture-linen').geometry;
    const disposeSource = vi.spyOn(source, 'dispose');
    fitInteriors(model, cutaway, '', 'upper');
    model.updateMatrixWorld(true);
    const cut = surface(model, 'upper--furniture-linen').geometry;
    const disposeCut = vi.spyOn(cut, 'dispose');
    const floor = surface(model, 'master-parquet');
    const disposeFloor = vi.spyOn(floor.geometry, 'dispose');
    const disposeShade = vi.spyOn(floor.material.map!, 'dispose');
    expect(cut).not.toBe(source);
    expect(height(cached, 'upper--furniture-linen', 10, -15.1)).toBeCloseTo(elevation + 0.76);
    expect(height(model, 'upper--furniture-linen', 10, -15.1)).toBeUndefined();
    expect(height(model, 'upper--furniture-water', 3.6, -13.873)).toBeUndefined();
    expect(height(model, 'master-fabric', 10, -15.1)).toBeCloseTo(elevation + 0.635);
    for (const id of ['master-bedside-left', 'master-bedside-right']) {
      const [x, y, z] = getDevice(id)!.position;
      expect(height(model, 'master-stone', x, z)).toBeCloseTo(elevation + y, 4);
    }
    expect(height(model, 'dressing-stone', 6.49, -12.19)).toBeCloseTo(elevation + 0.806, 3);
    expect(height(model, 'spa-water', 3.6, -13.873)).toBeCloseTo(elevation + 0.49, 3);
    expect(height(model, 'spa-stone', 4.597, -12.749)).toBeCloseTo(elevation + 0.027, 3);
    for (const id of ['master-light', 'bath-5-light', 'master-smoke', 'bath-5-fan']) {
      const device = getDevice(id)!;
      const [x, , z] = device.position;
      expect(onSuiteCeiling(id)).toBe(true);
      const metal = device.kind === 'light' ? 'bronze' : 'ivory';
      const top = height(model, 'upper--luxury-device-' + metal, x, z);
      if (cutaway) expect(top ?? 0).toBeLessThan(2.49);
      else expect(top).toBeCloseTo(elevation + 2.593, 2);
    }
    if (cutaway) {
      expect(model.getObjectByName('master-lamp')).toBeUndefined();
    } else {
      expect(height(model, 'ground--furniture-linen', 11.4, -13.7)).toBeCloseTo(0.76);
      checkDoorClearance(model.getObjectByName(INTERIOR)!);
    }
    disposeInteriors(model);
    for (const dispose of [disposeCut, disposeFloor, disposeShade]) expect(dispose).toHaveBeenCalledOnce();
    expect(disposeSource).not.toHaveBeenCalled();
    expect(cached.getObjectByName(INTERIOR)).toBeUndefined();
  });

  it('shows bedroom devices only on their side of the dressing partition', () => {
    const wardrobe = suiteViews.find((lens) => lens.id === 'wardrobe');
    const vanity = suiteViews.find((lens) => lens.id === 'vanity');
    for (const lens of [wardrobe, vanity]) {
      expect(showsSuiteMarker(lens, 'master-bedside-right')).toBe(false);
      expect(showsSuiteMarker(lens, 'master-dressing-door')).toBe(true);
    }
    expect(showsSuiteMarker(undefined, 'master-bedside-right')).toBe(true);
    expect(onSuiteCeiling('master-bedside-right')).toBe(false);
  });

  it('keeps the shared floor within budget and revokes each lighting circuit independently', async () => {
    const model = (await loadModel('exterior')).clone(true);
    fitInteriors(model, false, '', 'upper');
    let batches = 0, triangles = 0;
    model.getObjectByName(INTERIOR)!.traverseVisible((node) => {
      if (!(node instanceof Mesh)) return;
      batches++;
      triangles += node.geometry.getIndex()!.count / 3;
    });
    expect(batches).toBeLessThan(36);
    expect(triangles).toBeLessThan(85000);
    const bedroom = surface(model, 'master-lamp').material;
    const dressing = surface(model, 'dressing-lamp').material;
    const spa = surface(model, 'spa-lamp').material;
    const states = { 'master-light': { on: true, level: 60 }, 'bath-5-light': { on: true, level: 30 } };
    lightInteriors(model, FULL_SCENE_ACCESS, states);
    expect(spa.emissiveIntensity).toBeGreaterThan(0);
    expect(bedroom.emissiveIntensity).toBeCloseTo(2 * spa.emissiveIntensity);
    expect(dressing.emissiveIntensity).toBe(bedroom.emissiveIntensity);
    lightInteriors(model, { ...EMPTY_SCENE_ACCESS, roomIds: ['bath-5'], deviceIds: ['bath-5-light'] }, states);
    expect(spa.emissiveIntensity).toBeGreaterThan(0);
    expect(bedroom.emissiveIntensity).toBe(0);
    expect(dressing.emissiveIntensity).toBe(0);
    lightInteriors(model, EMPTY_SCENE_ACCESS, states);
    expect(spa.emissiveIntensity).toBe(0);
    disposeInteriors(model);
  });

  it('keeps the unassigned dressing gallery and neighbouring room out of device placement', async () => {
    const cached = await loadModel('upper');
    for (const id of ['master', 'bath-5']) {
      const model = preparePlacementModel([cached], getRoom(id));
      const zones = model.getObjectByName(INTERIOR)!.children.map((child) => child.name);
      expect(zones).toEqual([id === 'master' ? 'master' : 'spa']);
      disposePlacementModel(model);
    }
  });

  it('isolates the upper bedroom without retaining the bed directly underneath in the complete house', async () => {
    const cached = await loadModel('exterior');
    const isolated = isolateRoomGeometry(cached, getRoom('master'), true);
    isolated.updateMatrixWorld(true);
    expect(height(isolated, 'ground--furniture-linen', 11.4, -13.7)).toBeUndefined();
    expect(height(isolated, 'upper--furniture-linen', 10, -15.1)).toBeCloseTo(UPPER_ELEVATION + 0.76);
    disposeRoomGeometry(isolated);
  });
});
