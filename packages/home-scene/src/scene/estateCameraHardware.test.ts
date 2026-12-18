import { readFileSync } from 'node:fs';
import { Color, DoubleSide, Group, Mesh, PerspectiveCamera, Raycaster, Texture, Vector3, type Object3D } from 'three';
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
import { siteBearingDirection } from './siteOrientation';

type Point = [number, number, number];
type CameraId = typeof ESTATE_CAMERA_IDS[number];

/** Match the vertical angles of the rendered stills. Check the edges of each approach as well as its center. */
const views: Record<CameraId, { fov: number; aim: Point; checks: Point[] }> = {
  'entry-camera': {
    fov: 37, aim: [-9.15, 0.45, -21.4],
    checks: [-12.55, -11.45, -10.93, -6.53].flatMap(x => [-0.15, 1.52].map(y => [x, y, -22.12] as Point)),
  },
  'south-wall-camera': { fov: 84, aim: [15, 0.65, -1.18], checks: [[19, 1, 0], [16, 1, 3], [9, 1, 6]] },
  'drive-camera': { fov: 78, aim: [0.75, 0.35, -8.7], checks: [[-7, 1, -17], [-2, 1, -8], [1, 1, -4]] },
  'arrival-camera': { fov: 55, aim: [18.9, 0.35, -19.25], checks: [[17, 1, -19], [19, 1, -18]] },
  'veranda-camera': { fov: 77, aim: [15.97, 1.15, -8.41], checks: [[16, 1.6, -8.5], [16.7, 1, -9]] },
  'terrace-camera': { fov: 76, aim: [3.65, 0.95, -8.46], checks: [[3.2, 1, -8], [3.2, 1, -9.5]] },
  'garden-camera': { fov: 80, aim: [26.33, 0.35, -13.13], checks: [[33, 1, -12], [23, 1, -1], [19, 1, -12]] },
  'rear-camera': { fov: 73, aim: [11.178, 0.6, 2.856], checks: [[10, 1, 7], [15, 1, 4], [17, 1, 2]] },
  'pavilion-camera': { fov: 37, aim: [3.1, 1.08, 5.3], checks: [[2.9, 1, 4.6], [4.65, 1, 8.7]] },
};

/** Use the actual lens face, perspective projection and solid meshes, including walls, gate leaves and trees. */
function checkFraming(id: CameraId, pivot: Vector3, lens: Vector3, solids: Object3D[]) {
  const { fov, checks } = views[id];
  const camera = new PerspectiveCamera(fov, 16 / 9, 0.05, 100);
  camera.position.copy(pivot).addScaledVector(lens, 0.11);
  camera.lookAt(camera.position.clone().add(lens));
  camera.updateMatrixWorld();
  for (const point of checks) {
    const label = `${id} at ${point.join(', ')}`;
    const ndc = new Vector3(...point).project(camera);
    expect(Math.max(Math.abs(ndc.x), Math.abs(ndc.y), Math.abs(ndc.z)), label).toBeLessThan(1);
    const delta = new Vector3(...point).sub(camera.position);
    const ray = new Raycaster(camera.position, delta.clone().normalize(), 0, delta.length());
    expect(ray.intersectObjects(solids, false).map(hit => hit.object.name), label).toEqual([]);
  }
}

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
    const target = new Vector3(...views[id].aim).sub(pivot);
    expect(lens.angleTo(target), id).toBeLessThan(0.001);
    if (id === 'rear-camera') expect(lens.clone().setY(0).angleTo(siteBearingDirection(180))).toBeLessThan(0.0001);
    checkFraming(id, pivot, lens, solids);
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
