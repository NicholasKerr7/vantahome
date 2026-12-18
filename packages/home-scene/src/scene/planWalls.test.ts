import { Box3, Mesh, Raycaster, Vector3, type Object3D } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { BLINDS_GEOMETRY } from '../blinds';
import { AUTHORED_DEVICES, getDevice, getRoom, ROOMS } from '../data';
import { loadHouse, measure } from './interiorTestHelpers';
import { planCorners } from './planCorners';
import { planFootprints, roomPerimeter } from './planPerimeter';
import {
  abovePlanWall, PLAN_BLIND_RAIL, PLAN_SASH_HEIGHT, PLAN_TRACK, PLAN_WALL_HEIGHT, PLAN_WINDOW_HEAD,
  sectionHotspot, sectionPose, sectionSill,
} from './planSection';
import { disposePlanWalls, finishPlanWalls } from './planWalls';
import { disposeRoomGeometry, isolateRoomGeometry } from './roomPrivacy';

/** Fail if a test is no longer exercising an exported wall batch. */
function walls(model: Object3D, floor: string) {
  const wall = model.getObjectByName(floor + '--ivory');
  if (!(wall instanceof Mesh)) throw new Error('Missing ' + floor + ' walls');
  return wall;
}

describe('Architectural floor sections', () => {
  it.each(['ground', 'upper'] as const)('finishes the %s plan without touching the original asset or doubling corners', async floor => {
    const source = await loadHouse(floor);
    const original = walls(source, floor);
    const scene = source.clone(true);
    const wall = walls(scene, floor);
    finishPlanWalls(scene, floor, '', source);
    const corners = planCorners(wall.geometry);
    // The corrected D14 doorway no longer has an exposed masonry corner inside the opening.
    expect(corners).toHaveLength(floor === 'ground' ? 13 : 10);
    expect(new Set(corners.map(({ x, z }) => [x.toFixed(3), z.toFixed(3)].join(','))).size).toBe(corners.length);
    expect(wall.material).not.toBe(original.material);
    expect(wall.material.vertexColors).toBe(true);
    expect(wall.geometry.getAttribute('color').count).toEqual(wall.geometry.getAttribute('position').count);
    expect(original.geometry.hasAttribute('color')).toBe(false);
    expect(new Box3().setFromObject(wall).max.y).toBeCloseTo(PLAN_WALL_HEIGHT, 4);
    const trim = scene.getObjectByName('floor-plan-joinery')!;
    expect(measure(trim).batches).toBe(2);
    trim.updateMatrixWorld(true);
    for (const { x, z } of corners) {
      const ray = new Raycaster(new Vector3(x, 1, z), new Vector3(0, -1, 0));
      expect(ray.intersectObject(trim)[0]?.point.y).toBeCloseTo(PLAN_WALL_HEIGHT, 4);
    }
    const release = vi.spyOn(wall.geometry, 'dispose');
    const cached = vi.spyOn(original.geometry, 'dispose');
    const cachedMaterial = vi.spyOn(original.material, 'dispose');
    disposePlanWalls(scene, floor);
    expect(release).toHaveBeenCalledOnce();
    expect(cached).not.toHaveBeenCalled();
    expect(cachedMaterial).not.toHaveBeenCalled();
  });

  it.each(['ground', 'upper'] as const)('bounds each %s perimeter to its room, even across shared walls', async floor => {
    const { geometry } = walls(await loadHouse(floor), floor);
    for (const room of ROOMS.filter(room => room.floor === floor)) {
      const runs = roomPerimeter(geometry, room);
      if (room.outdoor) {
        expect(runs).toEqual([]);
        continue;
      }
      expect(runs.length, room.id).toBeGreaterThan(0);
      for (const { x, z, width, depth } of runs) {
        // One 152 mm wall plus at most 30 mm of finish is allowed beyond an interior face.
        const inside = planFootprints(room).some(([left, right, back, front]) =>
          x - width / 2 >= left - 0.182 && x + width / 2 <= right + 0.182
          && z - depth / 2 >= back - 0.182 && z + depth / 2 <= front + 0.182);
        expect(inside, room.id).toBe(true);
      }
    }
  });

  it('keeps the dining and kitchen slabs connected without flooring the two adjoining spaces', () => {
    const spans = planFootprints(getRoom('kitchen'));
    expect(spans).toHaveLength(2);
    expect(spans[0]![2]).toBe(spans[1]![3]);
    expect(spans[0]![1]).toBeGreaterThan(spans[1]![0]);
    expect(spans[0]![1]).toBeLessThan(15);
    expect(spans[1]![0]).toBeGreaterThan(12);
  });

  it('restores only the assigned perimeter and preserves the doorway and hidden cached mesh', async () => {
    const master = getRoom('master');
    const source = await loadHouse('upper');
    const scene = isolateRoomGeometry(source, master);
    const wall = walls(scene, 'upper');
    const dispose = vi.spyOn(wall.geometry, 'dispose');
    finishPlanWalls(scene, 'upper', master.id, source);
    const trim = scene.getObjectByName('floor-plan-joinery')!;
    expect(measure(trim).batches).toBe(2);
    expect(wall.visible).toBe(false);
    const perimeter = trim.getObjectByName('floor-plan-joinery-matte')!;
    const bounds = new Box3().setFromObject(perimeter);
    expect(bounds.min.x).toBeGreaterThan(7.27);
    expect(bounds.max.x).toBeLessThan(12.66);
    expect(bounds.min.z).toBeGreaterThan(-16.73);
    expect(bounds.max.z).toBeLessThan(-11.56);
    const rear = new Raycaster(new Vector3(10.4, 1, -16.642), new Vector3(0, -1, 0));
    expect(rear.intersectObject(perimeter)[0]?.point.y).toBeCloseTo(PLAN_WALL_HEIGHT, 4);
    const exit = new Raycaster(new Vector3(8.09, 1, -11.647), new Vector3(0, -1, 0));
    expect(exit.intersectObject(perimeter)).toHaveLength(0);
    const limits = new Box3().setFromObject(trim.getObjectByName('floor-plan-joinery-metal')!);
    expect(limits.min.x).toBeGreaterThan(7.35);
    expect(limits.max.x).toBeLessThan(12.58);
    expect(limits.max.z).toBeLessThan(-16);
    disposePlanWalls(scene, 'upper');
    expect(dispose).not.toHaveBeenCalled();
    disposeRoomGeometry(scene);
    expect(dispose).not.toHaveBeenCalled();
  });

  it('seats the front door, blind and awning relative to the cut without changing their real positions', () => {
    const entry = getDevice('entry-door')!;
    const kitchen = getDevice('kitchen-window')!;
    const shade = getDevice('master-blinds')!;
    const door = sectionPose(entry)!;
    expect(door.position[1] + door.scale[1] * entry.dimensions[1]).toBeLessThan(PLAN_WALL_HEIGHT);
    const awning = sectionPose(kitchen)!;
    expect(awning.position[1]).toBeGreaterThan(0.9475);
    expect(awning.scale[1] * kitchen.dimensions[1]).toBeCloseTo(PLAN_SASH_HEIGHT);
    expect(awning.scale[1]).toBe(awning.scale[2]);
    const blind = sectionPose(shade)!;
    const drop = BLINDS_GEOMETRY.headrailHeight - shade.position[1];
    expect(blind.position[1] + drop * blind.scale[1]).toBeCloseTo(PLAN_BLIND_RAIL);
    expect(PLAN_BLIND_RAIL).toBeGreaterThan(PLAN_WINDOW_HEAD);
    expect(PLAN_BLIND_RAIL).toBeLessThan(PLAN_TRACK);
    expect(sectionPose(getDevice('family-tv')!)).toBeUndefined();
  });

  it('keeps wall control anchors on their visible section and preserves the full model', () => {
    for (const device of AUTHORED_DEVICES) {
      const original = [...device.hotspot];
      const [, height] = sectionHotspot(device);
      if (abovePlanWall(device) || (device.kind === 'door' && device.mount === 'wall')) {
        expect(height).toBeLessThanOrEqual(PLAN_WALL_HEIGHT);
      }
      if (device.model === 'pedestrian-gate') expect(height).toBe(original[1]);
      if (device.kind === 'window') {
        const centre = device.id === 'lower-kitchen-window' ? 0.56 : sectionSill(device) + PLAN_SASH_HEIGHT / 2;
        expect(height).toBeCloseTo(centre);
      }
      if (device.model === 'curtains') expect(height).toBe(device.id === 'lower-bedroom-curtains' ? 0.766 : PLAN_TRACK);
      expect(device.hotspot).toEqual(original);
    }
  });
});
