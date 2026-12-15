import { Group, Mesh, type Object3D } from 'three';
import type { RoomDefinition } from '../data';
import siteLayout from '../site-layout.json';
import {
  createPavilionArchitecture, createPavilionDoors, createPavilionRoof, createPavilionShutter, disposePavilionArchitecture,
} from '../scene/pavilionArchitecture';
import { PAVILION_EQUIPMENT, PAVILION_SITE, PAVILION_ROTATION } from '../scene/pavilionLayout';
import { createHouseExterior, HOUSE_DETAIL, disposeHouseDetail } from '../scene/houseExterior';
import { disposeInteriors, fitInteriors } from '../scene/interiorRooms';
import { fitEstateGrounds, GROUNDS_DETAIL } from '../scene/estateGrounds';
import { disposePavilionReplacement, replaceBakedPavilion } from '../scene/pavilionReplacement';
import { disposeRoomGeometry, isolateRoomGeometry } from '../scene/roomPrivacy';

const PREVIEW_PAVILION = 'placement-pavilion';

/** Show P06 with its doors shut. This scene has no device readings, live cables or control handlers. */
function createPlacementPavilion(): Group {
  const pavilion = new Group();
  pavilion.name = PREVIEW_PAVILION;
  pavilion.position.set(...PAVILION_SITE.position);
  pavilion.scale.setScalar(PAVILION_SITE.scale);
  pavilion.rotation.y = PAVILION_ROTATION;
  pavilion.userData.placementKeepOut = true;
  const shutter = createPavilionShutter();
  shutter.position.set(...PAVILION_EQUIPMENT['utility-shutter'].position);
  pavilion.add(createPavilionArchitecture(), createPavilionRoof(), createPavilionDoors(), shutter);
  return pavilion;
}

/** Build a furnished room or complete grounds context without mutating shared GLTF geometry or materials. */
export function preparePlacementModel(scenes: readonly Object3D[], room: RoomDefinition): Object3D {
  if (!room.outdoor) {
    const isolated = isolateRoomGeometry(scenes[0]!, room);
    fitInteriors(isolated, true, room.id, room.floor);
    return isolated;
  }
  const model = new Group();
  const landscape = scenes[0]!.clone(true);
  replaceBakedPavilion(landscape);
  fitEstateGrounds(landscape, true);
  const house = scenes[1]!.clone(true);
  house.userData = { ...house.userData, placementKeepOut: true };
  const oldSite = house.getObjectByName(siteLayout.runtime.replaceExistingGroup);
  if (oldSite) oldSite.visible = false;
  house.add(createHouseExterior(house));
  model.add(landscape, house, createPlacementPavilion());
  model.traverse((node) => {
    // Three's raycaster can still hit invisible geometry, including the previous roof and site.
    if (!node.visible) node.traverse((hidden) => hidden.layers.disableAll());
    if (node instanceof Mesh) { node.castShadow = false; node.receiveShadow = false; }
  });
  return model;
}

/** Release the editor's own procedural parts and extracted surfaces while retaining the shared GLTFs. */
export function disposePlacementModel(model: Object3D): void {
  const pavilion = model.children.find((child) => child.name === PREVIEW_PAVILION);
  if (!pavilion) {
    disposeInteriors(model);
    return disposeRoomGeometry(model);
  }
  disposeHouseDetail(model.getObjectByName(HOUSE_DETAIL));
  disposeHouseDetail(model.getObjectByName(GROUNDS_DETAIL));
  disposePavilionArchitecture(pavilion);
  disposePavilionReplacement(model);
}

/** Building hits must not fall through to the invisible ground plane underneath. */
export function isPlacementKeepOut(object: Object3D): boolean {
  for (let node: Object3D | null = object; node; node = node.parent) {
    if (node.userData.placementKeepOut === true) return true;
  }
  return false;
}
