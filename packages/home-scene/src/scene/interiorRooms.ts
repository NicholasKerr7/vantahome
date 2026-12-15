import { Group, Mesh, MeshStandardMaterial, Vector3, type Object3D } from 'three';
import { getDevice, getRoom } from '../data';
import { readLabLightState } from '../lightAppearance';
import { canViewSceneDevice, type SceneAccess } from '../sceneAccess';
import type { DeviceStates } from '../simulationTypes';
import { disposeHouseDetail } from './houseExterior';
import { InteriorBuilder } from './interiorBuilder';
import { interiorBounds } from './interiorBounds';
import { addDiningRoom } from './interiorDining';
import { finishCeiling } from './interiorEnvelope';
import { groundFurniture } from './interiorShade';
import { addKitchen } from './interiorKitchen';
import { addLivingRoom } from './interiorLiving';
import { readDevice } from './types';

export const INTERIOR = 'seaview-interior';
const zones = [
  { id: 'living', room: 'living', add: addLivingRoom, rect: interiorBounds.living },
  { id: 'dining', room: 'kitchen', add: addDiningRoom, rect: interiorBounds.dining },
  { id: 'kitchen', room: 'kitchen', add: addKitchen, rect: interiorBounds.kitchen },
] as const;
type Zone = typeof zones[number];

/** Filter only the connected furniture inside a room. The kitchen's bounding rectangle includes a bedroom. */
function removeOldFurniture(model: Object3D, active: readonly Zone[]) {
  model.updateMatrixWorld(true);
  const p = new Vector3();
  model.traverseVisible((node) => {
    if (!(node instanceof Mesh)) return;
    const speaker = /^ground--luxury-device-(graphite|linen|walnut)$/.test(node.name) && active.some(({ id }) => id === 'living');
    if (!speaker && !node.name.startsWith('ground--furniture-') && node.name !== 'ground--sand') return;
    const source = node.geometry;
    const positions = source.getAttribute('position');
    const index = source.getIndex();
    const count = index?.count ?? positions.count;
    const inside = new Uint8Array(positions.count);
    for (let i = 0; i < positions.count; i++) {
      p.fromBufferAttribute(positions, i).applyMatrix4(node.matrixWorld);
      // Only remove the old wall speaker inside the bedroom doorway, never the rest of the device batch.
      if (speaker) {
        inside[i] = Number(Math.abs(p.x - 9.82) < 0.083 && Math.abs(p.z + 11.405) < 0.083 && p.y >= 1.199 && p.y <= 1.451);
        continue;
      }
      for (const { rect: [left, right, back, front] } of active) {
        if (p.x >= left && p.x <= right && p.z >= back && p.z <= front) inside[i] = 1;
      }
    }
    const keep: number[] = [];
    for (let i = 0; i < count; i += 3) {
      const a = index?.getX(i) ?? i, b = index?.getX(i + 1) ?? i + 1, c = index?.getX(i + 2) ?? i + 2;
      if (!(inside[a] && inside[b] && inside[c])) keep.push(a, b, c);
    }
    if (keep.length === count) return;
    if (!keep.length) {
      node.visible = false;
      node.layers.disableAll();
      return;
    }
    // Isolated rooms already own an extracted geometry. Full-floor copies still share the loader cache.
    if (!node.userData.privateRoomGeometry) {
      node.geometry = source.clone();
      node.userData.interiorCut = true;
    }
    node.geometry.setIndex(keep);
    node.geometry.clearGroups();
  });
}

/** One continuous stone grid crosses the open living and dining rooms, ending at the terrace. */
function finishFloor(b: InteriorBuilder, zone: Zone, isolated: boolean) {
  const [left, edge, back, front] = zone.rect;
  const right = isolated ? Math.min(edge, getRoom(zone.room).bounds![1]) : edge;
  const end = isolated ? Math.min(front, getRoom(zone.room).bounds![3]) : front;
  b.box('floor', '#b9ab96', [(left + right) / 2, 0.006, (back + end) / 2], [right - left, 0.012, end - back]);
}

/** Furnish only the authorized rooms of a clone, after any room isolation and before material preparation. */
export function fitInteriors(model: Object3D, cutaway: boolean, isolatedRoom = '') {
  const active = zones.filter(({ room }) => !isolatedRoom || room === isolatedRoom);
  if (!active.length || !model.getObjectByName('ground--furniture-linen')) return;
  removeOldFurniture(model, active);
  const detail = new Group();
  detail.name = INTERIOR;
  for (const zone of active) {
    const builder = new InteriorBuilder(cutaway);
    finishFloor(builder, zone, Boolean(isolatedRoom));
    zone.add(builder);
    finishCeiling(builder, zone.id);
    const room = builder.build(zone.id);
    groundFurniture(room, zone.id, zone.rect);
    detail.add(room);
  }
  model.add(detail);
}

/** Match existing power, dimmer and colour, including a neutral unlit layout when permission is absent. */
export function lightInteriors(model: Object3D, access: SceneAccess, states: DeviceStates) {
  const detail = model.getObjectByName(INTERIOR);
  if (!detail) return;
  for (const { id } of zones) {
    const lamp = detail.getObjectByName(id + '-lamp');
    if (!(lamp instanceof Mesh && lamp.material instanceof MeshStandardMaterial)) continue;
    const device = getDevice(id + '-light');
    const light = device && canViewSceneDevice(access, device.id)
      ? readLabLightState(device, readDevice(states, device.id)) : undefined;
    lamp.material.emissive.set(light?.colorHex ?? '#000000');
    lamp.material.emissiveIntensity = light?.on ? light.brightness * 0.036 : 0;
  }
}

/** Release just the generated room surfaces and the cut indices owned by this presentation. */
export function disposeInteriors(model: Object3D) {
  const detail = model.getObjectByName(INTERIOR);
  if (!detail) return;
  disposeHouseDetail(detail);
  model.traverse((node) => {
    if (node instanceof Mesh && node.userData.interiorCut) node.geometry.dispose();
  });
}
