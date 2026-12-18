import { readFileSync } from 'node:fs';
import { Color, DoubleSide, Group, Mesh, Raycaster, Texture, Vector3, type Object3D } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { expect, it } from 'vitest';
import { getDevice } from '../data';
import { ESTATE_CAMERA_IDS } from '../estateCameras';
import { HOUSE_POSE } from '../housePose';
import { EMPTY_SCENE_ACCESS, FULL_SCENE_ACCESS } from '../sceneAccess';
import { cameraMount, createEstateCameras, updateCameraLamps } from './estateCameraHardware';
import { fitEstateGrounds } from './estateGrounds';
import { createHouseExterior, disposeHouseDetail } from './houseExterior';
import { createPavilionArchitecture, createPavilionDoors, createPavilionRoof } from './pavilionArchitecture';
import { PAVILION_ROTATION, PAVILION_SITE } from './pavilionLayout';
import { disposePavilionReplacement, replaceBakedPavilion } from './pavilionReplacement';

/** Sample outdoor targets in the rotated property's fixed coordinate system. */
const targets: Record<typeof ESTATE_CAMERA_IDS[number], [number, number, number]> = {
  'entry-camera': [-8.73, 0.62, -21.4],
  'pedestrian-camera': [-11.82, 0.88, -22.27],
  'drive-camera': [-2.5, 1, -12.3],
  'arrival-camera': [9, 0.7, -19.45],
  'veranda-camera': [17.6, 1.03, -8.35],
  'terrace-camera': [3.65, 0.95, -8.46],
  'garden-camera': [27.25, 0.9, -12.2],
  'rear-camera': [9, 0.85, 3.25],
  'pavilion-camera': [3.5, 0.8, 5.92],
};

/** Decode the shipped buildings without network requests or an image decoder. */
async function readModel(name: 'landscape' | 'exterior') {
  const bytes = readFileSync(new URL(`../../public/models/${name}.glb`, import.meta.url));
  const loader = new GLTFLoader().register(() => ({ name: 'GeometryOnly', loadTexture: async () => new Texture() }));
  return (await loader.parseAsync(Uint8Array.from(bytes).buffer, '')).scene;
}

it('keeps each bracket on solid material and its central sightline clear of the rotated house and grounds', async () => {
  const landscape = await readModel('landscape');
  const house = await readModel('exterior');
  house.getObjectByName('floor-site')?.removeFromParent();
  const facade = createHouseExterior(house);
  house.add(facade);
  house.rotation.set(...HOUSE_POSE.rotation);
  house.position.set(...HOUSE_POSE.position);
  replaceBakedPavilion(landscape);
  const grounds = fitEstateGrounds(landscape, true);
  const pavilion = new Group();
  pavilion.add(createPavilionArchitecture(), createPavilionDoors(), createPavilionRoof());
  pavilion.position.set(...PAVILION_SITE.position);
  pavilion.rotation.y = PAVILION_ROTATION;
  pavilion.scale.setScalar(PAVILION_SITE.scale);

  // A light wash or contact shadow does not block a camera. Check both sides of real walls.
  const solids: Object3D[] = [];
  for (const group of [house, landscape, pavilion]) {
    group.updateMatrixWorld(true);
    group.traverseVisible(node => {
      if (node instanceof Mesh && node.material.depthWrite) {
        node.material.side = DoubleSide;
        solids.push(node);
      }
    });
  }
  for (const id of ESTATE_CAMERA_IDS) {
    const device = getDevice(id)!;
    const { mount, head } = cameraMount(device);
    const pivot = new Vector3().setFromMatrixPosition(head);
    const towardWall = new Vector3(0, 0, -1).transformDirection(mount);
    const hit = new Raycaster(pivot, towardWall, 0, 0.2).intersectObjects(solids, false)[0];
    expect(hit?.distance, id).toBeCloseTo(0.16, 2);
    const lens = new Vector3(0, 0, 1).transformDirection(head);
    const target = new Vector3(...targets[id]).sub(pivot);
    expect(lens.angleTo(target), id).toBeLessThan(0.001);
    const sightline = new Raycaster(pivot, lens, 0, target.length());
    expect(sightline.intersectObjects(solids, false).map(hit => hit.object.name), id).toEqual([]);
  }
  for (const group of [grounds, facade, pavilion]) disposeHouseDetail(group);
  disposePavilionReplacement(landscape);
});

it('omits layout-only hardware and lights only the authorized, armed cameras', () => {
  const layout = { ...EMPTY_SCENE_ACCESS, propertyOverview: true, roomIds: ['grounds'] };
  expect(createEstateCameras(layout)).toBeNull();
  const pair = createEstateCameras({ ...layout, deviceIds: ['entry-camera', 'garden-camera'] })!;
  expect(pair.ids).toEqual(['entry-camera', 'garden-camera']);
  updateCameraLamps(pair, { 'garden-camera': { on: true, level: 60 } });
  const light = new Color();
  pair.lamps.getColorAt(0, light);
  expect(light.getHexString()).toBe('30323c');
  pair.lamps.getColorAt(1, light);
  expect(light.getHexString()).toBe('80dace');
  const all = createEstateCameras(FULL_SCENE_ACCESS)!;
  expect(all.ids).toHaveLength(9);
  expect(all.assembly.children).toHaveLength(3);
  disposeHouseDetail(all.assembly);
  disposeHouseDetail(pair.assembly);
});
