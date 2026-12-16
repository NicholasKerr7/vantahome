import { readFileSync } from 'node:fs';
import { Box3, InstancedMesh, Matrix4, Mesh, MeshStandardMaterial, Raycaster, Texture, Vector3, type Object3D } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { OBB } from 'three/addons/math/OBB.js';
import { describe, expect, it } from 'vitest';
import site from '../site-layout.json';
import { createEstateGate, fitMovingGate, GATE_DETAIL } from './estateGate';
import { fitEstateGrounds } from './estateGrounds';
import { disposeHouseDetail } from './houseExterior';
import { illuminateTrim } from './houseTrim';
import { disposePavilionReplacement, replaceBakedPavilion } from './pavilionReplacement';
import { getGatePosition } from './siteGeometry';

/** Check the actual shipped meshes without a browser image decoder. */
async function source(name: 'landscape' | 'gate') {
  const bytes = readFileSync(new URL(`../../public/models/${name}.glb`, import.meta.url));
  const loader = new GLTFLoader().register(() => ({ name: 'GeometryOnly', loadTexture: async () => new Texture() }));
  return (await loader.parseAsync(Uint8Array.from(bytes).buffer, '')).scene;
}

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

describe('Seaview entrance', () => {
  it('keeps every static stone, rail and light clear of the entire moving leaf', async () => {
    const landscape = (await source('landscape')).clone(true);
    replaceBakedPavilion(landscape);
    const detail = fitEstateGrounds(landscape);
    const gate = createEstateGate();
    const envelope = sweptVolume(gate);
    const matrix = new Matrix4();
    const obstructions: string[] = [];
    for (const node of detail.children) {
      if (!(node instanceof InstancedMesh)) continue;
      node.geometry.computeBoundingBox();
      for (let i = 0; i < node.count; i++) {
        node.getMatrixAt(i, matrix);
        // A world-axis box around a diagonal wall would fill the empty corner beside the track.
        const box = new OBB().fromBox3(node.geometry.boundingBox!).applyMatrix4(matrix);
        if (box.intersectsBox3(envelope)) obstructions.push(node.name + ' ' + i);
      }
    }
    expect(obstructions).toEqual([]);
    expect(detail.getObjectByName(GATE_DETAIL)).toBeUndefined();
    expect(detail.getObjectByName('estate-inlaid-paving')).toBeInstanceOf(Mesh);
    disposeHouseDetail(gate);
    disposeHouseDetail(detail);
    disposePavilionReplacement(landscape);
  });

  it('leaves the driveway paving exposed across the side gate while retaining the vehicle rail', async () => {
    const original = await source('landscape');
    const landscape = original.clone(true);
    replaceBakedPavilion(landscape);
    const detail = fitEstateGrounds(landscape);
    const track = detail.getObjectByName('landscape-Site_Gate_metal');
    const paving = detail.getObjectByName('estate-inlaid-paving');
    if (!track || !paving) throw new Error('Missing entrance hardware or paving');
    const { gate, pedestrianGate } = site.runtime;
    const ray = new Raycaster(new Vector3(...gate.position), new Vector3(0, -1, 0));
    expect(ray.intersectObject(track)[0].point.y).toBeGreaterThan(site.driveway.elevation);
    for (const offset of [-0.5, 0, 0.5]) {
      ray.ray.origin.x = pedestrianGate.centerX + offset;
      expect(ray.intersectObject(track)).toHaveLength(0);
      expect(ray.intersectObject(paving)[0].point.y).toBeCloseTo(site.driveway.elevation, 5);
    }
    // The cached GLB still contains the original full-width rail.
    const originalRail = original.getObjectByName(track.name)!;
    expect(ray.intersectObject(originalRail)[0].point.y).toBeGreaterThan(site.driveway.elevation);
    expect(detail.getObjectByName('estate-pedestrian-walk')).toBeUndefined();
    disposeHouseDetail(detail);
    disposePavilionReplacement(landscape);
  });

  it('keeps the original wheels, dims both assemblies together and clears unavailable readings', async () => {
    const original = await source('gate');
    const leaf = original.clone(true);
    const gate = fitMovingGate(leaf);
    expect(leaf.getObjectByName('gate-Site_Gate_metal')?.visible).toBe(false);
    expect(leaf.getObjectByName('gate-Site_Rubber')?.visible).toBe(true);
    expect(original.getObjectByName('gate-Site_Gate_metal')?.visible).toBe(true);
    const landscape = (await source('landscape')).clone(true);
    replaceBakedPavilion(landscape);
    const grounds = fitEstateGrounds(landscape);
    for (const assembly of [grounds, gate]) {
      const lamps = assembly.getObjectByName('house-trim-lamp');
      if (!(lamps instanceof InstancedMesh && lamps.material instanceof MeshStandardMaterial)) {
        throw new Error('Missing arrival light diffusers');
      }
      const wash = assembly.getObjectByName('house-arrival-wash');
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
      disposeHouseDetail(assembly);
    }
    disposePavilionReplacement(landscape);
  });

  it('builds a closed neutral placement preview without modifying the shared property', async () => {
    const cached = await source('landscape');
    const landscape = cached.clone(true);
    replaceBakedPavilion(landscape);
    const detail = fitEstateGrounds(landscape, true);
    for (const name of ['landscape-Site_Wall', 'landscape-Site_Coping']) {
      expect(landscape.getObjectByName(name)?.visible).toBe(false);
      expect(cached.getObjectByName(name)?.visible).toBe(true);
    }
    const gate = detail.getObjectByName(GATE_DETAIL);
    expect(gate?.position.toArray()).toEqual(getGatePosition(0));
    expect(gate?.userData.placementKeepOut).toBe(true);
    expect(gate?.getObjectByName('house-arrival-wash')?.visible).toBe(false);
    expect(cached.getObjectByName(GATE_DETAIL)).toBeUndefined();
    disposeHouseDetail(detail);
    disposePavilionReplacement(landscape);
  });
});
