import { Group, Mesh, MeshStandardMaterial, type Object3D, type Vector2 } from 'three';
import { HOUSE_POSE, houseWorldPoint } from '../housePose';
import site from '../site-layout.json';
import { createEstateLighting } from './estateBoundary';
import { createEstateGate, GATE_DETAIL } from './estateGate';
import { gardenGlass } from './gardenMaterials';
import { disposeHouseDetail } from './houseExterior';
import { createPedestrianLeaf, PEDESTRIAN_LEAF } from './pedestrianEntrance';

export const GROUNDS_DETAIL = 'seaview-grounds-detail';
const diffuser = 'house-trim-lamp';
const glazing = 'estate-lower-glass';

/** Placement shows both closed leaves without reading the viewer's live device state. */
function addPlacementGates(detail: Group): void {
  const gate = createEstateGate();
  gate.position.fromArray(site.runtime.gate.position);
  gate.rotation.y = site.runtime.gate.rotationY;
  const side = createPedestrianLeaf();
  gate.userData.placementKeepOut = true;
  side.userData.placementKeepOut = true;
  detail.add(gate, side);
}

/** Only cloned materials can hold instance-specific light levels or privacy settings. */
function prepareSurface(node: Mesh, furnished: boolean, frost?: Vector2): void {
  if (!(node.material instanceof MeshStandardMaterial)) return;
  if (node.name === diffuser || node.name === glazing) {
    const material = node.name === glazing && furnished ? gardenGlass(false, frost, true) : node.material.clone();
    node.material = material;
    node.castShadow = false;
    if (node.name === diffuser) material.emissiveIntensity = 0;
    else if (!furnished) {
      material.transparent = false;
      material.depthWrite = true;
      material.opacity = 1;
      material.color.set('#405053');
    }
  }
  if (node.name === 'estate-pavilion-walk') {
    // The last stone overlaps the pavilion apron at precisely the slab height.
    node.position.y -= 0.005;
  }
}

/** Assemble an instance of the baked, world-space parcel without rotating the house a second time. */
export function fitEstateGrounds(landscape: Object3D, placement = false, allowInterior = false, frost?: Vector2): Group {
  const detail = new Group();
  detail.name = GROUNDS_DETAIL;
  // The gas builder appends this one device in house-local coordinates.
  const meter = landscape.getObjectByName('gas-fixture-utility-gas-meter');
  if (meter) {
    meter.position.set(...houseWorldPoint(meter.position.toArray()));
    meter.rotation.y += HOUSE_POSE.rotation[1];
  }
  const furnished = !placement && allowInterior;
  for (const node of [...landscape.children]) {
    if (!(node instanceof Mesh) || node.name === 'landscape-Site_Lawn') continue;
    if (!furnished && node.name === 'estate-lower-interior') {
      node.removeFromParent();
      continue;
    }
    if (node.name.startsWith('estate-lower-') || node.name === 'estate-terrace-grille') {
      node.userData.placementKeepOut = true;
    }
    prepareSurface(node, furnished, frost);
    detail.add(node);
  }
  if (placement) addPlacementGates(detail);
  else detail.add(createEstateLighting());
  landscape.add(detail);
  return detail;
}

/** The GLB cache owns its geometry, textures and base materials across landscape and placement. */
export function disposeEstateGrounds(detail: Object3D | undefined): void {
  if (!detail) return;
  for (const name of ['estate-lighting', GATE_DETAIL, PEDESTRIAN_LEAF]) {
    disposeHouseDetail(detail.getObjectByName(name));
  }
  for (const name of [diffuser, glazing]) {
    const node = detail.children.find(child => child.name === name);
    if (node instanceof Mesh && node.material instanceof MeshStandardMaterial) node.material.dispose();
  }
}
