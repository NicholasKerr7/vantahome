import { describe, expect, it, vi } from 'vitest';
import { Box3, BufferGeometry, Float32BufferAttribute, Group, Matrix4, Mesh, MeshStandardMaterial, PerspectiveCamera, Vector3 } from 'three';
import { getDevice } from '../data';
import { createPavilionArchitecture, disposePavilionArchitecture } from './pavilionArchitecture';
import {
  isPavilionDevice, PAVILION_EQUIPMENT, PAVILION_ORIGIN, PAVILION_ROTATION,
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

  it.each([416 / 699, 712 / 638, 1440 / 900, 320 / 740])('keeps the canopy and front terrace in frame at aspect %s', (aspect) => {
    const framing = pavilionCamera(aspect);
    const camera = new PerspectiveCamera(72, aspect, 0.1, 100);
    camera.position.set(...framing.position);
    camera.lookAt(new Vector3(...framing.target));
    camera.updateMatrixWorld(true);
    const corners: PavilionPoint[] = [];
    for (const x of [-2.97, 2.97]) {
      for (const y of [-0.4, 2.65]) {
        for (const z of [-1.675, 1.675]) corners.push([x, y, z]);
      }
      corners.push([x, -0.4, 2.45]);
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

describe('procedural pavilion architecture', () => {
  it('builds finite surfaces within the pavilion footprint and a bounded draw/triangle budget', () => {
    const root = createPavilionArchitecture();
    const bounds = new Box3().setFromObject(root);
    expect(root.children.length).toBeGreaterThan(0);
    expect(root.children.length).toBeLessThanOrEqual(12);
    expect(bounds.min.x).toBeGreaterThan(-3.1);
    expect(bounds.max.x).toBeLessThan(3.1);
    expect(bounds.min.y).toBeGreaterThan(-0.5);
    expect(bounds.max.y).toBeLessThan(2.8);
    expect(bounds.min.z).toBeGreaterThan(-1.8);
    expect(bounds.max.z).toBeLessThan(2.6);
    expect(bounds.getSize(new Vector3()).x).toBeGreaterThan(5.5);
    expect(bounds.getSize(new Vector3()).y).toBeGreaterThan(2.5);
    let triangles = 0;
    for (const child of root.children) {
      expect(child).toBeInstanceOf(Mesh);
      const mesh = child as Mesh<BufferGeometry, MeshStandardMaterial>;
      const positions = mesh.geometry.getAttribute('position');
      expect(positions.count).toBeGreaterThan(0);
      expect([...positions.array].every(Number.isFinite)).toBe(true);
      expect([...mesh.geometry.getAttribute('normal').array].every(Number.isFinite)).toBe(true);
      expect(mesh.material).toBeInstanceOf(MeshStandardMaterial);
      expect(mesh.material.transparent).toBe(false);
      triangles += (mesh.geometry.index?.count ?? positions.count) / 3;
    }
    expect(triangles).toBeGreaterThan(500);
    // Keep close-up bevels below a fixed mobile budget as the equipment gains detail.
    expect(triangles).toBeLessThan(40000);
    disposePavilionArchitecture(root);
  });

  it('releases its geometry and materials without invalidating a second pavilion instance', () => {
    const first = createPavilionArchitecture();
    const second = createPavilionArchitecture();
    const firstMeshes = first.children as Mesh<BufferGeometry, MeshStandardMaterial>[];
    const secondMeshes = second.children as Mesh<BufferGeometry, MeshStandardMaterial>[];
    const firstDisposals = firstMeshes.flatMap((mesh) => [vi.spyOn(mesh.geometry, 'dispose'), vi.spyOn(mesh.material, 'dispose')]);
    const secondDisposals = secondMeshes.flatMap((mesh) => [vi.spyOn(mesh.geometry, 'dispose'), vi.spyOn(mesh.material, 'dispose')]);
    for (let index = 0; index < firstMeshes.length; index += 1) {
      expect(firstMeshes[index].geometry).not.toBe(secondMeshes[index].geometry);
      expect(firstMeshes[index].material).not.toBe(secondMeshes[index].material);
    }

    disposePavilionArchitecture(first);

    firstDisposals.forEach((dispose) => expect(dispose).toHaveBeenCalledTimes(1));
    secondDisposals.forEach((dispose) => expect(dispose).not.toHaveBeenCalled());
    disposePavilionArchitecture(second);
  });
});
