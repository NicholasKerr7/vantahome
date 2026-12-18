import { Box3, Mesh, MeshStandardMaterial, Raycaster, Triangle, Vector3, type Object3D } from 'three';
import { describe, expect, it } from 'vitest';
import site from '../site-layout.json';
import { createEstateGate, fitMovingGate, GATE_DETAIL } from './estateGate';
import { disposeEstateGrounds, fitEstateGrounds } from './estateGrounds';
import { disposeHouseDetail } from './houseExterior';
import { illuminateTrim } from './houseTrim';
import { PEDESTRIAN_LEAF } from './pedestrianEntrance';
import { landscapeMesh, loadLandscape } from './testing/loadLandscape';
import { getGatePosition } from './siteGeometry';

/** Union the end stops of a straight translation to cover every intermediate slider position. */
function sweptVolume(gate: Object3D) {
  const local = new Box3().setFromObject(gate);
  const size = local.getSize(new Vector3());
  expect(size.x).toBeCloseTo(site.runtime.gate.width, 5);
  expect(size.z).toBeCloseTo(site.runtime.gate.depth, 5);
  expect(local.max.y).toBeCloseTo(site.runtime.gate.height / 2, 5);
  const closed = local.clone().translate(new Vector3(...getGatePosition(0)));
  const open = local.clone().translate(new Vector3(...getGatePosition(100)));
  expect(open.min.x).toBeGreaterThan(site.runtime.gate.openingEnd[0]);
  return closed.union(open);
}

/** Test actual triangles. A bounding box around a merged sloping wall fills the clear track beside it. */
function crossesTrack(mesh: Mesh, envelope: Box3) {
  const positions = mesh.geometry.getAttribute('position');
  const indices = mesh.geometry.getIndex();
  const triangle = new Triangle();
  for (let i = 0; i < (indices?.count ?? positions.count); i += 3) {
    triangle.setFromAttributeAndIndices(positions, indices?.getX(i) ?? i,
      indices?.getX(i + 1) ?? i + 1, indices?.getX(i + 2) ?? i + 2);
    triangle.a.applyMatrix4(mesh.matrixWorld);
    triangle.b.applyMatrix4(mesh.matrixWorld);
    triangle.c.applyMatrix4(mesh.matrixWorld);
    if (envelope.intersectsTriangle(triangle)) return true;
  }
  return false;
}

describe('Seaview entrance', () => {
  it('keeps every static stone, rail and light clear of the entire moving leaf', async () => {
    const landscape = (await loadLandscape()).clone(true);
    const detail = fitEstateGrounds(landscape);
    const gate = createEstateGate();
    const envelope = sweptVolume(gate);
    landscape.updateMatrixWorld(true);
    const obstructions: string[] = [];
    landscape.traverseVisible(node => {
      if (node instanceof Mesh && node.material.depthWrite && crossesTrack(node, envelope)) obstructions.push(node.name);
    });
    expect(obstructions).toEqual([]);
    expect(detail.getObjectByName(GATE_DETAIL)).toBeUndefined();
    expect(detail.getObjectByName('estate-inlaid-paving')).toBeInstanceOf(Mesh);
    disposeHouseDetail(gate);
    disposeEstateGrounds(detail);
  });

  it('leaves the driveway paving exposed across the side gate while retaining the vehicle rail', async () => {
    const original = await loadLandscape();
    const landscape = original.clone(true);
    const detail = fitEstateGrounds(landscape);
    const track = landscapeMesh(detail, 'landscape-Site_Gate_metal');
    const paving = landscapeMesh(detail, 'estate-inlaid-paving');
    const { gate, pedestrianGate } = site.runtime;
    const ray = new Raycaster(new Vector3(...gate.position), new Vector3(0, -1, 0));
    expect(ray.intersectObject(track)[0].point.y).toBeGreaterThan(site.driveway.elevation);
    for (const offset of [-0.5, 0, 0.5]) {
      ray.ray.origin.x = pedestrianGate.centerX + offset;
      expect(ray.intersectObject(track)).toHaveLength(0);
      expect(ray.intersectObject(paving)[0].point.y).toBeCloseTo(site.driveway.elevation, 5);
    }
    // The shortened rail is part of the authored model. The app does not trim it a second time.
    const originalRail = landscapeMesh(original, track.name);
    expect(ray.intersectObject(originalRail)).toHaveLength(0);
    expect(detail.getObjectByName('estate-pedestrian-walk')).toBeUndefined();
    disposeEstateGrounds(detail);
  });

  it('keeps the original wheels, dims both assemblies together and clears unavailable readings', async () => {
    const original = await loadLandscape('gate');
    const leaf = original.clone(true);
    const gate = fitMovingGate(leaf);
    expect(leaf.getObjectByName('gate-Site_Gate_metal')?.visible).toBe(false);
    expect(leaf.getObjectByName('gate-Site_Rubber')?.visible).toBe(true);
    expect(original.getObjectByName('gate-Site_Gate_metal')?.visible).toBe(true);
    const landscape = (await loadLandscape()).clone(true);
    const grounds = fitEstateGrounds(landscape);
    for (const assembly of [grounds, gate]) {
      const lamps = assembly.getObjectByName('house-trim-lamp');
      if (!(lamps instanceof Mesh && lamps.material instanceof MeshStandardMaterial)) {
        throw new Error('Missing arrival light diffusers');
      }
      const wash = assembly.getObjectByName('house-arrival-wash');
      expect(wash).toBeInstanceOf(Mesh);
      const level = { on: true, brightness: 50, colorHex: '#f2be84', colorTemperature: 3100 };
      for (const off of [undefined, { ...level, on: false }, { ...level, brightness: 0 }]) {
        illuminateTrim(assembly, level);
        expect(lamps.material.emissiveIntensity).toBeCloseTo(2.25);
        expect(lamps.material.emissive.getHexString()).toBe('f2be84');
        expect(wash?.visible).toBe(true);
        illuminateTrim(assembly, off);
        expect(lamps.material.emissiveIntensity).toBe(0);
        expect(wash?.visible).toBe(false);
      }
    }
    disposeHouseDetail(gate);
    disposeEstateGrounds(grounds);
  });

  it('keeps the lower interior and its lighting private across shared model clones', async () => {
    const cached = await loadLandscape();
    const owner = fitEstateGrounds(cached.clone(true), false, true);
    const overview = fitEstateGrounds(cached.clone(true), false, false);
    const glass = 'estate-lower-glass';
    const lamps = 'house-trim-lamp';
    expect(owner.getObjectByName('estate-lower-interior')).toBeInstanceOf(Mesh);
    expect(overview.getObjectByName('estate-lower-interior')).toBeUndefined();
    expect(landscapeMesh(overview, glass).material).toMatchObject({ transparent: false, opacity: 1, depthWrite: true });
    expect(landscapeMesh(owner, glass).material).toMatchObject({ transparent: true, depthWrite: false });
    expect(landscapeMesh(owner, glass).material).not.toBe(landscapeMesh(cached, glass).material);
    illuminateTrim(owner, { on: true, brightness: 100, colorHex: '#f2be84', colorTemperature: 3100 });
    expect(landscapeMesh(owner, lamps).material).toMatchObject({ emissiveIntensity: 4.5 });
    expect(landscapeMesh(overview, lamps).material).toMatchObject({ emissiveIntensity: 0 });
    expect(landscapeMesh(owner, lamps).material).not.toBe(landscapeMesh(cached, lamps).material);
    disposeEstateGrounds(owner);
    disposeEstateGrounds(overview);
  });

  it('builds a closed neutral placement preview without modifying the shared property', async () => {
    const cached = await loadLandscape();
    const landscape = cached.clone(true);
    const detail = fitEstateGrounds(landscape, true, true);
    expect(detail.getObjectByName('estate-lower-interior')).toBeUndefined();
    const sideGate = detail.getObjectByName(PEDESTRIAN_LEAF);
    expect(sideGate?.userData.placementKeepOut).toBe(true);
    expect(sideGate?.position.toArray()).toEqual(site.runtime.pedestrianGate.pivot);
    expect(cached.getObjectByName(PEDESTRIAN_LEAF)).toBeUndefined();
    expect(detail.getObjectByName('house-trim-stone')).toBeInstanceOf(Mesh);
    const gate = detail.getObjectByName(GATE_DETAIL);
    expect(gate?.position.toArray()).toEqual(getGatePosition(0));
    expect(gate?.userData.placementKeepOut).toBe(true);
    expect(gate?.getObjectByName('house-arrival-wash')?.visible).toBe(false);
    expect(cached.getObjectByName(GATE_DETAIL)).toBeUndefined();
    disposeEstateGrounds(detail);
  });
});
