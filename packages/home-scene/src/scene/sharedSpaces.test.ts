import { Mesh, Raycaster, Vector3, type Object3D } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { getDevice, type FloorId } from '../data';
import { ROOM_DOORS } from '../roomDoors';
import { createHouseExterior, disposeHouseDetail } from './houseExterior';
import { disposeInteriors, fitInteriors } from './interiorRooms';
import { loadHouse, measure } from './interiorTestHelpers';
import { createRoomDoorParts, roomDoorPartMatrix } from './roomDoorGeometry';
import { fitSharedSpaces, SHARED_SPACES } from './sharedSpaces';
import { UPPER_ELEVATION } from './types';

/** Probe each finished tread and the clear column above it, including the two-storey pendant. */
function checkStair(stair: Object3D, floorOffset: number, topLanding: boolean) {
  const down = new Vector3(0, -1, 0), up = new Vector3(0, 1, 0);
  /** The floor plans put their own finished floor at 12 mm above zero. */
  function step(x: number, z: number, riser: number) {
    const y = floorOffset + 0.012 + UPPER_ELEVATION * riser / 16;
    const foot = new Vector3(x, y + 0.08, z);
    const hit = new Raycaster(foot, down, 0, 0.1).intersectObject(stair)[0];
    expect(hit?.point.y, 'Walking surface on riser ' + riser).toBeCloseTo(y, 3);
    const overhead = new Raycaster(foot, up, 0, 1.92).intersectObject(stair);
    expect(overhead.map(({ object }) => object.name), 'Headroom on riser ' + riser).toEqual([]);
  }
  for (const lane of [-0.35, 0, 0.35]) {
    for (let i = 0; i < 7; i++) {
      step(7.578 - i * 0.26, -6.352 + lane, i + 1);
      step(6.018 + i * 0.26, -5.16 + lane, i + 9);
    }
    step(7.747, -5.16 + lane, 16);
    if (topLanding) for (const x of [7.93, 8.62, 9.19]) step(x, -5.16 + lane, 16);
  }
  for (const z of [-6.61, -6.35, -5.77, -5.16, -4.86]) step(5.49, z, 8);
}

/** Sweep the same hinged, paired and folding leaf transforms used on both plans and in the house. */
function checkOpenings(shared: Object3D, floor: FloorId, plan: boolean) {
  const doors = ROOM_DOORS.filter((door) => door.floor === floor);
  const leaves = createRoomDoorParts(doors, plan).filter((part) => part.surface === 'edge');
  const blocked = new Set<string>();
  for (const part of leaves) {
    for (let percent = 0; percent <= 100; percent += 10) {
      const matrix = roomDoorPartMatrix(part, percent, !plan);
      for (const height of [-0.42, -0.23, 0, 0.36]) {
        const a = new Vector3(-0.5, height, 0).applyMatrix4(matrix);
        const b = new Vector3(0.5, height, 0).applyMatrix4(matrix);
        const ray = new Raycaster(a, b.clone().sub(a).normalize(), 0, a.distanceTo(b));
        for (const hit of ray.intersectObject(shared)) blocked.add(part.door.id + ' / ' + hit.object.name);
      }
    }
  }
  expect([...blocked]).toEqual([]);
}

/** The front entry uses its own pivot at the jamb, separate from the room door instances. */
function checkEntry(shared: Object3D) {
  const entry = getDevice('entry-door')!;
  const [x, y, z] = entry.position;
  for (let i = 0; i <= 10; i++) {
    const yaw = entry.rotation[1] - i * Math.PI / 20;
    const direction = new Vector3(Math.cos(yaw), 0, -Math.sin(yaw));
    for (const height of [0.05, 0.53, 1.12, 1.98]) {
      const ray = new Raycaster(new Vector3(x, y + height, z), direction, 0, entry.dimensions[0]);
      expect(ray.intersectObject(shared).map((hit) => hit.object.name)).toEqual([]);
    }
  }
}

/** Check submitted indices only. The old outdoor sets share material batches with retained furniture. */
function oldFurniture(model: Object3D, floor: FloorId) {
  const point = new Vector3();
  const remaining = new Set<string>();
  model.traverseVisible((mesh) => {
    if (!(mesh instanceof Mesh) || !mesh.name.startsWith(floor + '--furniture-')) return;
    const positions = mesh.geometry.getAttribute('position');
    const indices = mesh.geometry.getIndex();
    for (let i = 0; i < (indices?.count ?? positions.count); i++) {
      const { x, z } = point.fromBufferAttribute(positions, indices?.getX(i) ?? i).applyMatrix4(mesh.matrixWorld);
      const porch = x > 2.67 && x < 4.72 && z > -11.49 && z < -7.072;
      const garden = floor === 'ground' ? x > 14.63 && x < 16.52 && z > -10.43 && z < -7.072
        : x > 12.665 && x < 16.605 && z > -16.136 && z < -7.137;
      if (porch || garden) {
        remaining.add(mesh.name);
        break;
      }
    }
  });
  return [...remaining];
}

/** Require a real batched surface so a removed fixture cannot silently turn a disposal check into a no-op. */
function surface(model: Object3D, name: string) {
  const mesh = model.getObjectByName(name);
  if (!(mesh instanceof Mesh)) throw new Error('Missing batch ' + name);
  return mesh;
}

describe('Seaview stair and outdoor clearances', () => {
  it.each(['ground', 'exterior'] as const)('clears the driveway landing in the %s model without cutting upstairs', async (view) => {
    const cached = await loadHouse(view);
    const model = cached.clone(true);
    const upper = model.getObjectByName('upper--bronze');
    const original = surface(cached, 'ground--bronze').geometry;
    const exterior = view === 'exterior' ? createHouseExterior(model) : undefined;
    if (exterior) model.add(exterior);
    else fitSharedSpaces(model, 'ground');
    model.updateMatrixWorld(true);
    const cut = surface(model, 'ground--bronze').geometry;
    expect(cut).not.toBe(original);
    const release = vi.spyOn(cut, 'dispose');
    if (upper instanceof Mesh) expect(upper.geometry).toBe(surface(cached, 'upper--bronze').geometry);

    const clear = new Raycaster(new Vector3(), new Vector3(-1, 0, 0), 0, 2.25);
    const center = getDevice('kitchen-terrace-door')!.position[2];
    const visible: Mesh[] = [];
    model.traverseVisible(node => { if (node instanceof Mesh) visible.push(node); });
    for (const z of [center - 0.49, center, center + 0.49]) {
      for (const y of [0.08, 0.49, 0.74, 1.05, 1.65]) {
        clear.ray.origin.set(16.89, y, z);
        expect(clear.intersectObjects(visible, false).map(hit => hit.object.name)).toEqual([]);
      }
    }
    // The two short timber caps remain on either side of the opening.
    for (const z of [-9.8, -7.45]) {
      clear.ray.origin.set(16.89, exterior ? 1.064 : 0.735, z);
      expect(clear.intersectObjects(visible, false)[0].point.x).toBeCloseTo(16.6075, 4);
    }
    disposeInteriors(model);
    disposeHouseDetail(exterior);
    expect(release).toHaveBeenCalledOnce();
  });

  it.each(['ground', 'upper', 'downstairs', 'upstairs'] as const)('fits the %s presentation and protects the model cache', async (profile) => {
    const plan = profile === 'ground' || profile === 'upper';
    const floor = profile === 'ground' || profile === 'downstairs' ? 'ground' : 'upper';
    const cached = await loadHouse(plan ? floor : 'exterior');
    cached.updateMatrixWorld(true);
    const model = cached.clone(true);
    const name = floor === 'ground' ? 'ground--sand' : 'upper--bronze';
    const source = surface(cached, name).geometry;
    const originalCount = source.index!.count;
    const releaseSource = vi.spyOn(source, 'dispose');
    fitInteriors(model, plan, '', floor, floor === 'ground' ? 'living' : 'family', profile === 'downstairs');
    if (floor === 'ground') expect(Boolean(model.getObjectByName('gym-lamp'))).toBe(!plan);
    const previous = surface(model, name).geometry;
    const beforeStairCut = previous.index!.count;
    fitSharedSpaces(model, profile);
    model.updateMatrixWorld(true);
    const shared = model.getObjectByName(SHARED_SPACES)!;
    const stair = shared.getObjectByName('grand-stair')!;
    checkStair(stair, profile === 'upper' ? -UPPER_ELEVATION : 0, profile !== 'ground');
    const { batches, triangles } = measure(stair);
    expect(batches).toBeLessThanOrEqual(6);
    expect(triangles).toBeLessThan(plan ? 6000 : 15000);
    // Narrow the swept ray tests to the actual faces of each batched finish.
    shared.traverse((node) => {
      if (node instanceof Mesh) node.geometry.computeBoundingBox();
    });
    checkOpenings(shared, floor, plan);
    if (floor === 'ground') {
      checkEntry(shared);
      expect(shared.getObjectByName('arrival')).toBeDefined();
      expect(shared.getObjectByName('loggia')).toBeDefined();
    } else expect(shared.getObjectByName('terrace')).toBeDefined();
    expect(oldFurniture(cached, floor).length).toBeGreaterThan(0);
    expect(oldFurniture(model, floor)).toEqual([]);

    const replacement = surface(model, name);
    const cut = replacement.geometry;
    if (replacement.visible) expect(cut.index!.count).toBeLessThan(beforeStairCut);
    else expect(replacement.layers.mask).toBe(0);
    expect(cut).not.toBe(source);
    if (floor === 'ground') expect(cut).toBe(previous);
    const releaseCut = vi.spyOn(cut, 'dispose');
    const releaseStair = vi.spyOn(surface(shared, 'grand-stair-wood').geometry, 'dispose');
    disposeInteriors(model);
    expect(releaseStair).toHaveBeenCalledOnce();
    expect(releaseCut).toHaveBeenCalledOnce();
    expect(releaseSource).not.toHaveBeenCalled();
    expect(source.index!.count).toBe(originalCount);
    expect(cached.getObjectByName(SHARED_SPACES)).toBeUndefined();
  });
});
