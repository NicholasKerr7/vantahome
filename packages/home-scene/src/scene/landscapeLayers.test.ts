import { readFileSync } from 'node:fs';
import {
  BoxGeometry, DirectionalLight, Group, Mesh, PerspectiveCamera, Scene, Texture, Vector3,
  type WebGLRenderer,
} from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { describe, expect, it, vi } from 'vitest';
import { HOUSE_POSE, houseWorldPoint } from '../housePose';
import { fanSweep } from './landscapeFixtures';
import { staticHouseMeshes } from './landscapeGeometry';
import { createLandscapeLayers } from './landscapeLayers';
import { getLandscapeCamera } from './siteGeometry';

/** Exercise the actual exported walls and roof, with the same pose, lens and directional shadow camera. */
async function exterior() {
  const bytes = readFileSync(new URL('../../public/models/exterior.glb', import.meta.url));
  const loader = new GLTFLoader().register(() => ({ name: 'GeometryOnly', loadTexture: async () => new Texture() }));
  const house = new Group();
  house.name = 'house';
  house.position.set(...HOUSE_POSE.position);
  house.rotation.y = HOUSE_POSE.rotation[1];
  house.add((await loader.parseAsync(Uint8Array.from(bytes).buffer, '')).scene);
  house.traverse(node => { if (node instanceof Mesh) node.castShadow = true; });
  const key = new DirectionalLight();
  key.castShadow = true;
  key.position.set(-2, 26, 9);
  key.target.position.set(10, 0, -7);
  Object.assign(key.shadow.camera, { left: -50, right: 50, top: 50, bottom: -50, near: 0.1, far: 110 });
  key.shadow.camera.updateProjectionMatrix();
  const scene = new Scene();
  scene.add(house, key, key.target);
  const camera = new PerspectiveCamera(42, 0.5, 0.08, 500);
  const pose = getLandscapeCamera(camera.aspect);
  camera.position.set(...pose.position);
  camera.lookAt(...pose.target);
  const fixture = new Group();
  fixture.name = 'scene-fixture';
  fixture.position.set(...houseWorldPoint([7.4, 2.54, -8.9]));
  const rotor = new Group();
  rotor.name = 'fan-rotor:living-fan';
  rotor.add(new Mesh(new BoxGeometry(1.65, 0.04, 0.08)));
  fixture.add(rotor);
  scene.add(fixture);
  scene.updateMatrixWorld();
  return { scene, house, camera, fixture, rotor };
}

describe('settled Landscape layers', () => {
  it('encloses the full blade sweep under translated, rotated and scaled parents', () => {
    const fixture = new Group();
    fixture.position.set(4, 5, 6);
    fixture.rotation.y = 0.8;
    fixture.scale.setScalar(1.5);
    const rotor = new Group();
    rotor.position.y = 0.2;
    const blade = new Mesh(new BoxGeometry(1, 0.1, 0.16));
    blade.position.x = 0.55;
    rotor.add(blade);
    fixture.add(rotor);
    fixture.updateMatrixWorld();
    const sweep = fanSweep(rotor)!;
    for (let step = 0; step < 24; step++) {
      rotor.rotation.y = step * Math.PI / 12;
      fixture.updateMatrixWorld();
      expect(sweep.containsPoint(new Vector3(0.5, 0, 0).applyMatrix4(blade.matrixWorld))).toBe(true);
    }
  });

  it('filters only blocked surfaces, restores picking and discards the proof on a gesture', async () => {
    const { scene, house, camera, rotor } = await exterior();
    const report = vi.fn();
    const layers = createLandscapeLayers(report);
    const meshes = staticHouseMeshes(house);
    expect(meshes.length).toBeGreaterThan(30);
    const glass = house.getObjectByName('ground--glass') as Mesh;
    const originals = meshes.map(mesh => mesh.geometry);
    expect(meshes).not.toContain(glass);
    const glassSource = glass.geometry;
    let filtered = 0;
    let hidden = false;
    let interrupt = false;
    const renderer = {
      transmissionResolutionScale: 0.5, capabilities: {},
      /** Observe exactly the moment the renderer reads geometry, including a failed draw. */
      render() {
        hidden = !rotor.visible;
        filtered = meshes.filter((mesh, i) => mesh.geometry !== originals[i]).length;
        if (interrupt) throw new Error('interrupted');
      },
    } as unknown as WebGLRenderer;
    const time = vi.spyOn(performance, 'now').mockReturnValue(1);
    try {
      for (let n = 0; n < 5; n++) layers.render(renderer, scene, camera, true, false);
      expect(hidden).toBe(true);
      expect(report).toHaveBeenCalledWith(new Set(['living-fan']));
      expect(filtered).toBeGreaterThan(15);
      expect(glass.geometry).toBe(glassSource);
      interrupt = true;
      expect(() => layers.render(renderer, scene, camera, true, false)).toThrow('interrupted');
      expect(scene.matrixWorldAutoUpdate).toBe(true);
      expect(rotor.visible).toBe(true);
      meshes.forEach((mesh, index) => {
        expect(mesh.geometry).toBe(originals[index]);
        expect(mesh.onBeforeShadow).toBe(Mesh.prototype.onBeforeShadow);
      });
      interrupt = false;
      camera.position.x += 1;
      layers.render(renderer, scene, camera, false, false);
      expect(filtered).toBe(0);
      expect(hidden).toBe(false);
      expect(report).toHaveBeenLastCalledWith();
    } finally {
      time.mockRestore();
      layers.reset();
    }
  });
});
