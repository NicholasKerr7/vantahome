import { readFileSync } from 'node:fs';
import { Box3, Mesh, MeshStandardMaterial, Raycaster, Texture, Triangle, Vector3, type Object3D } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { expect } from 'vitest';
import { getRoom, type FloorId } from '../data';
import { ROOM_DOORS } from '../roomDoors';
import { EMPTY_SCENE_ACCESS, FULL_SCENE_ACCESS } from '../sceneAccess';
import { lightInteriors } from './interiorRooms';
import { createRoomDoorParts, roomDoorPartMatrix } from './roomDoorGeometry';

/** Use actual floor and house meshes. Only substitute the browser image decoder. */
export async function loadHouse(name: FloorId | 'exterior') {
  const bytes = readFileSync(new URL(`../../public/models/${name}.glb`, import.meta.url));
  const loader = new GLTFLoader().register(() => ({ name: 'GeometryOnly', loadTexture: async () => new Texture() }));
  return (await loader.parseAsync(Uint8Array.from(bytes).buffer, '')).scene;
}

/** Sample real moving door panels, including the two folding closets, at knee and handle heights. */
export function checkDoorSweeps(interior: Object3D, suite: readonly string[]) {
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

/**
 * Sweep each panel and projecting handle through the finished space. Collect nearby triangles
 * once per mesh and test in the moving part's local coordinates to catch grazing corners.
 */
export function checkStorageDoors(surfaces: Object3D[], plan: boolean, ids: readonly string[]) {
  const doors = ROOM_DOORS.filter(door => ids.includes(door.id));
  expect(doors).toHaveLength(ids.length);
  const parts = createRoomDoorParts(doors, plan).filter(part => part.surface === 'edge' || part.surface === 'metal');
  // Leave 0.1% for float precision where finishes merely touch.
  const unit = new Box3(new Vector3(-0.499, -0.499, -0.499), new Vector3(0.499, 0.499, 0.499));
  const poses = parts.flatMap(part => Array.from({ length: 21 }, (_, step) => {
    const pose = roomDoorPartMatrix(part, step * 5, !plan);
    const bounds = unit.clone().applyMatrix4(pose);
    return { bounds, inverse: pose.invert(), label: part.door.id + ' ' + part.surface + ' at ' + step * 5 + '%' };
  }));
  const world = new Triangle(), local = new Triangle(), bounds = new Box3();
  const vertices = [world.a, world.b, world.c];
  for (const surface of surfaces) {
    surface.traverseVisible(mesh => {
      if (!(mesh instanceof Mesh)) return;
      const area = new Box3().setFromObject(mesh);
      const nearby = poses.filter(pose => pose.bounds.intersectsBox(area));
      if (!nearby.length) return;
      const position = mesh.geometry.getAttribute('position'), index = mesh.geometry.getIndex();
      for (let i = 0; i < (index?.count ?? position.count); i += 3) {
        for (let j = 0; j < 3; j++) {
          vertices[j].fromBufferAttribute(position, index?.getX(i + j) ?? i + j).applyMatrix4(mesh.matrixWorld);
        }
        bounds.setFromPoints(vertices);
        for (const pose of nearby) {
          if (!pose.bounds.intersectsBox(bounds)) continue;
          local.a.copy(world.a).applyMatrix4(pose.inverse);
          local.b.copy(world.b).applyMatrix4(pose.inverse);
          local.c.copy(world.c).applyMatrix4(pose.inverse);
          if (unit.intersectsTriangle(local)) throw new Error(pose.label + ' intersects ' + mesh.name);
        }
      }
    });
  }
}

/** Count submitted, indexed geometry rather than unreferenced original furniture vertices. */
export function measure(room: Object3D) {
  let batches = 0, triangles = 0;
  room.traverseVisible((mesh) => {
    if (!(mesh instanceof Mesh)) return;
    batches++;
    triangles += (mesh.geometry.index?.count ?? mesh.geometry.getAttribute('position').count) / 3;
  });
  return { batches, triangles };
}

/** A whole batch can remain visible for a neighbouring room. Check only its submitted indices. */
export function checkForLeftovers(model: Object3D, floor: FloorId, ids: readonly string[], cutaway: boolean) {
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
export function checkCircuitGrants(model: Object3D, suite: readonly string[]) {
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
