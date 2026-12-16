import { Box3, Mesh, Raycaster, Vector3 } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { getRoom } from '../data';
import { createHouseExterior, disposeHouseDetail } from './houseExterior';
import { disposeInteriors, fitInteriors } from './interiorRooms';
import { checkStorageDoors, loadHouse } from './interiorTestHelpers';
import { PLAN_WALL_HEIGHT } from './planSection';
import { disposePlanWalls, finishPlanWalls } from './planWalls';
import { disposeRoomGeometry, isolateRoomGeometry } from './roomPrivacy';

describe('Southeast corridor and fitted storage', () => {
  it.each(['ground', 'exterior'] as const)('separates the two cupboards and preserves all four openings in %s', async asset => {
    const plan = asset === 'ground';
    const source = await loadHouse(asset);
    const model = source.clone(true);
    const wall = model.getObjectByName('ground--ivory') as Mesh;
    const original = wall.geometry;
    const untouched = original.getAttribute('position').array.slice();
    const veranda = plan ? undefined : createHouseExterior(model);
    if (veranda) model.add(veranda);
    fitInteriors(model, plan, '', 'ground', plan ? '' : 'bedroom-4');
    if (plan) finishPlanWalls(model, 'ground', '', source);
    model.updateMatrixWorld(true);
    const storage = model.getObjectByName('ground-storage')!;
    const partitions = plan ? model.getObjectByName('floor-plan-joinery-matte')! : storage;
    const surfaces = [wall, partitions];
    if (veranda) surfaces.push(veranda);
    // Sample the hall wall, both former gaps at its inside edge, the divider and the garden return.
    for (const [x, z] of [[10.276, -7.44], [10.276, -6.648], [10.38, -6.996], [10.38, -6.3], [11.5, -6.648], [14.55, -6.648]]) {
      const ray = new Raycaster(new Vector3(x, 2.9, z), new Vector3(0, -1, 0));
      const y = ray.intersectObjects(surfaces)[0]?.point.y;
      expect(y, [x, z].join(',')).toBeCloseTo(plan ? PLAN_WALL_HEIGHT : 2.7964, 3);
    }
    checkStorageDoors(plan ? [...surfaces, storage] : surfaces, plan,
      ['kitchen-store-door', 'bedroom-4-closet-door', 'bedroom-4-door', 'hall-storage-door']);
    if (plan) expect(new Box3().setFromObject(storage).max.y).toBeLessThan(PLAN_WALL_HEIGHT);
    // Full-height cabinet doors must not remain behind the folding leaves, even in a shared material batch.
    const through = new Raycaster(new Vector3(12.9, 1.1, -6.2), new Vector3(0, 0, -1), 0, 0.72);
    for (const finish of ['teak', 'oak', 'brass']) {
      const old = model.getObjectByName('ground--furniture-' + finish)!;
      if (old.visible) expect(through.intersectObject(old)).toHaveLength(0);
    }
    const release = vi.spyOn(wall.geometry, 'dispose');
    if (plan) disposePlanWalls(model, 'ground');
    if (veranda) disposeHouseDetail(veranda);
    disposeInteriors(model);
    expect(release).toHaveBeenCalledOnce();
    expect(wall.geometry).not.toBe(original);
    expect(original.getAttribute('position').array).toEqual(untouched);
  });

  it.each(['ground', 'exterior'] as const)('keeps the southwest wardrobe separate from hall linen storage in %s', async asset => {
    const source = await loadHouse(asset);
    const model = source.clone(true);
    const plan = asset === 'ground';
    fitInteriors(model, plan, '', 'ground', 'bedroom-3');
    if (plan) finishPlanWalls(model, 'ground', '', source);
    model.updateMatrixWorld(true);
    const surfaces = [model.getObjectByName('ground--ivory')!, model.getObjectByName('ground-storage')!];
    if (plan) surfaces.push(model.getObjectByName('floor-plan-joinery')!);
    const partition = new Raycaster(new Vector3(9.27, 0.4, -2.49), new Vector3(1, 0, 0));
    expect(partition.intersectObjects(surfaces)[0]?.point.x).toBeCloseTo(9.274, 3);
    checkStorageDoors(surfaces, plan, ['bedroom-3-door', 'bedroom-3-closet-door', 'bath-3-door', 'hall-storage-door']);
    if (plan) disposePlanWalls(model, 'ground');
    disposeInteriors(model);
  });

  it('closes the isolated bedroom corner without revealing the hall, dining cupboard or wardrobe contents', async () => {
    const source = await loadHouse('ground');
    const room = getRoom('bedroom-4');
    const isolated = isolateRoomGeometry(source, room);
    fitInteriors(isolated, true, room.id);
    finishPlanWalls(isolated, 'ground', room.id, source);
    isolated.updateMatrixWorld(true);
    const perimeter = isolated.getObjectByName('floor-plan-joinery-matte')!;
    const bounds = new Box3().setFromObject(perimeter);
    expect(bounds.min.z).toBeCloseTo(-6.376, 3);
    expect(isolated.getObjectByName('ground-storage')).toBeUndefined();
    for (const x of [10.276, 10.38, 11.8, 12.9]) {
      const ray = new Raycaster(new Vector3(x, 1, -6.3), new Vector3(0, -1, 0));
      expect(ray.intersectObject(perimeter).length > 0, String(x)).toBe(x !== 12.9);
    }
    disposePlanWalls(isolated, 'ground');
    disposeInteriors(isolated);
    disposeRoomGeometry(isolated);
  });
});
