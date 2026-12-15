import { readFileSync } from 'node:fs';
import { Mesh, MeshStandardMaterial, Raycaster, Texture, Vector3, type Object3D } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { describe, expect, it } from 'vitest';
import { getDevice, getRoom, type FloorId } from '../data';
import { disposePlacementModel, preparePlacementModel } from '../placement/placementModels';
import { ROOM_DOORS } from '../roomDoors';
import { EMPTY_SCENE_ACCESS, FULL_SCENE_ACCESS } from '../sceneAccess';
import { guestBaths, guestBedrooms, isGuestRoom, suiteKey } from './guestFinishes';
import { disposeInteriors, fitInteriors, INTERIOR, lightInteriors } from './interiorRooms';
import { createRoomDoorParts, roomDoorPartMatrix } from './roomDoorGeometry';
import { viewsForRoom } from './suiteViews';
import { UPPER_ELEVATION } from './types';

const rooms = [...guestBedrooms, ...guestBaths];
const pairs = [
  ['bedroom-1', 'bath-1'], ['bedroom-2', 'bath-2'], ['bedroom-3', 'bath-3'],
  ['bedroom-4', 'bath-4'], ['bedroom-5', 'bath-6'], ['bath-7'],
] as const;

/** Use actual floor and house meshes. Only substitute the browser image decoder. */
async function loadHouse(name: FloorId | 'exterior') {
  const bytes = readFileSync(new URL(`../../public/models/${name}.glb`, import.meta.url));
  const loader = new GLTFLoader().register(() => ({ name: 'GeometryOnly', loadTexture: async () => new Texture() }));
  return (await loader.parseAsync(Uint8Array.from(bytes).buffer, '')).scene;
}

/** Each fitted bedside lamp needs a real surface beneath it, including the raised southeast shelf. */
function checkLampSupports(bedroom: Object3D, elevation: number) {
  for (const side of ['left', 'right']) {
    const id = bedroom.name + '-bedside-' + side;
    const [x, y, z] = getDevice(id)!.position;
    const ray = new Raycaster(new Vector3(x, elevation + y + 0.01, z), new Vector3(0, -1, 0), 0, 0.02);
    expect(ray.intersectObject(bedroom)[0]?.point.y, id).toBeCloseTo(elevation + y, 3);
  }
}

/** Sample real moving door panels, including the two folding closets, at knee and handle heights. */
function checkDoorSweeps(interior: Object3D, suite: readonly string[]) {
  const doors = ROOM_DOORS.filter((door) => suite.includes(door.roomId));
  const leaves = createRoomDoorParts(doors).filter((part) => part.surface === 'edge');
  expect(leaves.length).toBeGreaterThan(0);
  for (const part of leaves) {
    for (const percent of [0, 25, 50, 75, 100]) {
      const matrix = roomDoorPartMatrix(part, percent, true);
      for (const height of [-0.23, 0]) {
        const start = new Vector3(-0.5, height, 0).applyMatrix4(matrix);
        const end = new Vector3(0.5, height, 0).applyMatrix4(matrix);
        const ray = new Raycaster(start, end.clone().sub(start).normalize(), 0, start.distanceTo(end));
        const hits = ray.intersectObject(interior).map((hit) => hit.object.name);
        expect(hits, part.door.id + ' at ' + percent + '%').toEqual([]);
      }
    }
  }
}

/** Count submitted, indexed geometry rather than unreferenced original furniture vertices. */
function measure(room: Object3D) {
  let batches = 0, triangles = 0;
  room.traverseVisible((mesh) => {
    if (!(mesh instanceof Mesh)) return;
    batches++;
    triangles += (mesh.geometry.index?.count ?? mesh.geometry.getAttribute('position').count) / 3;
  });
  return { batches, triangles };
}

/** A whole batch can remain visible for a neighbouring room. Check only its submitted indices. */
function checkForLeftovers(model: Object3D, floor: FloorId, ids: readonly string[], cutaway: boolean) {
  const areas = ids.map((id) => getRoom(id).bounds!);
  const point = new Vector3();
  const leftovers = new Set<string>();
  model.traverseVisible((mesh) => {
    if (!(mesh instanceof Mesh)) return;
    const fixture = cutaway && mesh.name.startsWith(floor + '--luxury-device-');
    if (!fixture && !mesh.name.startsWith(floor + '--furniture-')) return;
    const position = mesh.geometry.getAttribute('position');
    const index = mesh.geometry.getIndex();
    for (let i = 0; i < (index?.count ?? position.count); i++) {
      point.fromBufferAttribute(position, index?.getX(i) ?? i).applyMatrix4(mesh.matrixWorld);
      if (fixture && point.y < 2.49) continue;
      if (areas.some(([x0, x1, z0, z1]) => point.x > x0 && point.x < x1 && point.z > z0 && point.z < z1)) {
        leftovers.add(mesh.name);
        break;
      }
    }
  });
  expect([...leftovers]).toEqual([]);
}

/** Shared room navigation must never imply shared device readings or lighting state. */
function checkCircuitGrants(model: Object3D, suite: readonly string[]) {
  const states = Object.fromEntries(suite.map((id) => [id + '-light', { on: true, level: 60 }]));
  const lamps = suite.map((id) => {
    const mesh = model.getObjectByName(id + '-lamp');
    if (!(mesh instanceof Mesh && mesh.material instanceof MeshStandardMaterial)) throw new Error('Missing accent light in ' + id);
    return mesh.material;
  });
  lightInteriors(model, FULL_SCENE_ACCESS, states);
  for (const lamp of lamps) expect(lamp.emissiveIntensity).toBeGreaterThan(0);
  lightInteriors(model, {
    ...EMPTY_SCENE_ACCESS, interiorLayout: true, roomIds: [suite[0]], deviceIds: [suite[0] + '-light'],
  }, states);
  expect(lamps[0].emissiveIntensity).toBeGreaterThan(0);
  if (lamps[1]) expect(lamps[1].emissiveIntensity).toBe(0);
  lightInteriors(model, EMPTY_SCENE_ACCESS, states);
  for (const lamp of lamps) expect(lamp.emissiveIntensity).toBe(0);
}

describe('Seaview guest rooms', () => {
  it('links both entries in each guest suite without including the primary spa or neighbouring bedrooms', () => {
    for (const pair of pairs) {
      for (const id of pair) expect(suiteKey(id)).toBe(pair[0]);
    }
    expect(suiteKey('bath-5')).toBeUndefined();
    expect(suiteKey('master')).toBeUndefined();
  });

  it('offers only the active suite’s viewpoints, with no bedroom link in the shared bath', () => {
    for (const pair of pairs) {
      const expected = pair.length === 1 ? ['vanity', 'shower'] : ['bedroom', 'lounge', 'vanity', 'shower'];
      for (const id of pair) {
        const views = viewsForRoom(id);
        expect(views.map((view) => view.id)).toEqual(expected);
        expect(views.map((view) => view.room)).toEqual(pair.flatMap((room) => [room, room]));
        for (const { room, eye, portraitEye } of views) {
          const [left, right, back, front] = getRoom(room).bounds!;
          for (const [x, , z] of portraitEye ? [eye, portraitEye] : [eye]) {
            expect(x > left && x < right && z > back && z < front, room).toBe(true);
          }
        }
      }
    }
    expect(viewsForRoom('living')).toEqual([]);
  });

  it.each(['ground', 'upper'] as const)('fits the %s cutaway and isolates every placement preview', async (floor) => {
    const cached = await loadHouse(floor);
    const model = cached.clone(true);
    fitInteriors(model, true, '', floor);
    model.updateMatrixWorld(true);
    const visible = rooms.filter((id) => getRoom(id).floor === floor);
    const detail = model.getObjectByName(INTERIOR)!;
    checkForLeftovers(model, floor, visible, true);
    expect(detail.children.filter((room) => isGuestRoom(room.name)).map((room) => room.name).sort()).toEqual([...visible].sort());
    for (const id of visible) {
      const room = detail.getObjectByName(id)!;
      if (id.startsWith('bedroom-')) checkLampSupports(room, 0);
      const cost = measure(room);
      expect(cost.batches, id).toBeLessThanOrEqual(12);
      expect(cost.triangles, id).toBeLessThan(40000);
      const placement = preparePlacementModel([cached], getRoom(id));
      const isolated = placement.getObjectByName(INTERIOR)!;
      expect(isolated.children.map((child) => child.name)).toEqual([id]);
      expect(measure(isolated)).toEqual(cost);
      disposePlacementModel(placement);
    }
    disposeInteriors(model);
    expect(cached.getObjectByName(INTERIOR)).toBeUndefined();
  });

  it('loads one suite at a time with clear door swings and independent lighting grants', async () => {
    const cached = await loadHouse('exterior');
    for (const suite of pairs) {
      const entry = suite[0];
      const { floor } = getRoom(entry);
      const model = cached.clone(true);
      fitInteriors(model, false, '', floor, entry);
      model.updateMatrixWorld(true);
      const detail = model.getObjectByName(INTERIOR)!;
      expect(detail.children.filter((room) => isGuestRoom(room.name)).map((room) => room.name).sort()).toEqual([...suite].sort());
      const cost = measure(detail);
      expect(cost.batches, entry).toBeLessThanOrEqual(36);
      expect(cost.triangles, entry).toBeLessThan(85000);
      if (entry.startsWith('bedroom-')) checkLampSupports(detail.getObjectByName(entry)!, floor === 'upper' ? UPPER_ELEVATION : 0);
      checkForLeftovers(model, floor, suite, false);
      checkDoorSweeps(detail, suite);
      checkCircuitGrants(model, suite);
      disposeInteriors(model);
    }
    expect(cached.getObjectByName(INTERIOR)).toBeUndefined();
  });
});
