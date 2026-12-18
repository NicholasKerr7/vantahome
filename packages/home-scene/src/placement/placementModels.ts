import { prepareLowerLevel } from '../scene/lowerLevel';
import { Group, Mesh, type Object3D } from 'three';
import type { RoomDefinition } from '../data';
import { HOUSE_POSE } from '../housePose';
import siteLayout from '../site-layout.json';
import {
  createPavilionArchitecture, createPavilionDoors, createPavilionRoof, createPavilionShutter, disposePavilionArchitecture,
} from '../scene/pavilionArchitecture';
import { PAVILION_EQUIPMENT, PAVILION_SITE, PAVILION_ROTATION } from '../scene/pavilionLayout';
import { createHouseExterior, HOUSE_DETAIL, disposeHouseDetail } from '../scene/houseExterior';
import { disposeInteriors, fitInteriors } from '../scene/interiorRooms';
import { disposeEstateGrounds, fitEstateGrounds, GROUNDS_DETAIL } from '../scene/estateGrounds';
import { disposePavilionReplacement, replaceBakedPavilion } from '../scene/pavilionReplacement';
import { disposeRoomGeometry, isolateRoomGeometry } from '../scene/roomPrivacy';
import { disposePlanWalls, finishPlanWalls } from '../scene/planWalls';
import { hideBakedRoomDoors } from '../scene/roomDoorPresentation';

const PREVIEW_PAVILION = 'placement-pavilion';

/** Hidden export batches must be excluded from raycasting as well as rendering. */
function preparePickTargets(model: Object3D): void {
  model.traverse((node) => {
    if (!node.visible) node.traverse((hidden) => hidden.layers.disableAll());
    if (node instanceof Mesh) { node.castShadow = false; node.receiveShadow = false; }
  });
}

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
  if (room.floor === 'lower') {
    const floor = prepareLowerLevel(scenes[0]!, true, room.id);
    floor.model.userData.disposeLower = floor.dispose;
    preparePickTargets(floor.model);
    return floor.model;
  }
  if (!room.outdoor) {
    const isolated = isolateRoomGeometry(scenes[0]!, room);
    isolated.userData.placementFloor = room.floor;
    hideBakedRoomDoors(isolated);
    fitInteriors(isolated, true, room.id, room.floor);
    finishPlanWalls(isolated, room.floor, room.id, scenes[0]!);
    preparePickTargets(isolated);
    return isolated;
  }
  const model = new Group();
  const landscape = scenes[0]!.clone(true);
  // Older placement models contain the retired structure, the edited property is already clear.
  if (!landscape.getObjectByName('estate-lower-shell')) replaceBakedPavilion(landscape);
  fitEstateGrounds(landscape, true);
  const house = scenes[1]!.clone(true);
  house.userData = { ...house.userData, placementKeepOut: true };
  const oldSite = house.getObjectByName(siteLayout.runtime.replaceExistingGroup);
  if (oldSite) oldSite.visible = false;
  house.add(createHouseExterior(house));
  // Apply the same outer transform as the dashboard after all local geometry has been fitted.
  const houseFrame = new Group();
  houseFrame.position.set(...HOUSE_POSE.position);
  houseFrame.rotation.set(...HOUSE_POSE.rotation);
  houseFrame.add(house);
  model.add(landscape, houseFrame, createPlacementPavilion());
  preparePickTargets(model);
  return model;
}

/** Release the editor's own procedural parts and extracted surfaces while retaining the shared GLTFs. */
export function disposePlacementModel(model: Object3D): void {
  if (model.userData.disposeLower) return model.userData.disposeLower();
  const pavilion = model.children.find((child) => child.name === PREVIEW_PAVILION);
  disposeInteriors(model);
  if (!pavilion) {
    const floor = model.userData.placementFloor;
    if (floor === 'ground' || floor === 'upper') disposePlanWalls(model, floor);
    return disposeRoomGeometry(model);
  }
  disposeHouseDetail(model.getObjectByName(HOUSE_DETAIL));
  disposeEstateGrounds(model.getObjectByName(GROUNDS_DETAIL));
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
