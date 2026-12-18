import { PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { AUTHORED_DEVICES, getDevice, getRoom } from '../data';
import { houseWorldPoint } from '../housePose';
import { getRoomDoor } from '../roomDoors';
import { canControlSceneDevice, canViewSceneDevice, EMPTY_SCENE_ACCESS, FULL_SCENE_ACCESS } from '../sceneAccess';
import { projectHotspotAnchors } from './arrangeHotspots';
import { deviceHotspot } from './deviceHotspot';
import { deviceWorldPoint } from './devicePose';
import { PLAN_WALL_HEIGHT } from './planSection';
import { showsSuiteMarker, viewsForRoom } from './suiteViews';
import { UPPER_ELEVATION } from './types';

const halls = [
  { room: 'living', lens: 'foyer', id: 'hall-storage-door' },
  { room: 'family', lens: 'hall', id: 'upper-storage-door' },
];

describe('flipped floor device markers', () => {
  it.each(['lower-bath', 'lower-ensuite'])('keeps both %s switches reachable without moving their ceiling fixtures', room => {
    const arrival = viewsForRoom(room).find(lens => lens.id === room);
    const vanity = viewsForRoom(room).find(lens => lens.room === room && lens.id.endsWith('-vanity'));
    const light = getDevice(room + '-light')!;
    const fan = getDevice(room + '-fan')!;
    const plate = deviceHotspot(light, 'immersive', FULL_SCENE_ACCESS, arrival);
    const exhaust = deviceHotspot(fan, 'immersive', FULL_SCENE_ACCESS, arrival);
    expect(plate[1]).toBeCloseTo(1.312);
    expect(exhaust).toEqual([plate[0], 1.21, plate[2]]);
    expect(deviceHotspot(light, 'immersive', FULL_SCENE_ACCESS, vanity)[1]).toBe(1.56);
    expect(deviceHotspot(fan, 'lower', FULL_SCENE_ACCESS)[1]).toBe(PLAN_WALL_HEIGHT);
    expect(fan.position[1]).toBeGreaterThan(2.5);
    expect(light.position[1]).toBeGreaterThan(2.5);
  });

  it('places every authored architectural door marker within the jamb or its wall reveal', () => {
    for (const device of AUTHORED_DEVICES) {
      const door = getRoomDoor(device.id);
      if (!door) continue;
      const [x, y, z] = deviceHotspot(device, door.floor, FULL_SCENE_ACCESS);
      expect(Math.hypot(x - door.position[0], z - door.position[2]), device.id).toBeLessThan(0.26);
      expect(y).toBeLessThanOrEqual(PLAN_WALL_HEIGHT);
    }
  });

  it.each(halls)('keeps $id on screen from the turned Hall viewpoint', ({ room, lens, id }) => {
    const view = viewsForRoom(room).find(option => option.id === lens)!;
    const device = getDevice(id)!;
    expect(device.roomId).toBe(room);
    expect(showsSuiteMarker(view, id)).toBe(true);
    const rise = getRoom(room).floor === 'upper' ? UPPER_ELEVATION : 0;
    const anchor = deviceHotspot(device, 'immersive', FULL_SCENE_ACCESS, view);
    const world = new Vector3(...deviceWorldPoint(device, anchor));
    world.y += rise;
    for (const [width, height] of [[390, 844], [768, 1024], [1024, 768]]) {
      const aspect = width / height;
      const portrait = aspect < 0.88;
      const eye = portrait ? view.portraitEye! : view.eye;
      const aim = portrait ? view.portraitAim! : view.aim;
      const camera = new PerspectiveCamera(72 + Math.min(15, Math.max(0, (0.69 - aspect) * 72)), aspect, 0.1, 100);
      camera.position.set(...houseWorldPoint(eye));
      camera.position.y += rise;
      camera.lookAt(...houseWorldPoint([aim[0], aim[1] + rise, aim[2]]));
      camera.updateMatrixWorld(true);
      const projected = projectHotspotAnchors([{ id, world }], camera, { width, height });
      expect(projected).toHaveLength(1);
      expect(projected[0].x).toBeGreaterThan(32);
      expect(projected[0].x).toBeLessThan(width - 32);
    }
  });

  it.each(halls)('retains the $room edge proxy for isolated access without granting control', ({ room, id }) => {
    const access = { ...EMPTY_SCENE_ACCESS, roomIds: [room], deviceIds: [id] };
    const device = getDevice(id)!;
    expect(canViewSceneDevice(access, id)).toBe(true);
    expect(canControlSceneDevice(access, id)).toBe(false);
    expect(canViewSceneDevice({ ...EMPTY_SCENE_ACCESS, interiorLayout: true }, id)).toBe(false);
    const { bounds, floor } = getRoom(room);
    const [x, , z] = deviceHotspot(device, floor, access);
    const [left, right, back, front] = bounds!;
    expect(x > left && x < right && z > back && z < front).toBe(true);
    expect(deviceHotspot(device, 'immersive', access)).toEqual(device.hotspot);
  });
});
