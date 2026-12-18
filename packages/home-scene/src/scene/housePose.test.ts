import { Box3, Euler, Group, Mesh, Raycaster, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { AUTHORED_DEVICES, getDevice, getRoom } from '../data';
import { HOUSE_SCENE_BOUNDS } from '../houseBounds';
import { HOUSE_POSE, houseWorldPoint } from '../housePose';
import { FIXTURE_LIBRARY } from './deviceGeometry';
import { deviceWorldPoint, practicalLightPoint } from './devicePose';
import { disposeEstateGrounds, fitEstateGrounds } from './estateGrounds';
import { createHouseExterior, disposeHouseDetail } from './houseExterior';
import { parcelGrade } from './parcelGrade';
import { landscapeMesh, loadLandscape } from './testing/loadLandscape';
import site from '../site-layout.json';

/** Count only vertices belonging to the equipment batches, excluding paving and foliage. */
function deviceVertices(root: Group, center: Vector3, radius = 0.25) {
  let count = 0;
  const v = new Vector3();
  root.traverseVisible(mesh => {
    if (!(mesh instanceof Mesh) || !mesh.name.startsWith('landscape-Luxury_device_')) return;
    const positions = mesh.geometry.getAttribute('position');
    const index = mesh.geometry.getIndex();
    // Ignore unused vertices if an exporter retains a larger shared vertex buffer.
    const used = index && new Set<number>(index.array);
    for (let i = 0; i < positions.count; i++) {
      if (used && !used.has(i)) continue;
      if (v.fromBufferAttribute(positions, i).applyMatrix4(mesh.matrixWorld).distanceTo(center) < radius) count++;
    }
  });
  return count;
}

describe('revised house placement on the fixed parcel', () => {
  it('turns both floor levels and their fixtures without mirroring or rotating the lot', () => {
    const house = new Group();
    house.rotation.set(...HOUSE_POSE.rotation);
    house.position.set(...HOUSE_POSE.position);
    house.updateMatrixWorld();
    expect(house.matrixWorld.determinant()).toBeCloseTo(1);
    expect(houseWorldPoint([17.55, 0, -8.76])[0]).toBeCloseTo(2.53);
    for (const device of AUTHORED_DEVICES) {
      const anchor = deviceWorldPoint(device, device.hotspot);
      const expected = new Vector3(...device.hotspot);
      if (!getRoom(device.roomId).outdoor || device.id === 'utility-gas-meter') {
        expected.applyMatrix4(house.matrixWorld);
        expect(new Vector3(...houseWorldPoint(anchor)).distanceTo(new Vector3(...device.hotspot))).toBeLessThan(1e-8);
      }
      expect(new Vector3(...anchor).distanceTo(expected), device.id).toBeLessThan(1e-8);
    }
  });

  it('seats the complete arrival bollard beside the walk with the light inside its lantern', async () => {
    const source = await loadLandscape();
    const landscape = source.clone(true);
    const detail = fitEstateGrounds(landscape);
    landscape.updateMatrixWorld(true);
    const device = getDevice('grounds-light')!;
    const base = new Vector3(...deviceWorldPoint(device, device.position));
    const lamp = new Vector3(...practicalLightPoint(device, 0));
    const marker = new Vector3(...deviceWorldPoint(device, device.hotspot));
    expect(base.y).toBeCloseTo(site.parcel.lawnElevation);
    expect(lamp.y - base.y).toBeCloseTo(0.7134, 5);
    expect(lamp.x).toBeCloseTo(marker.x);
    expect(lamp.z).toBeCloseTo(marker.z);
    // The edited shell is already at its final position. Check the imported cap and base.
    expect(deviceVertices(landscape, new Vector3(-2.2, -0.27, -14.6), 0.85)).toBe(0);
    expect(deviceVertices(landscape, base, 0.85)).toBeGreaterThan(0);
    const down = new Raycaster(marker, new Vector3(0, -1, 0));
    const cap = down.intersectObject(landscape)[0];
    expect(cap.object.name).toBe('landscape-Luxury_device_bronze');
    expect(cap.point.y).toBeCloseTo(base.y + device.dimensions[1], 5);
    // Project onto solid surfaces only. A soft pool of light may reach across the grass.
    const lawn = landscapeMesh(landscape, 'landscape-Site_Lawn');
    const paving = landscapeMesh(landscape, 'estate-inlaid-paving');
    for (const dx of [-0.2, 0.2]) {
      for (const dz of [-0.2, 0.2]) {
        down.ray.origin.set(base.x + dx, 1, base.z + dz);
        expect(down.intersectObjects([lawn, paving])[0].object.name).toBe(lawn.name);
      }
    }
    disposeEstateGrounds(detail);
  });

  it('fits every solar diffuser into the imported housing across the full width of the beam', async () => {
    const landscape = await loadLandscape();
    const housing = landscapeMesh(landscape, 'landscape-Luxury_device_graphite');
    for (const device of AUTHORED_DEVICES.filter(d => d.model === 'solar-streetlight')) {
      const glow = FIXTURE_LIBRARY.devices[device.id]!.parts.find(part => part.role === 'glow')!;
      for (const z of [-0.25, 0, 0.25]) {
        const point = new Vector3(0, 0, z).applyEuler(new Euler(...glow.rotation)).add(new Vector3(...glow.position))
          .applyEuler(new Euler(...device.rotation)).add(new Vector3(...device.position));
        const hit = new Raycaster(point, new Vector3(0, 1, 0)).intersectObject(housing)[0];
        // The 12 mm insert overlaps the shell by 1.5 mm along its top side.
        expect(hit?.distance, device.id).toBeCloseTo(0.0045, 4);
      }
    }
  });

  it('keeps suites, closets and bathrooms paired with the new plan quadrants', () => {
    const [cx, , cz] = houseWorldPoint([8.3, 0, -8.1]);
    for (const number of [1, 2, 3, 4]) {
      const room = getRoom('bedroom-' + number);
      const [left, right, back, front] = room.bounds!;
      expect(room.center[0]).toBeCloseTo((left + right) / 2);
      expect(room.center[1]).toBeCloseTo((back + front) / 2);
      const [x, , z] = houseWorldPoint([room.center[0], 0, room.center[1]]);
      const quadrant = (z < cz ? 'North' : 'South') + (x < cx ? 'west' : 'east');
      expect(room.name).toBe(quadrant + ' suite');
      expect(getRoom('bath-' + number).name).toBe(quadrant + ' bathroom');
      for (const door of AUTHORED_DEVICES.filter(d => d.kind === 'door' && [room.id, 'bath-' + number].includes(d.roomId))) {
        expect(door.name.startsWith(quadrant), door.id).toBe(true);
      }
    }
  });

  it('contains all visible roof and facade detail within the framing and weather envelope', async () => {
    const source = await loadLandscape('exterior');
    const terrain = source.getObjectByName(site.runtime.replaceExistingGroup);
    terrain?.removeFromParent();
    const detail = createHouseExterior(source);
    source.add(detail);
    source.position.set(...HOUSE_POSE.position);
    source.rotation.set(...HOUSE_POSE.rotation);
    source.updateMatrixWorld(true);
    const bounds = new Box3();
    source.traverseVisible(node => {
      if (node instanceof Mesh) bounds.expandByObject(node, true);
    });
    const envelope = new Box3(new Vector3(...HOUSE_SCENE_BOUNDS.min), new Vector3(...HOUSE_SCENE_BOUNDS.max));
    expect(bounds.isEmpty()).toBe(false);
    expect(envelope.expandByScalar(0.0001).containsBox(bounds), JSON.stringify(bounds)).toBe(true);
    disposeHouseDetail(detail);
  });

  it('keeps retired cameras out of the shared model and aligns the sprinkler, grade and gas meter', async () => {
    const source = await loadLandscape();
    const landscape = source.clone(true);
    const detail = fitEstateGrounds(landscape);
    landscape.updateMatrixWorld(true);
    for (const original of [
      new Vector3(-6.33, 1.28, -23.075), new Vector3(-0.191, 2.48, -15.8), new Vector3(14.744, 2.47, -7.4),
    ]) {
      expect(deviceVertices(source, original)).toBe(0);
      expect(deviceVertices(landscape, original)).toBe(0);
    }
    const sprinkler = getDevice('grounds-sprinkler')!;
    const base = new Vector3(...deviceWorldPoint(sprinkler, sprinkler.position));
    const marker = new Vector3(...deviceWorldPoint(sprinkler, sprinkler.hotspot));
    expect(base.y).toBeCloseTo(parcelGrade(base.x), 5);
    expect(deviceVertices(landscape, new Vector3(20, -0.35, -5.2))).toBe(0);
    expect(deviceVertices(landscape, base)).toBeGreaterThan(0);
    expect(marker.distanceTo(base)).toBeCloseTo(0.34, 5);
    const nozzle = new Raycaster(marker, new Vector3(0, -1, 0)).intersectObject(landscape)[0];
    expect(nozzle.object.name).toBe('landscape-Luxury_device_bronze');
    expect(nozzle.point.y).toBeCloseTo(base.y + sprinkler.dimensions[1], 4);
    const gas = getDevice('utility-gas-meter')!;
    const meter = landscape.getObjectByName('gas-fixture-utility-gas-meter')!;
    expect(meter.getWorldPosition(new Vector3()).distanceTo(new Vector3(...houseWorldPoint(gas.position)))).toBeLessThan(1e-6);
    disposeEstateGrounds(detail);
  });
});
