import { Box3, Mesh, Raycaster, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { getRoom } from '../data';
import { disposeInteriors, fitInteriors, INTERIOR } from './interiorRooms';
import { checkStorageDoors, loadHouse } from './interiorTestHelpers';
import { PLAN_WALL_HEIGHT } from './planSection';
import { disposePlanWalls, finishPlanWalls } from './planWalls';
import { disposeRoomGeometry, isolateRoomGeometry } from './roomPrivacy';

describe('Southeast hall and wardrobe', () => {
  it.each(['ground', 'exterior'] as const)('closes the porch and closet while keeping the linen door separate in %s', async asset => {
    const source = await loadHouse(asset);
    const model = source.clone(true);
    const plan = asset === 'ground';
    fitInteriors(model, plan, '', 'ground', 'bedroom-1');
    if (plan) finishPlanWalls(model, 'ground', '', source);
    model.updateMatrixWorld(true);
    const surfaces = [model.getObjectByName('ground--ivory')!, model.getObjectByName(INTERIOR)!];
    if (plan) surfaces.push(model.getObjectByName('floor-plan-joinery')!);
    const y = plan ? 0.4 : 1.3;
    // Walk from the porch to the old opening, then along the hall to D05.
    for (const [x, z, expected] of [[3.32, -11.39, -11.492], [4.8, -12.3, -12.704], [6.4205, -12.3, -12.753]]) {
      const probe = new Raycaster(new Vector3(x, y, z), new Vector3(0, 0, -1));
      expect(probe.intersectObjects(surfaces)[0]?.point.z, String(x)).toBeCloseTo(expected, 3);
    }
    // Keep the original tall wardrobe out of the aisle and the replacement against the west wall.
    const old = model.getObjectByName('ground--furniture-teak') as Mesh;
    const aisle = new Raycaster(new Vector3(4.7, 1.3, -13.4), new Vector3(0, 0, -1), 0, 0.88);
    if (old.visible) expect(aisle.intersectObject(old)).toHaveLength(0);
    const drawers = new Raycaster(new Vector3(4.05, 0.22, -13.36), new Vector3(1, 0, 0));
    expect(drawers.intersectObjects(surfaces)[0]?.point.x).toBeCloseTo(5.3535, 3);
    checkStorageDoors(surfaces, plan, ['bedroom-1-door', 'bath-1-door', 'bedroom-1-closet-door']);
    if (plan) disposePlanWalls(model, 'ground');
    disposeInteriors(model);
  });

  it('keeps the corrected entry and closed porch inside the isolated bedroom perimeter', async () => {
    const source = await loadHouse('ground');
    const room = getRoom('bedroom-1');
    const model = isolateRoomGeometry(source, room);
    fitInteriors(model, true, room.id);
    finishPlanWalls(model, 'ground', room.id, source);
    model.updateMatrixWorld(true);
    const walls = model.getObjectByName('floor-plan-joinery-matte')!;
    expect(new Box3().setFromObject(walls).max.x).toBeCloseTo(4.032, 3);
    for (const [x, z] of [[3.32, -11.568], [3.956, -11.69], [3.956, -12.615]]) {
      const ray = new Raycaster(new Vector3(x, 1, z), new Vector3(0, -1, 0));
      expect(ray.intersectObject(walls)[0]?.point.y).toBeCloseTo(PLAN_WALL_HEIGHT, 4);
    }
    for (const z of [-12.174, -13.36, -15.61]) {
      const opening = new Raycaster(new Vector3(3.956, 1, z), new Vector3(0, -1, 0));
      expect(opening.intersectObject(walls)).toHaveLength(0);
    }
    disposePlanWalls(model, 'ground');
    disposeInteriors(model);
    disposeRoomGeometry(model);
  });
});
