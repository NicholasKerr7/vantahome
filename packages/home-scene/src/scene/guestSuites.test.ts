import { Raycaster, Vector3, type Object3D } from 'three';
import { describe, expect, it } from 'vitest';
import { getDevice, getRoom } from '../data';
import { disposePlacementModel, preparePlacementModel } from '../placement/placementModels';
import { guestBaths, guestBedrooms, isGuestRoom, suiteKey } from './guestFinishes';
import { disposeInteriors, fitInteriors, INTERIOR } from './interiorRooms';
import { checkCircuitGrants, checkDoorSweeps, checkForLeftovers, loadHouse, measure } from './interiorTestHelpers';
import { viewsForRoom } from './suiteViews';
import { UPPER_ELEVATION } from './types';

const rooms = [...guestBedrooms, ...guestBaths];
const pairs = [
  ['bedroom-1', 'bath-1'], ['bedroom-2', 'bath-2'], ['bedroom-3', 'bath-3'],
  ['bedroom-4', 'bath-4'], ['bedroom-5', 'bath-6'], ['bath-7'],
] as const;

/** Each fitted bedside lamp needs a real surface beneath it, including the raised northwest shelf. */
function checkLampSupports(bedroom: Object3D, elevation: number) {
  for (const side of ['left', 'right']) {
    const id = bedroom.name + '-bedside-' + side;
    const [x, y, z] = getDevice(id)!.position;
    const ray = new Raycaster(new Vector3(x, elevation + y + 0.01, z), new Vector3(0, -1, 0), 0, 0.02);
    expect(ray.intersectObject(bedroom)[0]?.point.y, id).toBeCloseTo(elevation + y, 3);
  }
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
      const windows = ['bedroom-1', 'bedroom-3', 'bedroom-5'].includes(pair[0]) ? ['window', 'window-2'] : ['window'];
      const expected = pair.length === 1 ? ['vanity', 'shower'] : ['bedroom', 'lounge', ...windows, 'vanity', 'shower'];
      for (const id of pair) {
        const views = viewsForRoom(id);
        expect(views.map((view) => view.id)).toEqual(expected);
        expect(views.map((view) => view.room)).toEqual(expected.map((_, index) => index < expected.length - 2 ? pair[0] : pair[pair.length - 1]));
        for (const { room, eye, portraitEye } of views) {
          const [left, right, back, front] = getRoom(room).bounds!;
          for (const [x, , z] of portraitEye ? [eye, portraitEye] : [eye]) {
            expect(x > left && x < right && z > back && z < front, room).toBe(true);
          }
        }
      }
    }
    expect(viewsForRoom('living').every((lens) => lens.room === 'living')).toBe(true);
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
