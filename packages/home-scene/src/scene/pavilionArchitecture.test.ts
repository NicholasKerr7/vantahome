import { describe, expect, it, vi } from 'vitest';
import { Box3, BufferGeometry, Float32BufferAttribute, Group, Matrix4, Mesh, MeshStandardMaterial, PerspectiveCamera, Raycaster, Vector3 } from 'three';
import { getDevice } from '../data';
import {
  createPavilionArchitecture, createPavilionDoors, createPavilionRoof, createPavilionShutter,
  disposePavilionArchitecture, PAVILION_DOWNLIGHTS,
} from './pavilionArchitecture';
import {
  isPavilionDevice, PAVILION_EQUIPMENT, PAVILION_INDICATORS, PAVILION_ORIGIN, PAVILION_ROTATION,
  pavilionCamera, pavilionWorldPoint, presentPavilionDevice, type PavilionPoint,
} from './pavilionLayout';
import { disposePavilionReplacement, insideOriginalPavilion, replaceBakedPavilion } from './pavilionReplacement';

/** Small separated triangles distinguish removed, retained and boundary-crossing surfaces. */
function triangleGeometry(points: PavilionPoint[], indexed = false): BufferGeometry {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(points.flat(), 3));
  geometry.setAttribute('uv', new Float32BufferAttribute(points.flatMap(() => [0, 0]), 2));
  geometry.computeVertexNormals();
  if (indexed) {
    geometry.setIndex(points.map((_, index) => Math.floor(index / 3) * 3 + 2 - index % 3));
  }
  return geometry;
}

/** Match the authored parent transform so replacement must classify actual world positions. */
function pavilionScene(): Group {
  const scene = new Group();
  scene.position.set(...PAVILION_ORIGIN);
  scene.rotation.y = PAVILION_ROTATION;
  return scene;
}

const insideTriangle: PavilionPoint[] = [[0, 0.5, 0], [0.2, 0.5, 0], [0, 0.7, 0]];
const outsideTriangle: PavilionPoint[] = [[4, 0.5, 0], [4.2, 0.5, 0], [4, 0.7, 0]];
const crossingTriangle: PavilionPoint[] = [[2.8, 0.5, 0], [3.2, 0.5, 0], [2.8, 0.7, 0]];

describe('pavilion presentation layout', () => {
  it('keeps the eight authored identities, control metadata and defaults unchanged', () => {
    const ids = [
      'utility-battery', 'utility-energy', 'utility-generator', 'utility-water',
      'utility-water-heater', 'utility-solar', 'utility-light', 'utility-shutter',
    ];
    expect(Object.keys(PAVILION_EQUIPMENT)).toEqual(ids);
    for (const id of ids) {
      const device = getDevice(id)!;
      const original = structuredClone(device);
      const presented = presentPavilionDevice(device);
      expect(isPavilionDevice(id)).toBe(true);
      expect(presented).not.toBe(device);
      expect({ ...presented, position: original.position, hotspot: original.hotspot }).toEqual(original);
      expect(device).toEqual(original);
      expect(presented.position.every(Number.isFinite)).toBe(true);
      expect(presented.hotspot.every(Number.isFinite)).toBe(true);
    }
  });

  it('leaves other rooms and owner-added copies at their saved placements', () => {
    const otherRoom = getDevice('kitchen-fridge')!;
    const addedBattery = {
      ...getDevice('utility-battery')!, id: 'placed-battery', templateDeviceId: 'utility-battery',
      position: [7, 1, 3] as PavilionPoint, hotspot: [7, 2, 3] as PavilionPoint,
    };
    expect(presentPavilionDevice(otherRoom)).toBe(otherRoom);
    expect(presentPavilionDevice(addedBattery)).toBe(addedBattery);
    for (const id of ['placed-battery', 'utility-battery-copy', '__proto__', 'constructor']) {
      expect(isPavilionDevice(id)).toBe(false);
    }
  });

  it('keeps device shells and hotspots in the same rotated property coordinate system', () => {
    const transform = new Matrix4().makeRotationY(PAVILION_ROTATION);
    transform.setPosition(...PAVILION_ORIGIN);
    for (const [id, placement] of Object.entries(PAVILION_EQUIPMENT)) {
      const device = presentPavilionDevice(getDevice(id)!);
      for (const field of ['position', 'hotspot'] as const) {
        const expected = new Vector3(...placement[field]).applyMatrix4(transform);
        expect(new Vector3(...device[field]).distanceTo(expected)).toBeLessThan(1e-10);
      }
    }
    expect(pavilionWorldPoint([0, 0, 0])).toEqual(PAVILION_ORIGIN);
  });

  it('places the eight controls in their P06 bays and keeps the wet room separate from standby', () => {
    const positions = Object.fromEntries(Object.entries(PAVILION_EQUIPMENT).map(([id, placement]) => [id, placement.position]));
    // Independent local metre coordinates from the plan, not derived from the implementation's converter.
    expect(positions).toEqual({
      'utility-battery': [-2.10, 0.94, -1.235],
      'utility-energy': [-1.00, 1.04, -1.212],
      'utility-generator': [4.78, 0.4225, -0.07],
      'utility-water': [1.83, 0.20, -0.98],
      'utility-water-heater': [2.58, 1.13, 0.275],
      'utility-solar': [1.90, 3.065, 0.40],
      'utility-light': [-0.19, 2.309, 0.35],
      'utility-shutter': [-1.49, 0.95, 1.49],
    });
  });

  it.each([416 / 699, 712 / 638, 1440 / 900, 320 / 740])('keeps the full solar roof and terrace in frame at aspect %s', (aspect) => {
    const framing = pavilionCamera(aspect, 'roof');
    const camera = new PerspectiveCamera(72, aspect, 0.1, 100);
    camera.position.set(...framing.position);
    camera.lookAt(new Vector3(...framing.target));
    camera.updateMatrixWorld(true);
    const corners: PavilionPoint[] = [];
    for (const x of [-2.95, 6.75]) {
      for (const y of [-0.4, 3.09]) {
        for (const z of [-1.65, 2.45]) corners.push([x, y, z]);
      }
    }
    for (const corner of corners) {
      const projected = new Vector3(...pavilionWorldPoint(corner)).project(camera);
      expect(projected.toArray().every(Number.isFinite)).toBe(true);
      expect(Math.abs(projected.x)).toBeLessThan(1);
      expect(Math.abs(projected.y)).toBeLessThan(1);
      expect(projected.z).toBeGreaterThan(-1);
      expect(projected.z).toBeLessThan(1);
    }
  });

  it.each([0, -1, NaN, Infinity])('falls back to finite square framing for invalid aspect %s', (aspect) => {
    expect(pavilionCamera(aspect)).toEqual(pavilionCamera(1));
  });
});

describe('baked pavilion replacement', () => {
  it('selects the rotated pavilion without claiming terrain below, surroundings or overhead geometry', () => {
    expect(insideOriginalPavilion(new Vector3(...pavilionWorldPoint([0, 1, 0])))).toBe(true);
    const outside: PavilionPoint[] = [
      [-3.1, 1, 0], [3.1, 1, 0], [0, 1, -1.9], [0, 1, 2.5],
      [0, -0.5, 0], [0, 2.9, 0],
    ];
    for (const point of outside) {
      expect(insideOriginalPavilion(new Vector3(...pavilionWorldPoint(point)))).toBe(false);
    }
  });

  it.each([false, true])('retains outside and crossing triangles with their materials (indexed: %s)', (indexed) => {
    const originalGeometry = triangleGeometry([
      ...insideTriangle, ...outsideTriangle, ...insideTriangle, ...crossingTriangle,
    ], indexed);
    originalGeometry.addGroup(0, 3, 0);
    originalGeometry.addGroup(3, 6, 1);
    originalGeometry.addGroup(9, 3, 2);
    const originalPositions = [...originalGeometry.getAttribute('position').array];
    const originalIndices = originalGeometry.index ? [...originalGeometry.index.array] : null;
    const materials = Array.from({ length: 3 }, () => new MeshStandardMaterial());
    const originalMesh = new Mesh(originalGeometry, materials);
    const cached = pavilionScene();
    cached.add(originalMesh);
    const scene = cached.clone(true);
    const replacementMesh = scene.children[0] as Mesh<BufferGeometry>;

    replaceBakedPavilion(scene);

    expect(replacementMesh.geometry).not.toBe(originalGeometry);
    expect([...replacementMesh.geometry.index!.array]).toEqual(indexed ? [5, 4, 3, 11, 10, 9] : [3, 4, 5, 9, 10, 11]);
    expect(replacementMesh.geometry.groups).toEqual([
      { start: 0, count: 3, materialIndex: 1 }, { start: 3, count: 3, materialIndex: 2 },
    ]);
    expect([...replacementMesh.geometry.getAttribute('position').array]).toEqual(originalPositions);
    expect(replacementMesh.geometry.getAttribute('uv').count).toBe(12);
    expect(replacementMesh.geometry.getAttribute('normal').count).toBe(12);
    expect(replacementMesh.material).toEqual(materials);
    expect(originalMesh.geometry).toBe(originalGeometry);
    expect(originalGeometry.index ? [...originalGeometry.index.array] : null).toEqual(originalIndices);
    expect(originalGeometry.groups).toHaveLength(3);
    expect(originalMesh.visible).toBe(true);
    expect(originalMesh.userData.pavilionReplacementGeometry).toBeUndefined();

    const replacement = replacementMesh.geometry;
    replaceBakedPavilion(scene);
    expect(replacementMesh.geometry).toBe(replacement);
    disposePavilionReplacement(scene);
    originalGeometry.dispose();
    materials.forEach((material) => material.dispose());
  });

  it('hides fully replaced meshes and disposes only newly owned mixed-mesh geometry', () => {
    const cached = pavilionScene();
    const geometries = [
      triangleGeometry(insideTriangle), triangleGeometry(outsideTriangle),
      triangleGeometry([...insideTriangle, ...outsideTriangle]),
    ];
    const material = new MeshStandardMaterial();
    geometries.forEach((geometry) => cached.add(new Mesh(geometry, material)));
    const originalDisposals = geometries.map((geometry) => vi.spyOn(geometry, 'dispose'));
    const materialDisposal = vi.spyOn(material, 'dispose');
    const scene = cached.clone(true);

    replaceBakedPavilion(scene);

    const [inside, outside, mixed] = scene.children as Mesh<BufferGeometry>[];
    expect(inside.visible).toBe(false);
    expect(inside.geometry).toBe(geometries[0]);
    expect(outside.visible).toBe(true);
    expect(outside.geometry).toBe(geometries[1]);
    expect(mixed.visible).toBe(true);
    expect(mixed.geometry).not.toBe(geometries[2]);
    expect([...mixed.geometry.index!.array]).toEqual([3, 4, 5]);
    expect(cached.children.every((mesh) => mesh.visible)).toBe(true);
    const replacementDisposal = vi.spyOn(mixed.geometry, 'dispose');

    disposePavilionReplacement(scene);

    expect(replacementDisposal).toHaveBeenCalledTimes(1);
    originalDisposals.forEach((dispose) => expect(dispose).not.toHaveBeenCalled());
    expect(materialDisposal).not.toHaveBeenCalled();
    geometries.forEach((geometry) => geometry.dispose());
    material.dispose();
  });

  it('preserves a connected approach path even when one complete triangle enters the pavilion envelope', () => {
    const approach: PavilionPoint[] = [
      [2.5, -0.2, 1.55], [2.9, -0.2, 1.55], [2.5, -0.2, 1.7],
      [2.5, -0.2, 1.7], [2.9, -0.2, 1.55], [4.3, -0.2, 2.8],
    ];
    const geometry = triangleGeometry([...insideTriangle, ...approach]);
    const material = new MeshStandardMaterial();
    const mesh = new Mesh(geometry, material);
    const scene = pavilionScene();
    scene.add(mesh);

    replaceBakedPavilion(scene);

    expect([...mesh.geometry.index!.array]).toEqual([3, 4, 5, 6, 7, 8]);
    expect(geometry.index).toBeNull();
    disposePavilionReplacement(scene);
    geometry.dispose();
    material.dispose();
  });
});

type Surface = Mesh<BufferGeometry, MeshStandardMaterial>;

/** Build the four independent assemblies with the shutter closed in its dry-bay opening. */
function fullPavilion(): Group {
  const shutter = createPavilionShutter();
  shutter.position.set(...PAVILION_EQUIPMENT['utility-shutter'].position);
  return new Group().add(createPavilionArchitecture(), createPavilionRoof(), createPavilionDoors(), shutter);
}

/** Count actual meshes and reject hidden draw-call inflation from material arrays. */
function surfaces(root: Group): Surface[] {
  const meshes: Surface[] = [];
  root.traverse((node) => {
    if (!(node instanceof Mesh)) return;
    expect(node.material).toBeInstanceOf(MeshStandardMaterial);
    meshes.push(node);
  });
  return meshes;
}

describe('procedural pavilion architecture', () => {
  it('fits one 9.70 × 4.10 m footprint including the new standby bay, within a mobile draw and triangle budget', () => {
    const root = fullPavilion();
    const bounds = new Box3().setFromObject(root);
    // The fascia edge and step reveal extend 1 mm and 8 mm beyond the plan respectively.
    expect(bounds.min.distanceTo(new Vector3(-2.95, -0.4, -1.65))).toBeLessThan(0.001);
    expect(bounds.max.distanceTo(new Vector3(6.751, 3.09, 2.458))).toBeLessThan(0.001);
    const meshes = surfaces(root);
    expect(meshes.length).toBeLessThanOrEqual(24);
    let triangles = 0;
    let bytes = 0;
    for (const mesh of meshes) {
      const positions = mesh.geometry.getAttribute('position');
      expect(positions.count).toBeGreaterThan(0);
      expect(positions.array.every(Number.isFinite)).toBe(true);
      expect(mesh.geometry.getAttribute('normal').array.every(Number.isFinite)).toBe(true);
      expect(mesh.material.transparent).toBe(false);
      for (const attribute of Object.values(mesh.geometry.attributes)) bytes += attribute.array.byteLength;
      bytes += mesh.geometry.index?.array.byteLength ?? 0;
      triangles += (mesh.geometry.index?.count ?? positions.count) / 3;
    }
    expect(triangles).toBeLessThan(40_000);
    expect(bytes).toBeLessThan(1_300_000);
    disposePavilionArchitecture(root);
  });

  it('spans all three bays with two rows of nine distinct PV modules and thirteen inset lights', () => {
    const roof = createPavilionRoof();
    const solar = surfaces(roof).find((mesh) => mesh.name === 'pavilion-solar')!;
    const cells = solar.geometry.getAttribute('position');
    expect(cells.count).toBe(18 * 4);
    expect(solar.geometry.getAttribute('uv').count).toBe(cells.count);
    const indices = solar.geometry.getIndex()!;
    expect(indices.count).toBe(18 * 6);
    expect(solar.material.map?.generateMipmaps).toBe(true);
    // Each outlined plane occupies its own grid cell even though the surfaces share a batch.
    const centres: Vector3[] = [];
    for (let i = 0; i < indices.count; i += 6) {
      const face = new Box3();
      for (let j = i; j < i + 6; j += 1) face.expandByPoint(new Vector3().fromBufferAttribute(cells, indices.getX(j)));
      expect(face.getSize(new Vector3()).distanceTo(new Vector3(1.014, 0, 1.914))).toBeLessThan(0.001);
      centres.push(face.getCenter(new Vector3()));
    }
    for (let column = 0; column < 9; column += 1) {
      for (const z of [-0.58, 1.38]) {
        const expected = new Vector3(-2.33 + column * 1.0575, 3.09, z);
        expect(centres.filter((centre) => centre.distanceTo(expected) < 0.001)).toHaveLength(1);
      }
    }
    expect(PAVILION_DOWNLIGHTS).toHaveLength(13);
    const lights = PAVILION_DOWNLIGHTS.filter(({ position }) => position[1] < 2.34);
    expect(lights.map(({ position }) => position[0])).toEqual([-1.9, -0.19, 1.85]);
    disposePavilionArchitecture(roof);
  });

  it('leaves each solar face clear of competing metal surfaces at the property camera distance', () => {
    const roof = createPavilionRoof();
    const metal = surfaces(roof).find((mesh) => mesh.name === 'pavilion-metal')!;
    for (let column = 0; column < 9; column += 1) {
      const x = -2.33 + column * 1.0575;
      for (const z of [-0.58, 1.38]) {
        const down = new Vector3(0, -1, 0);
        const throughGlass = new Raycaster(new Vector3(x, 3.1, z), down, 0, 0.08);
        const throughRim = new Raycaster(new Vector3(x + 0.514, 3.1, z), down, 0, 0.08);
        expect(throughGlass.intersectObject(metal)).toHaveLength(0);
        expect(throughRim.intersectObject(metal)).toHaveLength(1);
      }
    }
    disposePavilionArchitecture(roof);
  });

  it('keeps the three floors flush and all eighteen right-hand fins individually spaced', () => {
    const shell = createPavilionArchitecture();
    for (const x of [-1, 1.75, 4.78]) {
      const floor = new Raycaster(new Vector3(x, 0, 2.3), new Vector3(0, -1, 0), 0, 0.3);
      expect(floor.intersectObject(shell)[0].point.y).toBeCloseTo(-0.2, 4);
    }
    // Stop at the outer screen so the enclosure and interior services cannot mask a missing fin.
    const probe = new Raycaster(new Vector3(), new Vector3(-1, 0, 0), 0, 0.5);
    for (let fin = 0; fin < 18; fin += 1) {
      probe.ray.origin.set(6.9, 1.2, 1.399 - fin * 0.16);
      expect(probe.intersectObject(shell)[0]?.object.name).toBe('pavilion-bronze');
      if (fin === 17) continue;
      probe.ray.origin.z -= 0.08;
      expect(probe.intersectObject(shell)).toHaveLength(0);
    }
    disposePavilionArchitecture(shell);
  });

  it('limits the closed SH1 roller to the 2.54 m dry bay beside the personnel door', () => {
    const shutter = createPavilionShutter();
    shutter.position.set(...PAVILION_EQUIPMENT['utility-shutter'].position);
    const closed = new Box3().setFromObject(shutter);
    expect(closed.min.x).toBeCloseTo(-2.76);
    expect(closed.max.x).toBeCloseTo(-0.22);
    expect(closed.min.y).toBeCloseTo(-0.2);
    expect(closed.max.y).toBeCloseTo(2.1);
    disposePavilionArchitecture(shutter);
  });

  it('places all six live indicators on their actual recessed faces, including the side-mounted heater', () => {
    const shell = createPavilionArchitecture();
    const { battery, inverter, generator, heater } = PAVILION_INDICATORS;
    expect(battery).toHaveLength(3);
    for (const point of [...battery, inverter, generator, heater]) {
      const outward = point === heater ? new Vector3(-1, 0, 0) : new Vector3(0, 0, 1);
      const origin = new Vector3(...point).addScaledVector(outward, 0.02);
      const [hit] = new Raycaster(origin, outward.negate(), 0, 0.025).intersectObject(shell);
      expect(hit?.object.name).toBe(point === inverter ? 'pavilion-rubber' : 'pavilion-glass');
      expect(hit.distance).toBeGreaterThan(0.015);
      expect(hit.distance).toBeLessThan(0.021);
    }
    disposePavilionArchitecture(shell);
  });

  it('releases each assembly and solar texture exactly once without invalidating a second instance', () => {
    const first = fullPavilion();
    const second = fullPavilion();
    /** Track the generated texture alongside geometry and materials, including the independent roller. */
    function resources(root: Group) {
      return surfaces(root).flatMap(({ geometry, material }) => [geometry, material, ...(material.map ? [material.map] : [])]);
    }
    const owned = resources(first);
    const retained = resources(second);
    expect(owned).toHaveLength(retained.length);
    const firstDisposals = owned.map((resource) => vi.spyOn(resource, 'dispose'));
    const secondDisposals = retained.map((resource) => vi.spyOn(resource, 'dispose'));
    const otherInstance = new Set(retained);
    expect(owned.some((resource) => otherInstance.has(resource))).toBe(false);
    disposePavilionArchitecture(first);
    firstDisposals.forEach((dispose) => expect(dispose).toHaveBeenCalledTimes(1));
    secondDisposals.forEach((dispose) => expect(dispose).not.toHaveBeenCalled());
    disposePavilionArchitecture(second);
    secondDisposals.forEach((dispose) => expect(dispose).toHaveBeenCalledTimes(1));
  });
});
