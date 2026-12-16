import { Box3, Raycaster, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { getRoom } from '../data';
import { disposeInteriors, fitInteriors, INTERIOR } from './interiorRooms';
import { checkStorageDoors, loadHouse } from './interiorTestHelpers';
import { disposePlanWalls, finishPlanWalls } from './planWalls';
import { disposeRoomGeometry, isolateRoomGeometry } from './roomPrivacy';

describe('Southwest corridor and fitted wardrobe', () => {
  it.each(['ground', 'exterior'] as const)('opens D07 to the hall and D08 only to the bedroom in %s', async asset => {
    const plan = asset === 'ground';
    const source = await loadHouse(asset);
    const model = source.clone(true);
    fitInteriors(model, plan, '', 'ground', 'bedroom-2');
    if (plan) finishPlanWalls(model, 'ground', '', source);
    model.updateMatrixWorld(true);
    const surfaces = [model.getObjectByName('ground--ivory')!, model.getObjectByName(INTERIOR)!];
    if (plan) surfaces.push(model.getObjectByName('floor-plan-joinery')!);
    const y = plan ? 0.4 : 1.2;
    // The old doorway and open east end of the closet both face the living area.
    const entry = new Raycaster(new Vector3(10.02, y, -11.25), new Vector3(0, 0, -1));
    const end = new Raycaster(new Vector3(10, y, -11.28), new Vector3(1, 0, 0));
    expect(entry.intersectObjects(surfaces)[0]?.point.z).toBeCloseTo(-11.492, 3);
    expect(end.intersectObjects(surfaces)[0]?.point.x).toBeCloseTo(10.344, 3);
    // Cross the hall threshold, the former bathroom projection and the bifold opening.
    for (const ray of [
      new Raycaster(new Vector3(9.7, y, -12.174), new Vector3(-1, 0, 0), 0, 1.3),
      new Raycaster(new Vector3(9.18, y, -12.48), new Vector3(0, 0, -1), 0, 0.52),
      new Raycaster(new Vector3(11.46, y, -11.9), new Vector3(0, 0, 1), 0, 0.68),
    ]) expect(ray.intersectObjects(surfaces)).toHaveLength(0);
    checkStorageDoors(surfaces, plan, ['bedroom-2-door', 'bath-2-door', 'bedroom-2-closet-door']);

    // A tall panel used to remain in the back half of the closet even after the front was removed.
    for (const z of [-11, -10.7]) {
      const down = new Raycaster(new Vector3(11.46, 2.4, z), new Vector3(0, -1, 0));
      for (const finish of ['teak', 'oak', 'brass']) {
        const old = model.getObjectByName('ground--furniture-' + finish)!;
        if (old.visible) expect(down.intersectObject(old)).toHaveLength(0);
      }
    }
    if (plan) disposePlanWalls(model, 'ground');
    disposeInteriors(model);
  });

  it('limits the private plan to the corrected bedroom and its own openings', async () => {
    const source = await loadHouse('ground');
    const room = getRoom('bedroom-2');
    const model = isolateRoomGeometry(source, room);
    fitInteriors(model, true, room.id);
    finishPlanWalls(model, 'ground', room.id, source);
    model.updateMatrixWorld(true);
    const wall = model.getObjectByName('floor-plan-joinery-matte')!;
    const bounds = new Box3().setFromObject(wall);
    expect(bounds.min.x).toBeCloseTo(8.614, 3);
    expect(bounds.max.z).toBeCloseTo(-11.492, 3);
    expect(model.getObjectByName('ground-storage')).toBeUndefined();
    for (const [x, z, solid] of [[8.69, -12.174, false], [8.69, -11.7, true], [10.02, -11.568, true], [11.46, -11.568, false]] as const) {
      const down = new Raycaster(new Vector3(x, 1, z), new Vector3(0, -1, 0));
      expect(down.intersectObject(wall).length > 0, [x, z].join(',')).toBe(solid);
    }
    disposePlanWalls(model, 'ground');
    disposeInteriors(model);
    disposeRoomGeometry(model);
  });
});
