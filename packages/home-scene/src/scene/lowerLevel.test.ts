import { Box3, Mesh, MeshStandardMaterial, Vector3 } from 'three';
import { beforeAll, describe, expect, it } from 'vitest';
import { ROOMS } from '../data';
import { EMPTY_SCENE_ACCESS, FULL_SCENE_ACCESS } from '../sceneAccess';
import { createDefaultState } from '../state';
import { hasGardenFacadeChanges, prepareLowerLevel } from './lowerLevel';
import { sceneReadinessKey, scopeSceneDeviceStates } from './scenePresentationAccess';
import { landscapeMesh, loadLandscape } from './testing/loadLandscape';
import { LOWER_ELEVATION } from './types';

const states = createDefaultState().deviceStates;
const open = { on: true, level: 100 };
const closed = { on: false, level: 0 };

describe('furnished Lower floor', () => {
  let source: Awaited<ReturnType<typeof loadLandscape>>;
  beforeAll(async () => { source = await loadLandscape('lower'); });

  it('keeps the terrace slab and foundations out of the 78 cm plan but present in the full view', () => {
    const plan = prepareLowerLevel(source, true);
    const full = prepareLowerLevel(source, false);
    plan.animate(states, 0, true);
    expect(new Box3().setFromObject(plan.model).max.y).toBeLessThan(1.1);
    expect(new Box3().setFromObject(landscapeMesh(plan.model, 'lower-all--cut-structure')).max.y).toBeCloseTo(0.78);
    expect(plan.model.getObjectByName('lower-all--tall-site')).toBeUndefined();
    expect(full.model.getObjectByName('lower-all--tall-site')).toBeInstanceOf(Mesh);
    expect(full.model.position.y).toBeCloseTo(LOWER_ELEVATION);
    expect(sceneReadinessKey(FULL_SCENE_ACCESS, 'immersive', 'lower-guest'))
      .not.toEqual(sceneReadinessKey(FULL_SCENE_ACCESS, 'immersive', 'family'));
    expect(hasGardenFacadeChanges(states)).toBe(false);
    expect(hasGardenFacadeChanges({ ...states, 'lower-guest-door': open })).toBe(false);
    expect(hasGardenFacadeChanges({ ...states, 'lower-kitchen-window': open })).toBe(true);
    plan.dispose();
    full.dispose();
  });

  it.each(ROOMS.filter(room => room.floor === 'lower'))('isolates $id and omits shared or adjoining geometry', room => {
    const floor = prepareLowerLevel(source, true, room.id);
    const surfaces = floor.model.children.filter(node => node.name);
    expect(surfaces.some(node => node.name.endsWith('--furniture'))).toBe(true);
    expect(surfaces.every(node => node.name.startsWith(room.id + '--'))).toBe(true);
    floor.dispose();
  });

  it.each([true, false])('runs independent doors, tilt sash and centre draw in plan mode %s', plan => {
    const floor = prepareLowerLevel(source, plan);
    const prefix = plan ? 'cut-' : 'tall-';
    /** Find the exact live batch, including handed panels that share a control. */
    const part = (room: string, role: string) => landscapeMesh(floor.model, 'lower-' + room + '--' + prefix + role);
    const door = part('lounge', 'north-glass');
    floor.animate(states, 0, false);
    floor.animate({ ...states, 'lower-lounge-door': open }, 1 / 60, false);
    expect(door.position.z).toBeGreaterThan(0);
    expect(door.position.z).toBeLessThan(1.03);
    expect(part('kitchen', 'entry-glass').rotation.y).toBeCloseTo(0);
    floor.animate({ ...states, 'lower-lounge-door': open, 'lower-kitchen-door': open,
      'lower-kitchen-window': open, 'lower-bedroom-curtains': closed, 'lower-bedroom-door': open,
      'lower-guest-door': open, 'lower-ensuite-door': open, 'lower-bath-door': open }, 0, true);
    expect(door.position.z).toBe(1.03);
    expect(part('lounge', 'south-glass').position.z).toBe(-1.03);
    expect(part('kitchen', 'entry-glass').rotation.y).toBeCloseTo(-1.54);
    expect(part('kitchen', 'awning-glass').rotation.z).toBeCloseTo(-0.69);
    for (const room of ['bedroom', 'guest', 'ensuite']) expect(part(room, 'pocket').position.x).toBeGreaterThan(0.75);
    expect(part('bath', 'pocket').position.x).toBeLessThan(-0.75);
    const north = landscapeMesh(floor.model, 'lower-bedroom--curtain-north');
    const south = landscapeMesh(floor.model, 'lower-bedroom--curtain-south');
    expect(new Box3().setFromObject(north).min.z).toBeCloseTo(-2.43, 2);
    expect(new Box3().setFromObject(south).max.z).toBeCloseTo(-2.43, 2);
    expect(part('bedroom', 'glass').position).toEqual(new Vector3());
    floor.animate(states, 0, true);
    expect(north.scale.z).toBe(1);
    expect(door.position.z).toBe(0);
    floor.dispose();
  });

  it('clones lamp materials and removes restricted readings from every subsequent pose', () => {
    const floor = prepareLowerLevel(source, false);
    const lampId = 'lower-guest--bedside';
    const lamp = landscapeMesh(floor.model, lampId);
    if (!(lamp.material instanceof MeshStandardMaterial)) throw new Error('Expected an emissive linen shade');
    const readings = { ...states, 'lower-guest-bedside': open, 'lower-guest-door': open };
    floor.illuminate(readings);
    floor.animate(readings, 0, true);
    expect(lamp.material).not.toBe(landscapeMesh(source, lampId).material);
    expect(lamp.material.emissiveIntensity).toBeGreaterThan(0);
    const restricted = scopeSceneDeviceStates(readings, EMPTY_SCENE_ACCESS);
    floor.illuminate(restricted);
    floor.animate(restricted, 0, true);
    expect(lamp.material.emissiveIntensity).toBe(0);
    expect(landscapeMesh(floor.model, 'lower-guest--tall-pocket').position.x).toBe(0);
    floor.dispose();
  });
});
