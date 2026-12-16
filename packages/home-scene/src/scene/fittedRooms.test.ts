import { Mesh, Raycaster, Vector3, type Object3D } from 'three';
import { describe, expect, it } from 'vitest';
import { getDevice, getRoom } from '../data';
import { disposePlacementModel, preparePlacementModel } from '../placement/placementModels';
import { EMPTY_SCENE_ACCESS, FULL_SCENE_ACCESS } from '../sceneAccess';
import { disposeInteriors, fitInteriors, INTERIOR } from './interiorRooms';
import { checkCircuitGrants, checkDoorSweeps, checkForLeftovers, loadHouse, measure } from './interiorTestHelpers';
import { laundryLoads, turnLaundryLoads } from './laundryDrums';
import { disposeRoomGeometry, isolateRoomGeometry } from './roomPrivacy';
import { fittedRooms, interiorGroup, type FittedRoom } from './roomViews';
import { onSuiteCeiling, viewsForRoom } from './suiteViews';
import { UPPER_ELEVATION } from './types';

/** Retain the actual television face and check the cabinet supports the existing speaker. */
function checkMediaWall(model: Object3D, original: Object3D, elevation: number) {
  const originalScreen = original.getObjectByName('family-tv-screen');
  const screen = model.getObjectByName('family-tv-screen');
  if (!(screen instanceof Mesh && originalScreen instanceof Mesh)) throw new Error('Missing family television');
  expect(screen.visible).toBe(true);
  expect(screen.geometry).toBe(originalScreen.geometry);
  expect(screen.material).toBe(originalScreen.material);
  const family = model.getObjectByName(INTERIOR)!.getObjectByName('family')!;
  const [x, y, z] = getDevice('family-speaker')!.position;
  const down = new Raycaster(new Vector3(x, elevation + y + 0.01, z), new Vector3(0, -1, 0), 0, 0.02);
  expect(down.intersectObject(family)[0]?.point.y).toBeCloseTo(elevation + y, 3);
  if (!elevation) return;
  // Ensure the fitted surround does not lay a new opaque surface over the live display.
  const [tx, ty, tz] = getDevice('family-tv')!.position;
  const front = new Raycaster(new Vector3(tx, elevation + ty + 0.34, tz - 0.5), new Vector3(0, 0, 1), 0, 0.65);
  expect(front.intersectObjects([screen, family])[0]?.object.name).toBe(screen.name);
}

/** Old surfaces must be removed from picking as well as rendering on both model exports. */
function checkRetiredPart(model: Object3D, original: Object3D, name: string) {
  expect(original.getObjectByName(name)?.visible, name).toBe(true);
  const oldPart = model.getObjectByName(name);
  expect(oldPart?.visible, name).toBe(false);
  expect(oldPart?.layers.mask, name).toBe(0);
}

/** The original washer and dryer windows are individual meshes outside the cabinet batches. */
function checkReplacedStack(model: Object3D, original: Object3D) {
  for (const kind of ['washer', 'dryer']) {
    for (const surface of ['door-ring', 'door-window', 'drum']) {
      checkRetiredPart(model, original, kind + '-' + surface);
    }
  }
}

/** Keep the single-room editor and tour bounded as the finish schedules evolve. */
function checkBudget(room: Object3D, cutaway: boolean) {
  const { batches, triangles } = measure(room);
  expect(triangles, room.name).toBeGreaterThan(1000);
  expect(triangles, room.name).toBeLessThan(cutaway ? 40000 : 60000);
  expect(batches, room.name).toBeLessThanOrEqual(cutaway ? 12 : 15);
}

/** A restricted tour must not use the open passage as a grant to the adjoining room. */
function checkPrivateTour(cached: Object3D, id: FittedRoom) {
  const room = getRoom(id);
  const model = isolateRoomGeometry(cached, room, true);
  fitInteriors(model, false, id, room.floor, id);
  const detail = model.getObjectByName(INTERIOR)!;
  expect(detail.children.map((child) => child.name)).toEqual([id]);
  if (id === 'gym') checkRetiredPart(model, cached, 'upper--sage');
  checkBudget(detail.children[0], false);
  checkCircuitGrants(model, [id]);
  disposeInteriors(model);
  disposeRoomGeometry(model);
}

describe('Seaview fitted rooms', () => {
  it('shares the open upstairs geometry but keeps every lens and device in its own room', () => {
    expect(interiorGroup('gym')).toBe('family');
    expect(interiorGroup('family')).toBe('family');
    expect(interiorGroup('laundry')).not.toBe(interiorGroup('kitchen'));
    const lenses = {
      family: ['cinema', 'lounge', 'library', 'landing', 'hall', 'balcony', 'terrace'],
      gym: ['studio', 'strength', 'cardio', 'sundeck'],
      laundry: ['stack', 'linen'],
    };
    for (const id of fittedRooms) {
      const views = viewsForRoom(id);
      expect(views.map((view) => view.id)).toEqual(lenses[id]);
      expect(views.every((view) => view.room === id)).toBe(true);
      expect(onSuiteCeiling(id + '-light')).toBe(true);
    }
    expect(onSuiteCeiling('family-speaker')).toBe(false);
    expect(onSuiteCeiling('laundry-dryer')).toBe(false);
  });

  it.each(['ground', 'upper'] as const)('uses the same %s furniture in plan and isolated placement', async (floor) => {
    const cached = await loadHouse(floor);
    const plan = cached.clone(true);
    fitInteriors(plan, true, '', floor);
    plan.updateMatrixWorld(true);
    const ids = fittedRooms.filter((id) => getRoom(id).floor === floor);
    checkForLeftovers(plan, floor, ids, true);
    if (floor === 'upper') {
      checkMediaWall(plan, cached, 0);
      checkRetiredPart(plan, cached, 'upper--sage');
    } else checkReplacedStack(plan, cached);
    expect(laundryLoads(plan, FULL_SCENE_ACCESS)).toHaveLength(floor === 'ground' ? 2 : 0);
    for (const id of ids) {
      const room = plan.getObjectByName(INTERIOR)!.getObjectByName(id)!;
      checkBudget(room, true);
      const placement = preparePlacementModel([cached], getRoom(id));
      const detail = placement.getObjectByName(INTERIOR)!;
      expect(detail.children.map((child) => child.name)).toEqual([id]);
      expect(measure(detail)).toEqual(measure(room));
      disposePlacementModel(placement);
    }
    disposeInteriors(plan);
    expect(cached.getObjectByName(INTERIOR)).toBeUndefined();
  });

  it('fits the media wall, clears both studio exits and isolates each room on grant changes', async () => {
    const cached = await loadHouse('exterior');
    for (const id of fittedRooms) checkPrivateTour(cached, id);
    const model = cached.clone(true);
    fitInteriors(model, false, '', 'upper', interiorGroup('gym'));
    model.updateMatrixWorld(true);
    const detail = model.getObjectByName(INTERIOR)!;
    const rooms = ['family', 'gym'];
    expect(detail.children.map((room) => room.name)).toEqual(['upper-storage', ...rooms]);
    for (const room of detail.children) checkBudget(room, false);
    checkForLeftovers(model, 'upper', rooms, false);
    checkRetiredPart(model, cached, 'upper--sage');
    checkDoorSweeps(detail, [...rooms, 'bath-7', 'master']);
    checkCircuitGrants(model, rooms);
    checkCircuitGrants(model, ['gym', 'family']);
    checkMediaWall(model, cached, UPPER_ELEVATION);
    disposeInteriors(model);
    expect(cached.getObjectByName(INTERIOR)).toBeUndefined();
  });

  it('moves only authorized running laundry loads, preserving paused poses across a long frame', async () => {
    const cached = await loadHouse('exterior');
    const model = cached.clone(true);
    fitInteriors(model, false, '', 'ground', 'laundry');
    model.updateMatrixWorld(true);
    const detail = model.getObjectByName(INTERIOR)!;
    checkReplacedStack(model, cached);
    checkForLeftovers(model, 'ground', ['laundry'], false);
    checkDoorSweeps(detail, ['laundry']);
    checkCircuitGrants(model, ['laundry', 'kitchen']);
    const loads = laundryLoads(model, FULL_SCENE_ACCESS);
    expect(loads.map(({ kind }) => kind)).toEqual(['washer', 'dryer']);
    const [washer, dryer] = loads.map(({ rotor }) => rotor);
    const shared = { ...EMPTY_SCENE_ACCESS, interiorLayout: true, roomIds: ['laundry'] };
    expect(laundryLoads(model, shared)).toEqual([]);
    const dryerOnly = laundryLoads(model, { ...shared, deviceIds: ['laundry-dryer'] });
    expect(dryerOnly.map(({ kind }) => kind)).toEqual(['dryer']);
    const running = { on: true, level: 50 };
    const both = { 'laundry-washer': running, 'laundry-dryer': running };
    turnLaundryLoads(dryerOnly, both, 10);
    expect(washer.rotation.z).toBe(0);
    expect(dryer.rotation.z).toBeCloseTo(0.065 * 2.05);
    const held = dryer.rotation.z;
    turnLaundryLoads(loads, { ...both, 'laundry-dryer': { on: false, level: 50, settings: { laundryActivity: 'paused' } } }, 0.04);
    expect(washer.rotation.z).toBeGreaterThan(0);
    expect(dryer.rotation.z).toBe(held);
    disposeInteriors(model);
    expect(cached.getObjectByName(INTERIOR)).toBeUndefined();
  });
});
