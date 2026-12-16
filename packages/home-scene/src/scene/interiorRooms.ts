import { addFamilyLounge } from './familyLounge';
import { addFitnessStudio } from './fitnessStudio';
import { addLaundryAtelier } from './laundryAtelier';
import { addLaundryLoads } from './laundryDrums';
import { interiorGroup, isFittedRoom, type FittedRoom } from './roomViews';
import { finishRoomEnvelope } from './roomEnvelope';
import { Group, Mesh, MeshStandardMaterial, Vector3, type Box3, type Object3D } from 'three';
import { getDevice, getRoom, type FloorId } from '../data';
import { readLightAppearance } from '../lightAppearance';
import { canViewSceneDevice, type SceneAccess } from '../sceneAccess';
import type { DeviceStates } from '../simulationTypes';
import { disposeHouseDetail } from './houseExterior';
import { guestBaths, guestBedrooms, guestFinish, isGuestRoom, type GuestRoomId } from './guestFinishes';
import { addGuestBed } from './guestBed';
import { addGuestLounge } from './guestLounge';
import { addGuestBath } from './guestBath';
import { addBedroomCurtains } from './bedroomCurtains';
import { addGuestCurtains, guestCeiling } from './guestEnvelope';
import { InteriorBuilder } from './interiorBuilder';
import { interiorBounds } from './interiorBounds';
import { addDiningRoom } from './interiorDining';
import { finishCeiling } from './interiorEnvelope';
import { groundFurniture } from './interiorShade';
import { addKitchen } from './interiorKitchen';
import { addLivingRoom } from './interiorLiving';
import { planHardwareBounds } from './planHardware';
import { addPrimarySuite, finishSuiteCeiling } from './primarySuite';
import { addPrimaryDressing } from './primaryDressing';
import { addPrimarySpa } from './primarySpa';
import { closetFootprints, fitGroundStorage } from './groundStorage';
import { fitUpperStorage, upperStorageFootprint } from './upperStorage';
import { SHARED_SPACES } from './sharedSpaces';
import { finishSuiteMirrors } from './suiteReflections';
import { readDevice, UPPER_ELEVATION } from './types';

export const INTERIOR = 'seaview-interior';
/** Associate each fitted room with exactly its own ceiling circuit. */
function fittedZone(id: GuestRoomId | FittedRoom, add: (builder: InteriorBuilder) => void) {
  return { id, floor: getRoom(id).floor, room: id, add, light: id + '-light' };
}

const zones = [
  fittedZone('family', addFamilyLounge),
  fittedZone('gym', addFitnessStudio),
  fittedZone('laundry', addLaundryAtelier),
  ...guestBedrooms.map((id) => fittedZone(id, (b) => {
    addGuestBed(b, id);
    addGuestLounge(b, id);
    addGuestCurtains(b, id);
  })),
  ...guestBaths.map((id) => fittedZone(id, (b) => addGuestBath(b, id))),
  { id: 'living', floor: 'ground', room: 'living', add: addLivingRoom, light: 'living-light' },
  { id: 'dining', floor: 'ground', room: 'kitchen', add: addDiningRoom, light: 'dining-light' },
  { id: 'kitchen', floor: 'ground', room: 'kitchen', add: addKitchen, light: 'kitchen-light' },
  { id: 'master', floor: 'upper', room: 'master', add: addPrimarySuite, light: 'master-light' },
  // The gallery between the two rooms has no separate grant. It belongs only to a shared floor layout.
  { id: 'dressing', floor: 'upper', room: null, add: addPrimaryDressing, light: 'master-light' },
  { id: 'spa', floor: 'upper', room: 'bath-5', add: addPrimarySpa, light: 'bath-5-light' },
] as const;
type Zone = typeof zones[number];

/** The guest wardrobe and landing cupboard are visible from either side of the upstairs passage. */
function showsUpperStorage(floor: FloorId, rooms?: ReadonlySet<string>) {
  return floor === 'upper' && (rooms?.has('bedroom-5') || rooms?.has('family'));
}

/** Filter complete triangles in the old furniture batches without touching adjacent rooms or the source. */
function cutOriginalBatches(model: Object3D, active: readonly Zone[], floor: FloorId, cutaway: boolean, sharedRooms?: ReadonlySet<string>) {
  const footprint: (readonly [number, number, number, number])[] = active.map(({ id }) => interiorBounds[id]);
  // Retire a baked cabinet only when its replacement is present, never widen a private room.
  if (floor === 'ground' && sharedRooms) {
    for (const [id, bounds] of Object.entries(closetFootprints)) {
      if (sharedRooms.has(id)) footprint.push(bounds);
    }
  }
  if (showsUpperStorage(floor, sharedRooms)) footprint.push(upperStorageFootprint);
  const ceilingFootprint = active.filter(({ id }) => isGuestRoom(id) || isFittedRoom(id) || id === 'master' || id === 'spa')
    .map(({ id }) => interiorBounds[id]);
  const wallHardware = cutaway ? planHardwareBounds(new Set(active.map(({ room }) => room))) : [];
  const replaceStack = active.some(({ id }) => id === 'laundry');
  const replaceMat = active.some(({ id }) => id === 'gym');
  const matHeight = (cutaway ? 0 : UPPER_ELEVATION) + 0.03;
  const replaceSpeaker = active.some(({ id }) => id === 'living');
  const furniture = floor + '--furniture-';
  model.updateMatrixWorld(true);
  const p = new Vector3();
  // Reuse one predicate while scanning each batch’s transformed vertices.
  const withinHardware = (bounds: Box3) => bounds.containsPoint(p);
  model.traverseVisible((node) => {
    if (!(node instanceof Mesh)) return;
    // These six components are separate from the original appliance cabinet batches.
    if (replaceStack && /^(washer|dryer)-(door-ring|door-window|drum)$/.test(node.name)) {
      node.visible = false;
      node.layers.disableAll();
      return;
    }
    const mat = replaceMat && node.name === 'upper--sage';
    const speaker = replaceSpeaker && /^ground--luxury-device-(graphite|linen|walnut)$/.test(node.name);
    const planDevice = cutaway && node.name.startsWith(floor + '--luxury-device-');
    if (!mat && !speaker && !planDevice && !node.name.startsWith(furniture) && !(floor === 'ground' && node.name === 'ground--sand')) return;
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
      if (speaker && !planDevice) continue;
      if (mat) {
        if (p.x > 10.79 && p.x < 11.81 && p.z > -4.045 && p.z < -2.475 && p.y < matHeight) inside[i] = 1;
        continue;
      }
      // Wall hardware sits below the ceiling fixtures but above the walls in a plan.
      if (planDevice && wallHardware.some(withinHardware)) {
        inside[i] = 1;
        continue;
      }
      // The fan downrods reach below the ceiling shells. Keep unrelated low fixtures intact.
      if (planDevice && p.y < 2.49) {
        if (floor !== 'upper' || p.y < 2.28) continue;
        if (Math.hypot(p.x - 10.85, p.z + 9.15) > 0.16 && Math.hypot(p.x - 12.5, p.z + 5.5) > 0.16) continue;
      }
      for (const [left, right, back, front] of planDevice ? ceilingFootprint : footprint) {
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

const fittedTints: Record<FittedRoom, string> = { family: '#9d7659', gym: '#be996b', laundry: '#c8bcab' };

/** Staggered oak meets stone at wet areas. Never span the gap into an unassigned room. */
function finishFloor(b: InteriorBuilder, zone: Zone, isolated: boolean) {
  const [left, edge, back, front] = interiorBounds[zone.id];
  const bounds = isolated && zone.room ? getRoom(zone.room).bounds : undefined;
  const right = Math.min(edge, bounds?.[1] ?? edge);
  const end = Math.min(front, bounds?.[3] ?? front);
  const wood = zone.id === 'family' || zone.id === 'gym' || zone.id === 'master' || zone.id === 'dressing' || zone.id.startsWith('bedroom-');
  const tone = isGuestRoom(zone.id) ? guestFinish[zone.id] : undefined;
  const base = wood ? tone?.floor ?? '#926b50' : tone?.ivory ?? '#b9ab96';
  const tint = isFittedRoom(zone.id) ? fittedTints[zone.id] : base;
  b.box(wood ? 'parquet' : 'floor', tint, [(left + right) / 2, 0.006, (back + end) / 2], [right - left, 0.012, end - back]);
}

/** Furnish only the authorized rooms of a clone, after any room isolation and before material preparation. */
export function fitInteriors(model: Object3D, cutaway: boolean, isolatedRoom = '', floor: FloorId = 'ground', immersiveRoom = '', stairOpen = false) {
  const group = interiorGroup(immersiveRoom);
  // A floor plan needs all low furniture. A close-up only needs its own connected suite.
  const active = zones.filter((zone) => {
    if (zone.floor !== floor) return false;
    if (isolatedRoom) return zone.room === isolatedRoom;
    // The stack is framed from the open kitchen passage in a full-home tour.
    return cutaway || interiorGroup(zone.id) === group || (group === 'laundry' && zone.id === 'kitchen');
  });
  if (!active.length || !model.getObjectByName(floor + '--furniture-linen')) return;
  const sharedRooms = isolatedRoom ? undefined : new Set(active.map(zone => zone.id));
  cutOriginalBatches(model, active, floor, cutaway, sharedRooms);
  // The return flight looks directly into the exercise room above the dining area.
  if (stairOpen && !cutaway && !isolatedRoom && floor === 'ground') {
    const outlook = zones.filter((zone) => zone.id === 'gym');
    cutOriginalBatches(model, outlook, 'upper', false);
    active.push(...outlook);
  }
  const detail = new Group();
  detail.name = INTERIOR;
  if (sharedRooms && floor === 'ground') detail.add(fitGroundStorage(model, cutaway, sharedRooms));
  if (showsUpperStorage(floor, sharedRooms)) detail.add(fitUpperStorage(cutaway));
  // The complete house uses world elevation. The two plan exports use floor-local coordinates.
  if (floor === 'upper' && !cutaway) detail.position.y = UPPER_ELEVATION;
  for (const zone of active) {
    const builder = new InteriorBuilder(cutaway);
    finishFloor(builder, zone, Boolean(isolatedRoom));
    zone.add(builder);
    const { id } = zone;
    if (isGuestRoom(id)) guestCeiling(builder, id);
    else if (isFittedRoom(id)) finishRoomEnvelope(builder, id);
    else if (id === 'master' || id === 'spa' || id === 'dressing') finishSuiteCeiling(builder, id);
    else finishCeiling(builder, id);
    const room = builder.build(zone.id);
    addBedroomCurtains(room, zone.id, cutaway);
    if (zone.floor !== floor) room.position.y = UPPER_ELEVATION;
    if (id === 'laundry') addLaundryLoads(room, cutaway);
    groundFurniture(room, zone.id, interiorBounds[zone.id]);
    detail.add(room);
  }
  if (!cutaway && !isolatedRoom) finishSuiteMirrors(detail);
  model.add(detail);
}

// Each luminous insert follows one existing circuit, including its permission and off state.
const circuits = [
  ...zones,
  { id: 'grand-stair', light: 'living-light' },
  { id: 'ground-hall', light: 'living-light' },
  { id: 'upper-hall', light: 'family-light' },
  { id: 'loggia', light: 'grounds-light' },
  { id: 'arrival', light: 'grounds-light' },
  { id: 'terrace', light: 'grounds-light' },
];

/** Match existing power, dimmer and colour, including a neutral unlit layout when permission is absent. */
export function lightInteriors(model: Object3D, access: SceneAccess, states: DeviceStates) {
  const rooms = model.getObjectByName(INTERIOR);
  const shared = model.getObjectByName(SHARED_SPACES);
  for (const { id, light: lightId } of circuits) {
    const lamp = rooms?.getObjectByName(id + '-lamp') ?? shared?.getObjectByName(id + '-lamp');
    if (!(lamp instanceof Mesh && lamp.material instanceof MeshStandardMaterial)) continue;
    const device = getDevice(lightId);
    const light = device && canViewSceneDevice(access, device.id)
      ? readLightAppearance(device, readDevice(states, device.id)) : undefined;
    lamp.material.emissive.set(light?.colorHex ?? '#000000');
    lamp.material.emissiveIntensity = light?.on ? light.brightness * 0.036 : 0;
  }
}

/** Release just the generated room surfaces and the cut indices owned by this presentation. */
export function disposeInteriors(model: Object3D) {
  const detail = model.getObjectByName(INTERIOR);
  const shared = model.getObjectByName(SHARED_SPACES);
  // A shell-only view can also own a cut railing batch without loading any room furniture.
  disposeHouseDetail(detail);
  disposeHouseDetail(shared);
  model.traverse((node) => {
    if (node instanceof Mesh && node.userData.interiorCut) node.geometry.dispose();
  });
}
