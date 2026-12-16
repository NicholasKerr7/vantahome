import { Group, type Object3D } from 'three';
import site from '../site-layout.json';
import { addEstateBorders } from './estateBorders';
import { addDriveLights, addEstateBoundary } from './estateBoundary';
import { addEntrySign, addGatePiers, createEstateGate } from './estateGate';
import { addEstatePalms } from './estatePalms';
import { addEstatePaving } from './estatePaving';
import { addEstateWalk } from './estateWalk';
import { addPedestrianPortal, createPedestrianLeaf } from './pedestrianEntrance';
import { createHouseTrim } from './houseTrim';

export const GROUNDS_DETAIL = 'seaview-grounds-detail';

/** The site is a private clone with the P06 replacement already applied. No live device data is stored here. */
export function fitEstateGrounds(landscape: Object3D, placement = false): Group {
  const detail = new Group();
  detail.name = GROUNDS_DETAIL;
  const wall = landscape.getObjectByName('landscape-Site_Wall');
  if (!wall) return detail;
  // The original caps protrude through the new stone at both ends of the gate.
  wall.visible = false;
  const coping = landscape.getObjectByName('landscape-Site_Coping');
  if (coping) coping.visible = false;
  const trim = createHouseTrim();
  addGatePiers(trim);
  addPedestrianPortal(trim);
  addEstateWalk(trim, detail);
  addEntrySign(trim);
  addEstateBoundary(trim);
  addDriveLights(trim);
  trim.build(detail);
  addEstatePaving(landscape, detail);
  addEstatePalms(landscape, detail);
  addEstateBorders(detail);
  if (placement) {
    // The placement editor has no animated carriage or access to live state.
    const gate = createEstateGate();
    const [x, y, z] = site.runtime.gate.position;
    gate.position.set(x, y, z);
    gate.rotation.y = site.runtime.gate.rotationY;
    gate.userData.placementKeepOut = true;
    const sideGate = createPedestrianLeaf();
    sideGate.userData.placementKeepOut = true;
    detail.add(gate, sideGate);
  }
  landscape.add(detail);
  return detail;
}
