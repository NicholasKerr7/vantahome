import { Box3, Group, Mesh, Raycaster, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { getDevice, getRoom } from '../data';
import { EMPTY_SCENE_ACCESS, FULL_SCENE_ACCESS } from '../sceneAccess';
import { addBedroomCurtains, addExteriorCurtains, bedroomCurtains, curtainTracks, moveBedroomCurtains } from './bedroomCurtains';
import { guestBedrooms } from './guestFinishes';
import { disposeHouseDetail, HOUSE_DETAIL } from './houseExterior';
import { measure } from './interiorTestHelpers';
import { bedroomWindowScope } from './bedroomWindows';
import { UPPER_ELEVATION } from './types';

const bedrooms = ['master', ...guestBedrooms] as const;

/** Look straight through one point of a window from the bedroom side at each level of travel. */
function covered(room: Group, track: number[], offset: number) {
  const [x, z, yaw] = track;
  const eye = new Vector3(offset, 1.16, 0.4).applyAxisAngle(new Vector3(0, 1, 0), yaw);
  eye.add(new Vector3(x, 0, z));
  const beam = new Raycaster(eye, new Vector3(-Math.sin(yaw), 0, -Math.cos(yaw)), 0, 0.4);
  return beam.intersectObject(room).length > 0;
}

describe('Bedroom curtain motors', () => {
  it.each([true, false])('fits both leaves to all ten reveals in a single batch per bedroom, cutaway=%s', cutaway => {
    let openings = 0;
    for (const id of bedrooms) {
      const deviceId = id + '-curtains';
      expect(getDevice(deviceId)).toMatchObject({ roomId: id, model: 'curtains', defaultLevel: 100 });
      const room = new Group();
      addBedroomCurtains(room, id, cutaway);
      const motors = bedroomCurtains(room);
      const cost = measure(room);
      expect(cost.batches).toBe(1);
      expect(cost.triangles).toBeLessThan(cutaway ? 500 : 3500);
      const [left, right, back, front] = getRoom(id).bounds!;
      const bounds = new Box3().setFromObject(room);
      expect(bounds.min.x).toBeGreaterThan(left);
      expect(bounds.max.x).toBeLessThan(right);
      expect(bounds.min.z).toBeGreaterThan(back);
      expect(bounds.max.z).toBeLessThan(front);
      if (id === 'bedroom-4') expect(bounds.min.y).toBeGreaterThan(0.92);
      openings += curtainTracks[id].length;
      for (const level of [0, 50, 100]) {
        moveBedroomCurtains(motors, FULL_SCENE_ACCESS, { [deviceId]: { on: level > 0, level } }, 1 / 60, false);
        for (const track of curtainTracks[id]) {
          expect(covered(room, track, 0), id).toBe(level === 0);
          for (const sign of [-1, 1]) {
            expect(covered(room, track, sign * track[3] * 0.28), id).toBe(level < 100);
            expect(covered(room, track, sign * (track[3] / 2 - 0.05)), id).toBe(true);
          }
        }
      }
      disposeHouseDetail(room);
    }
    expect(openings).toBe(10);
  });

  it('backs only exposed windows and never duplicates fabric from an occupied suite', () => {
    const model = new Group(), detail = new Group();
    detail.name = HOUSE_DETAIL;
    model.add(detail);
    addExteriorCurtains(model, bedroomWindowScope({ ...EMPTY_SCENE_ACCESS, propertyOverview: true }));
    expect(detail.children).toHaveLength(0);
    addBedroomCurtains(model, 'master', false);
    addExteriorCurtains(model, bedroomWindowScope(FULL_SCENE_ACCESS));
    expect(detail.getObjectByName('master-curtains')).toBeUndefined();
    expect(detail.getObjectByName('bedroom-5-curtains')?.position.y).toBe(UPPER_ELEVATION);
    expect(measure(detail).triangles).toBeLessThan(1800);
    expect(bedroomCurtains(model)).toHaveLength(6);
    disposeHouseDetail(model);
  });

  it('snaps to the saved position, reverses smoothly and resets immediately on revocation', () => {
    const room = new Group();
    addBedroomCurtains(room, 'master', false);
    addBedroomCurtains(room, 'living', false);
    const motors = bedroomCurtains(room);
    expect(motors).toHaveLength(1);
    const drape = room.getObjectByName('master-curtains') as Mesh;
    const weight = drape.morphTargetInfluences!;
    const closed = { 'master-curtains': { on: false, level: 0 }, 'master-blinds': { on: true, level: 100 } };
    const open = { 'master-curtains': { on: true, level: 100 }, 'master-blinds': { on: false, level: 0 } };
    moveBedroomCurtains(motors, FULL_SCENE_ACCESS, closed, 1 / 60, true);
    expect(weight[0]).toBe(0);
    moveBedroomCurtains(motors, FULL_SCENE_ACCESS, open, 1 / 60, true);
    const first = weight[0];
    expect(first).toBeGreaterThan(0);
    expect(first).toBeLessThan(1);
    moveBedroomCurtains(motors, FULL_SCENE_ACCESS, closed, 1 / 60, true);
    expect(weight[0]).toBeLessThan(first);
    expect(weight[0]).toBeGreaterThan(0);
    moveBedroomCurtains(motors, { ...EMPTY_SCENE_ACCESS, interiorLayout: true }, closed, 1 / 60, true);
    expect(weight[0]).toBe(1);
    moveBedroomCurtains(motors, FULL_SCENE_ACCESS, closed, 1 / 60, true);
    expect(weight[0]).toBe(0);
    disposeHouseDetail(room);
  });
});
