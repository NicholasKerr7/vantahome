import { Box3, Mesh, Raycaster, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { getRoom } from '../data';
import { disposeInteriors, fitInteriors } from './interiorRooms';
import { checkStorageDoors, loadHouse, measure } from './interiorTestHelpers';
import { PLAN_WALL_HEIGHT } from './planSection';
import { disposeRoomGeometry, isolateRoomGeometry } from './roomPrivacy';
import { fitSharedSpaces } from './sharedSpaces';
import { UPPER_ELEVATION } from './types';

describe('Upper guest wardrobe and landing linen storage', () => {
  it.each(['upper', 'exterior'] as const)('fits both cupboards behind their own doors in %s', async asset => {
    const source = await loadHouse(asset);
    const model = source.clone(true);
    const plan = asset === 'upper';
    const floor = plan ? 0 : UPPER_ELEVATION;
    fitInteriors(model, plan, '', 'upper', 'family');
    fitSharedSpaces(model, plan ? 'upper' : 'upstairs');
    model.updateMatrixWorld(true);
    const storage = model.getObjectByName('upper-storage')!;
    const extent = new Box3().setFromObject(storage);
    expect(extent.min.y).toBeCloseTo(floor, 4);
    expect(extent.max.y - floor).toBeCloseTo(plan ? 0.746 : 2.5932, 3);
    expect(measure(storage).batches).toBeLessThanOrEqual(4);
    const surfaces = ['upper--ivory', 'upper-storage', 'upper-hall'].map(name => model.getObjectByName(name)!);
    checkStorageDoors(surfaces, plan, ['bedroom-5-door', 'bedroom-5-closet-door', 'upper-storage-door', 'bath-6-door']);

    // Inspect submitted surfaces, since clipped index buffers may retain unused vertices above the plan.
    const down = new Raycaster(new Vector3(0, floor + 2.4, 0), new Vector3(0, -1, 0));
    if (!plan) {
      for (const [x, z] of [[7.641, -4.534], [10.528, -3.315]]) {
        down.ray.origin.set(x, floor + 2.7, z);
        expect(down.intersectObject(storage)[0]?.point.y).toBeCloseTo(floor + 2.5932, 3);
      }
    }
    for (const [x, z] of [[8.45, -2.95], [9.08, -2.35], [9.95, -2.25]]) {
      down.ray.origin.set(x, floor + 2.4, z);
      for (const finish of ['teak', 'oak', 'ivory', 'brass']) {
        const original = model.getObjectByName('upper--furniture-' + finish)!;
        if (original.visible) expect(down.intersectObject(original)).toHaveLength(0);
      }
      const height = down.intersectObject(storage)[0]?.point.y - floor;
      if (x < 8.5) expect(height).toBeCloseTo(0.012, 3);
      else if (plan) expect(height).toBeLessThan(PLAN_WALL_HEIGHT);
      else expect(height).toBeGreaterThan(2);
    }
    expect((source.getObjectByName('upper--furniture-teak') as Mesh).geometry)
      .not.toBe((model.getObjectByName('upper--furniture-teak') as Mesh).geometry);
    disposeInteriors(model);
  });

  it('keeps the storage fitted on guest close-up and absent from isolated room models', async () => {
    const source = await loadHouse('exterior');
    const model = source.clone(true);
    fitInteriors(model, false, '', 'upper', 'bedroom-5');
    expect(model.getObjectByName('upper-storage')).toBeDefined();
    disposeInteriors(model);
    for (const id of ['bedroom-5', 'family']) {
      const isolated = isolateRoomGeometry(source, getRoom(id), true);
      fitInteriors(isolated, false, id, 'upper', id);
      expect(isolated.getObjectByName('upper-storage')).toBeUndefined();
      disposeInteriors(isolated);
      disposeRoomGeometry(isolated);
    }
  });
});
