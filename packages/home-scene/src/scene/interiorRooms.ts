import { Group, Mesh, MeshStandardMaterial, Vector3, type Object3D } from 'three';
import { getDevice, getRoom, type FloorId } from '../data';
import { readLabLightState } from '../lightAppearance';
import { canViewSceneDevice, type SceneAccess } from '../sceneAccess';
import type { DeviceStates } from '../simulationTypes';
import { disposeHouseDetail } from './houseExterior';
import { guestBaths, guestBedrooms, guestFinish, isGuestRoom, suiteKey, type GuestRoomId } from './guestFinishes';
import { addGuestBed } from './guestBed';
import { addGuestLounge } from './guestLounge';
import { addGuestBath } from './guestBath';
import { addGuestCurtains, guestCeiling } from './guestEnvelope';
import { InteriorBuilder } from './interiorBuilder';
import { interiorBounds } from './interiorBounds';
import { addDiningRoom } from './interiorDining';
import { finishCeiling } from './interiorEnvelope';
import { groundFurniture } from './interiorShade';
import { addKitchen } from './interiorKitchen';
import { addLivingRoom } from './interiorLiving';
import { addPrimarySuite, finishSuiteCeiling } from './primarySuite';
import { addPrimaryDressing } from './primaryDressing';
import { addPrimarySpa } from './primarySpa';
import { finishSuiteMirrors } from './suiteReflections';
import { readDevice, UPPER_ELEVATION } from './types';

export const INTERIOR = 'seaview-interior';
/** Associate each fitted room with exactly its own ceiling circuit. */
function guestZone(id: GuestRoomId, add: (builder: InteriorBuilder) => void) {
  return { id, floor: getRoom(id).floor, room: id, add, light: id + '-light' };
}

const zones = [
  ...guestBedrooms.map((id) => guestZone(id, (b) => {
    addGuestBed(b, id);
    addGuestLounge(b, id);
    addGuestCurtains(b, id);
  })),
  ...guestBaths.map((id) => guestZone(id, (b) => addGuestBath(b, id))),
  { id: 'living', floor: 'ground', room: 'living', add: addLivingRoom, light: 'living-light' },
  { id: 'dining', floor: 'ground', room: 'kitchen', add: addDiningRoom, light: 'dining-light' },
  { id: 'kitchen', floor: 'ground', room: 'kitchen', add: addKitchen, light: 'kitchen-light' },
  { id: 'master', floor: 'upper', room: 'master', add: addPrimarySuite, light: 'master-light' },
  // The gallery between the two rooms has no separate grant. It belongs only to a shared floor layout.
  { id: 'dressing', floor: 'upper', room: null, add: addPrimaryDressing, light: 'master-light' },
  { id: 'spa', floor: 'upper', room: 'bath-5', add: addPrimarySpa, light: 'bath-5-light' },
] as const;
type Zone = typeof zones[number];

/** Filter complete triangles in the old furniture batches without touching adjacent rooms or the source. */
function cutOriginalBatches(model: Object3D, active: readonly Zone[], floor: FloorId, cutaway: boolean) {
  const footprint = active.map(({ id }) => interiorBounds[id]);
  const ceilingFootprint = active.filter(({ id }) => isGuestRoom(id) || id === 'master' || id === 'spa')
    .map(({ id }) => interiorBounds[id]);
  const furniture = floor + '--furniture-';
  model.updateMatrixWorld(true);
  const p = new Vector3();
  model.traverseVisible((node) => {
    if (!(node instanceof Mesh)) return;
    const speaker = /^ground--luxury-device-(graphite|linen|walnut)$/.test(node.name) && active.some(({ id }) => id === 'living');
    const ceiling = cutaway && node.name.startsWith(floor + '--luxury-device-');
    if (!speaker && !ceiling && !node.name.startsWith(furniture) && !(floor === 'ground' && node.name === 'ground--sand')) return;
    const source = node.geometry;
    const positions = source.getAttribute('position');
    const index = source.getIndex();
    const count = index?.count ?? positions.count;
    const inside = new Uint8Array(positions.count);
    for (let i = 0; i < positions.count; i++) {
      p.fromBufferAttribute(positions, i).applyMatrix4(node.matrixWorld);
      // Only remove the old wall speaker inside the bedroom doorway, never the rest of the device batch.
      if (speaker && Math.abs(p.x - 9.82) < 0.083 && Math.abs(p.z + 11.405) < 0.083 && p.y >= 1.199 && p.y <= 1.451) {
        inside[i] = 1;
        continue;
      }
      if (speaker && !ceiling) continue;
      // Only the ceiling shells sit above 2.49 m. Keep the AC, curtain rail and bedside lamps.
      if (ceiling && p.y < 2.49) continue;
      for (const [left, right, back, front] of ceiling ? ceilingFootprint : footprint) {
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

/** Staggered oak meets stone at the spa. Never span the gap into an unassigned room. */
function finishFloor(b: InteriorBuilder, zone: Zone, isolated: boolean) {
  const [left, edge, back, front] = interiorBounds[zone.id];
  const bounds = isolated && zone.room ? getRoom(zone.room).bounds : undefined;
  const right = Math.min(edge, bounds?.[1] ?? edge);
  const end = Math.min(front, bounds?.[3] ?? front);
  const wood = zone.id === 'master' || zone.id === 'dressing' || zone.id.startsWith('bedroom-');
  const tone = isGuestRoom(zone.id) ? guestFinish[zone.id] : undefined;
  const tint = wood ? tone?.floor ?? '#926b50' : tone?.ivory ?? '#b9ab96';
  b.box(wood ? 'parquet' : 'floor', tint, [(left + right) / 2, 0.006, (back + end) / 2], [right - left, 0.012, end - back]);
}

/** Furnish only the authorized rooms of a clone, after any room isolation and before material preparation. */
export function fitInteriors(model: Object3D, cutaway: boolean, isolatedRoom = '', floor: FloorId = 'ground', immersiveRoom = '') {
  const suite = suiteKey(immersiveRoom);
  // A floor plan needs all low furniture. A close-up only needs its own connected suite.
  const active = zones.filter((zone) => {
    if (zone.floor !== floor) return false;
    if (isolatedRoom) return zone.room === isolatedRoom;
    return cutaway || suiteKey(zone.id) === suite;
  });
  if (!active.length || !model.getObjectByName(floor + '--furniture-linen')) return;
  cutOriginalBatches(model, active, floor, cutaway);
  const detail = new Group();
  detail.name = INTERIOR;
  // The complete house uses world elevation. The two plan exports use floor-local coordinates.
  if (floor === 'upper' && !cutaway) detail.position.y = UPPER_ELEVATION;
  for (const zone of active) {
    const builder = new InteriorBuilder(cutaway);
    finishFloor(builder, zone, Boolean(isolatedRoom));
    zone.add(builder);
    const { id } = zone;
    if (isGuestRoom(id)) guestCeiling(builder, id);
    else if (id === 'master' || id === 'spa' || id === 'dressing') finishSuiteCeiling(builder, id);
    else finishCeiling(builder, id);
    const room = builder.build(zone.id);
    groundFurniture(room, zone.id, interiorBounds[zone.id]);
    detail.add(room);
  }
  if (!cutaway && !isolatedRoom) finishSuiteMirrors(detail);
  model.add(detail);
}

/** Match existing power, dimmer and colour, including a neutral unlit layout when permission is absent. */
export function lightInteriors(model: Object3D, access: SceneAccess, states: DeviceStates) {
  const detail = model.getObjectByName(INTERIOR);
  if (!detail) return;
  for (const { id, light: lightId } of zones) {
    const lamp = detail.getObjectByName(id + '-lamp');
    if (!(lamp instanceof Mesh && lamp.material instanceof MeshStandardMaterial)) continue;
    const device = getDevice(lightId);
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
