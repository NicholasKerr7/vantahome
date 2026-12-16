import type { Group, Object3D } from 'three';
import { getDevice } from '../data';
import { readLaundryActivity, type LaundryKind } from '../laundryActivity';
import { canViewSceneDevice, type SceneAccess } from '../sceneAccess';
import type { DeviceStates } from '../simulationTypes';
import { InteriorBuilder } from './interiorBuilder';
import { PLAN_STACK, planMachineCentre } from './planSection';

const machines = ['washer', 'dryer'] as const;
interface Load { kind: LaundryKind; id: string; rotor: Object3D }

/** Fit a shallow, balanced bundle of contrasting linens between each drum and its tinted door. */
export function addLaundryLoads(room: Group, cutaway: boolean) {
  for (const kind of machines) {
    const device = getDevice('laundry-' + kind);
    if (!device) continue;
    const [x, y, z] = device.position;
    const b = new InteriorBuilder(false);
    const colors = kind === 'washer' ? ['#69968d', '#e2d6bf', '#345764'] : ['#c99e74', '#788d90', '#eee3cc'];
    // Offset the cloth folds and overlap them to avoid the appearance of rigid fan blades.
    b.oval('fabric', colors[2], [-0.012, -0.04, -0.006], [0.289, 0.213, 0.023], [0, 0, -0.21]);
    b.oval('fabric', colors[0], [-0.057, -0.013, 0.003], [0.216, 0.117, 0.021], [0, 0, -0.68]);
    b.oval('fabric', colors[1], [0.065, -0.039, 0.005], [0.188, 0.123, 0.019], [0, 0, 0.69]);
    b.oval('fabric', colors[2], [0.018, -0.096, 0.013], [0.207, 0.079, 0.012], [0, 0, 0.28]);
    b.oval('fabric', colors[0], [-0.068, -0.058, 0.011], [0.161, 0.034, 0.012], [0, 0, -0.5]);
    const load = b.build(device.id + '-load');
    if (cutaway) {
      load.position.set(x + PLAN_STACK.drumX, planMachineCentre(device.id), z + 0.39);
      load.scale.set(PLAN_STACK.drumScale, PLAN_STACK.drumScale, 1);
    } else {
      load.position.set(x, y + 0.4, z + 0.39);
    }
    room.add(load);
  }
}

/** Resolve once per presentation. Unshared machines never respond to a hidden cycle. */
export function laundryLoads(model: Object3D, access: SceneAccess): Load[] {
  const room = model.getObjectByName('laundry');
  if (!room) return [];
  const loads: Load[] = [];
  for (const kind of machines) {
    const id = 'laundry-' + kind;
    const rotor = room.getObjectByName(id + '-load');
    if (rotor && canViewSceneDevice(access, id)) loads.push({ kind, id, rotor });
  }
  return loads;
}

/** Turn about each front-facing spindle. Clamp long frames on resume and freeze paused loads in place. */
export function turnLaundryLoads(loads: Load[], states: DeviceStates, delta: number) {
  for (const { kind, id, rotor } of loads) {
    const state = states[id];
    if (!state || readLaundryActivity(kind, state) !== 'running') continue;
    const level = Number.isFinite(state.level) ? Math.min(100, Math.max(0, state.level)) : 0;
    const speed = kind === 'dryer' ? 2.05 : 2.8 + level * 0.028;
    rotor.rotation.z += Math.min(delta, 0.065) * speed;
  }
}
