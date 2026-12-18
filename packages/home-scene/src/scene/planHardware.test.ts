import { Mesh, Vector3, type Object3D } from 'three';
import { describe, expect, it } from 'vitest';
import { AUTHORED_DEVICES, getDevice, getRoom, type DeviceDefinition } from '../data';
import { disposeInteriors, fitInteriors } from './interiorRooms';
import { loadHouse } from './interiorTestHelpers';
import { abovePlanWall, PLAN_WALL_HEIGHT } from './planSection';
import { UPPER_ELEVATION } from './types';

/** Probe submitted vertices independently of the geometry filter, including the vent beyond the casing. */
function fixtureVertices(model: Object3D, device: DeviceDefinition, elevation = 0) {
  const [x, y, z] = device.position;
  const [width, height, depth] = device.dimensions;
  const sideways = Math.abs(Math.sin(device.rotation[1])) > 0.5;
  const dx = (sideways ? depth : width) / 2 + 0.04;
  const dz = (sideways ? width : depth) / 2 + 0.04;
  const p = new Vector3();
  let count = 0;
  model.updateMatrixWorld(true);
  model.traverseVisible((mesh) => {
    if (!(mesh instanceof Mesh) || !mesh.name.startsWith(getRoom(device.roomId).floor + '--luxury-device-')) return;
    const positions = mesh.geometry.getAttribute('position');
    const index = mesh.geometry.index;
    for (let i = 0; i < (index?.count ?? positions.count); i++) {
      p.fromBufferAttribute(positions, index?.getX(i) ?? i).applyMatrix4(mesh.matrixWorld);
      if (Math.abs(p.x - x) <= dx && Math.abs(p.z - z) <= dz
        && p.y >= y + elevation - 0.001 && p.y <= y + elevation + height + 0.001) count++;
    }
  });
  return count;
}

describe('Floor plan wall fixtures', () => {
  it('suppresses only unsupported runtime equipment and leaves the low speaker and blind fitting to their renderers', () => {
    const high = AUTHORED_DEVICES.filter(abovePlanWall);
    expect(high.filter((device) => device.kind === 'ac')).toHaveLength(9);
    expect(high.filter((device) => device.kind !== 'ac').map((device) => device.id).sort())
      .toEqual(['gym-air', 'gym-speaker', 'living-air', 'living-speaker']);
    const placed = { ...getDevice('gym-speaker')!, id: 'placed', templateDeviceId: 'gym-speaker' };
    expect(abovePlanWall(placed)).toBe(true);
    expect(abovePlanWall({ ...placed, position: [0, PLAN_WALL_HEIGHT, 0] })).toBe(false);
    expect(abovePlanWall({ ...placed, mount: 'surface' })).toBe(false);
  });

  it.each(['ground', 'upper'] as const)('removes high equipment only from the %s cutaway, preserving the source and full view', async (floor) => {
    const cached = await loadHouse(floor);
    const plan = cached.clone(true);
    const full = await loadHouse('exterior');
    fitInteriors(plan, true, '', floor);
    fitInteriors(full, false, '', floor, floor === 'upper' ? 'master' : 'living');
    for (const device of AUTHORED_DEVICES) {
      if (getRoom(device.roomId).floor !== floor || device.id === 'living-speaker') continue;
      const hidden = abovePlanWall(device) || device.id === 'master-blinds';
      if (!hidden && device.id !== 'family-speaker') continue;
      const original = fixtureVertices(cached, device);
      expect(original, device.id).toBeGreaterThan(0);
      expect(fixtureVertices(plan, device), device.id).toBe(hidden ? 0 : original);
      expect(fixtureVertices(full, device, floor === 'upper' ? UPPER_ELEVATION : 0), device.id).toBe(original);
    }
    disposeInteriors(plan);
    disposeInteriors(full);
  });

  it('limits edits to the single fitted room when a room is isolated', async () => {
    const plan = await loadHouse('ground');
    const adjacent = getDevice('bedroom-2-ac')!;
    const count = fixtureVertices(plan, adjacent);
    expect(count).toBeGreaterThan(0);
    fitInteriors(plan, true, 'bedroom-1');
    expect(fixtureVertices(plan, getDevice('bedroom-1-ac')!)).toBe(0);
    expect(fixtureVertices(plan, adjacent)).toBe(count);
    disposeInteriors(plan);
  });
});
