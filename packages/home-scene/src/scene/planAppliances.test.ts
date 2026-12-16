import { Box3, Mesh, Raycaster, Vector3, type Object3D } from 'three';
import { describe, expect, it } from 'vitest';
import { getDevice, getRoom } from '../data';
import { disposePlacementModel, preparePlacementModel } from '../placement/placementModels';
import { FULL_SCENE_ACCESS } from '../sceneAccess';
import { getDeviceFixtureGeometry } from './deviceGeometry';
import { disposeInteriors, fitInteriors } from './interiorRooms';
import { loadHouse } from './interiorTestHelpers';
import { laundryLoads, turnLaundryLoads } from './laundryDrums';
import { PLAN_WALL_HEIGHT, sectionHotspot, sectionPose } from './planSection';

// Include the cabinet sides, backs, pulls and drum glass. Adjacent worktops have their own heights.
const recesses = [
  // The adjoining stone top ends at -12.608, just behind the fridge's rear panel.
  { room: 'kitchen', left: 12.75, right: 13.65, back: -12.6075, front: -11.7 },
  { room: 'laundry', left: 12.748, right: 13.573, back: -16.06, front: -15.09 },
] as const;

/** Find the tallest submitted vertex, ignoring unused vertices retained in shared GLB batches. */
function recessHeight(model: Object3D, recess: typeof recesses[number]) {
  const point = new Vector3();
  let top = 0;
  model.updateMatrixWorld(true);
  model.traverseVisible(mesh => {
    if (!(mesh instanceof Mesh)) return;
    const { index, attributes } = mesh.geometry;
    const position = attributes.position;
    for (let i = 0; i < (index?.count ?? position.count); i++) {
      point.fromBufferAttribute(position, index?.getX(i) ?? i).applyMatrix4(mesh.matrixWorld);
      if (point.x >= recess.left && point.x <= recess.right && point.z >= recess.back && point.z <= recess.front) {
        top = Math.max(top, point.y);
      }
    }
  });
  return top;
}

describe('Tall appliances in the floor plan', () => {
  it('keeps the fitted cabinets below the cut in the shared plan and room-only editor', async () => {
    const source = await loadHouse('ground');
    const plan = source.clone(true);
    fitInteriors(plan, true);
    for (const recess of recesses) {
      const placement = preparePlacementModel([source], getRoom(recess.room));
      const height = recessHeight(plan, recess);
      expect(height, recess.room).toBeLessThan(PLAN_WALL_HEIGHT);
      expect(height, recess.room).toBeGreaterThan(0.74);
      expect(recessHeight(placement, recess)).toBeCloseTo(height, 4);
      disposePlacementModel(placement);
    }
    disposeInteriors(plan);
  });

  it('seats all three live screens on their bezels and keeps the hotspot anchors on the cut', async () => {
    const plan = await loadHouse('ground');
    fitInteriors(plan, true);
    plan.updateMatrixWorld(true);
    for (const id of ['kitchen-fridge', 'laundry-washer', 'laundry-dryer']) {
      const device = getDevice(id)!;
      const display = getDeviceFixtureGeometry(device)!.parts.find(part => part.role === 'display')!;
      const pose = sectionPose(device)!;
      const scale = new Vector3(...pose.scale);
      const centre = new Vector3(...display.position).multiply(scale).add(new Vector3(...pose.position));
      const size = new Vector3(...display.size).multiply(scale);
      expect(centre.y + size.y / 2).toBeLessThan(PLAN_WALL_HEIGHT);
      expect(sectionHotspot(device)[1]).toBeLessThan(PLAN_WALL_HEIGHT);
      const probe = new Raycaster(centre, new Vector3(0, 0, -1), 0, 0.005);
      expect(probe.intersectObject(plan.getObjectByName(device.roomId)!)[0]?.object.name)
        .toBe(id === 'kitchen-fridge' ? 'kitchen-metal' : 'laundry-glass');
    }
    disposeInteriors(plan);
  });

  it('centres the two separate animated loads behind their windows and restores full-size drums in Immersive', async () => {
    const plan = await loadHouse('ground');
    fitInteriors(plan, true);
    const loads = laundryLoads(plan, FULL_SCENE_ACCESS);
    expect(loads.map(load => load.kind)).toEqual(['washer', 'dryer']);
    turnLaundryLoads(loads, { 'laundry-washer': { on: true, level: 60 } }, 0.05);
    const [washer, dryer] = loads;
    expect(washer.rotor.rotation.z).toBeGreaterThan(0);
    expect(dryer.rotor.rotation.z).toBe(0);
    expect(washer.rotor.position.y).toBeLessThan(dryer.rotor.position.y);
    for (const { id, rotor } of loads) {
      const [x, y, z] = sectionHotspot(getDevice(id)!);
      expect(rotor.position.x).toBeCloseTo(x);
      expect(rotor.position.y).toBeCloseTo(y);
      expect(rotor.scale.x).toBe(rotor.scale.y);
      expect(new Box3().setFromObject(rotor).max.z).toBeLessThan(z);
    }
    disposeInteriors(plan);

    const full = await loadHouse('exterior');
    fitInteriors(full, false, '', 'ground', 'laundry');
    const fullLoads = laundryLoads(full, FULL_SCENE_ACCESS);
    expect(fullLoads.map(load => load.rotor.position.y)).toEqual([0.02 + 0.4, 0.92 + 0.4]);
    for (const { rotor } of fullLoads) expect(rotor.scale.toArray()).toEqual([1, 1, 1]);
    disposeInteriors(full);
  });
});
