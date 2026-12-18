import { BoxGeometry, Group, MathUtils, Mesh, MeshStandardMaterial, type Object3D } from 'three';
import { getDevice, getRoom, type RoomDefinition } from '../data';
import { readOpeningPosition } from '../openingPosition';
import { readLightAppearance } from '../lightAppearance';
import type { DeviceStates } from '../simulationTypes';
import { gardenSurfaces } from './gardenMaterials';
import { PLAN_WALL_HEIGHT } from './planSection';
import { LOWER_ELEVATION } from './types';

type MovingSurface = { mesh: Mesh; id: string; role: string; amount?: number };
type Lamp = { material: MeshStandardMaterial; id: string };
type Surface = Mesh<BoxGeometry, MeshStandardMaterial>;

// The distant estate already contains this geometry with its original pane and curtain positions.
const facadeOpenings = ['lower-lounge-door', 'lower-kitchen-window', 'lower-kitchen-door', 'lower-bedroom-curtains'];

/** Leave the extra model unloaded on ordinary landscape visits with the original facade. */
export function hasGardenFacadeChanges(states: DeviceStates) {
  return facadeOpenings.some(id => states[id] && states[id].level !== getDevice(id)!.defaultLevel);
}

/** Build just the assigned room's envelope. No adjacent furniture or floor geometry is attached. */
function privateShell(room: RoomDefinition, plan: boolean): Surface[] {
  const [left, right, back, front] = room.bounds!;
  const height = plan ? PLAN_WALL_HEIGHT : 2.7;
  const middle = (back + front) / 2;
  const width = right - left;
  const depth = front - back;
  const parts: Surface[] = [];
  /** Put the interior face on the measured room edge. */
  function block(x: number, y: number, z: number, w: number, h: number, d: number, color = '#e4d9c9') {
    const mesh = new Mesh(new BoxGeometry(w, h, d), new MeshStandardMaterial({ color, roughness: 0.78 }));
    mesh.position.set(x, y, z);
    mesh.receiveShadow = true;
    parts.push(mesh);
  }
  // The bedroom wraps the en suite, leaving a dressing alcove next to the sliding door.
  const suite = room.id === 'lower-bedroom';
  const farSide = suite ? 4.16 : right;
  const step = -2.6;
  block((left + right) / 2, -0.075, middle, width, 0.15, depth, '#b59271');
  block(left - 0.065, height / 2, middle, 0.13, height, depth);
  block((left + right) / 2, height / 2, front + 0.065, width, height, 0.13);
  block((left + farSide) / 2, height / 2, back - 0.065, farSide - left, height, 0.13);
  block(right + 0.065, height / 2, suite ? (step + front) / 2 : middle, 0.13, height, suite ? front - step : depth);
  if (suite) {
    block((right + farSide) / 2, -0.075, (back + step) / 2, farSide - right, 0.15, step - back, '#b59271');
    block(farSide + 0.065, height / 2, (back + step) / 2, 0.13, height, step - back);
    block((right + farSide) / 2, height / 2, step + 0.065, farSide - right, height, 0.13);
  }
  if (!plan) block((left + farSide) / 2, 2.76, middle, farSide - left, 0.12, depth);
  return parts;
}

/** Connect named moving batches to stable device IDs without depending on the selected room. */
function openingId(room: string, role: string): string | undefined {
  if (role.startsWith('curtain-')) return room + '-curtains';
  if (role === 'awning-glass') return room + '-window';
  if (/^(pocket|north-|south-|entry-)/.test(role)) return room + '-door';
}

/** Rotate a panel about a measured hinge while the GLB vertices stay in floor coordinates. */
function pivotPanel(mesh: Mesh, axis: 'y' | 'z', angle: number, x: number, y: number, z: number) {
  mesh.rotation[axis] = angle;
  mesh.position.set(-x, -y, -z).applyQuaternion(mesh.quaternion);
  mesh.position.x += x;
  mesh.position.y += y;
  mesh.position.z += z;
}

/** Each panel travels on its own track. The fixed bedroom picture window never moves. */
function posePanel({ mesh, id, role }: MovingSurface, amount: number, plan: boolean) {
  if (role === 'pocket') {
    const width = getDevice(id)!.dimensions[0];
    mesh.position.x = (id === 'lower-bath-door' ? -1 : 1) * (width - 0.025) * amount;
  } else if (role.startsWith('curtain-')) {
    const anchor = role.endsWith('north') ? -0.195 : -4.665;
    // The original gathered pleats are 390 mm wide at each end of the 4.47 m rail.
    mesh.scale.z = MathUtils.lerp(2.235 / 0.39, 1, amount);
    mesh.position.z = anchor * (1 - mesh.scale.z);
  } else if (role.startsWith('entry-')) {
    pivotPanel(mesh, 'y', -Math.PI * 0.49 * amount, 1.23, 0, -16.12);
  } else if (role === 'awning-glass') {
    pivotPanel(mesh, 'z', -Math.PI * 0.22 * amount, 0.02, plan ? 0.732 : 2.31, 0);
  } else {
    mesh.position.z = (role.startsWith('north-') ? 1 : -1) * amount * 1.03;
    mesh.position.x = 0.047;
  }
}

/** Select the Blender section or full-height surfaces. Keep all overrides local to this instance. */
export function prepareLowerLevel(source: Object3D, plan: boolean, assignedRoom = '') {
  const model = new Group();
  model.name = 'garden-suite';
  model.position.y = plan ? 0 : LOWER_ELEVATION;
  const surfaces = gardenSurfaces(plan);
  const moving: MovingSurface[] = [];
  const lamps: Lamp[] = [];
  const shell = assignedRoom ? privateShell(getRoom(assignedRoom), plan) : [];
  for (const piece of shell) model.add(piece);
  for (const node of source.children) {
    if (!(node instanceof Mesh)) continue;
    const [room, batch] = node.name.split('--');
    if (!batch || (assignedRoom && room !== assignedRoom)) continue;
    if (batch.startsWith(plan ? 'tall-' : 'cut-')) continue;
    const role = batch.replace(/^(tall|cut)-/, '');
    const mesh = node.clone();
    if (node.material instanceof MeshStandardMaterial) {
      mesh.material = surfaces.surface(role, node.material.map) ?? node.material;
    }
    mesh.castShadow = !role.endsWith('glass');
    mesh.receiveShadow = true;
    if (plan && role.startsWith('curtain-')) mesh.scale.y = 0.295;
    const id = openingId(room, role);
    if (id) moving.push({ mesh, id, role });
    if (role === 'bedside' || role === 'vanity') {
      mesh.material = node.material.clone();
      lamps.push({ material: mesh.material, id: room + (role === 'bedside' ? '-bedside' : '-light') });
    }
    model.add(mesh);
  }

  /** Damping always starts at the restored level on the first frame, even on a private view. */
  function animate(states: DeviceStates, delta: number, immediate: boolean) {
    surfaces.updateFilm(states, delta, immediate);
    for (const surface of moving) {
      const state = states[surface.id];
      const target = state ? (readOpeningPosition(state) ?? 0) / 100 : 0;
      if (surface.amount === target) continue;
      const next = immediate || surface.amount === undefined ? target
        : MathUtils.damp(surface.amount, target, 6, Math.min(delta, 0.07));
      surface.amount = Math.abs(next - target) < 0.001 ? target : next;
      posePanel(surface, surface.amount, plan);
    }
  }
  /** Dim original linen shades and bathroom mirror strips with the associated light. */
  function illuminate(states: DeviceStates) {
    for (const { material, id } of lamps) {
      const light = readLightAppearance(getDevice(id)!, states[id] ?? { on: false, level: 0 });
      material.emissive.set(light.colorHex);
      material.emissiveIntensity = light.on ? light.brightness / 75 : 0;
    }
  }
  /** Cached geometry, maps and base finishes belong to the shared loader. */
  function dispose() {
    surfaces.dispose();
    for (const { material } of lamps) material.dispose();
    for (const part of shell) { part.geometry.dispose(); part.material.dispose(); }
  }
  return { model, animate, illuminate, dispose };
}
