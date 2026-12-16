import { isMonitor } from '../../../packages/home-scene/src/deviceCapabilities';
import type { RoutineDraft } from '../../store/routineModel';
import type { Device, Scene } from '../../store/useHomeStore';
import { supportsSimulationRoutinePower } from './simulationRoutineCapabilities';

export type DeviceRoutinePreset = 'daily' | 'active' | 'inactive' | 'morning' | 'evening';

/** Use the simulator's binary state for both commands and triggers, never an inferred sensor reading. */
export function isRoutineOpening(device?: Device) {
  return !!device && ['blinds', 'door', 'garage', 'gate', 'window'].includes(device.kind);
}

/** Find both direct references and devices reached through a visible scene. */
export function routineIncludesDevice(routine: RoutineDraft, deviceId: string, scenes: readonly Scene[]) {
  return [...routine.triggers, ...routine.conditions, ...routine.actions].some((step) => {
    if ('deviceId' in step) return step.deviceId === deviceId;
    return 'sceneId' in step && scenes.some((scene) =>
      scene.id === step.sceneId && scene.actions.some((action) => action.deviceId === deviceId));
  });
}

/** Sensitive devices can report activity, but cannot be scheduled to operate unattended. */
export function deviceRoutineOptions(device: Device): DeviceRoutinePreset[] {
  if (isMonitor(device.kind)) return ['morning', 'evening'];
  return supportsSimulationRoutinePower(device) ? ['daily', 'inactive'] : ['active', 'inactive'];
}

/** Return an editable draft. Nothing is scheduled or sent by opening a suggestion. */
export function deviceRoutinePreset(device: Device, preset = deviceRoutineOptions(device)[0]): RoutineDraft {
  const deviceId = device.id;
  const opening = isRoutineOpening(device);
  if (preset === 'morning' || preset === 'evening') {
    return {
      name: `${preset === 'morning' ? 'Morning' : 'Evening'} check · ${device.name}`.slice(0, 100),
      enabled: true,
      triggers: [{ type: 'time', hour: preset === 'morning' ? 8 : 20, minute: 0 }],
      conditions: [{ type: 'device', deviceId, state: 'on' }],
      actions: [{ type: 'notify', message: `Check ${device.name} in VantaHome.` }],
    };
  }
  if (preset === 'daily' && supportsSimulationRoutinePower(device)) {
    const light = device.kind === 'light';
    const climate = device.kind === 'ac';
    const title = light ? 'Evening glow' : climate ? 'Evening cool' : opening ? 'Night close' : 'Night off';
    return {
      name: `${title} · ${device.name}`.slice(0, 100), enabled: true, conditions: [],
      triggers: [{ type: 'time', hour: light || climate ? 19 : 22, minute: 0 }],
      actions: [light ? { type: 'set-brightness', deviceId, brightness: 30 }
        : climate ? { type: 'set-ac', deviceId, mode: 'cold', tempC: 23 }
        : { type: 'toggle', deviceId, on: false }],
    };
  }
  const active = preset !== 'inactive';
  const status = opening ? (active ? 'open' : 'closed') : (active ? 'on' : 'off');
  return {
    name: `${device.name} · ${status} alert`.slice(0, 100), enabled: true, conditions: [],
    triggers: [{ type: 'device', deviceId, state: active ? 'on' : 'off' }],
    actions: [{ type: 'notify', message: `${device.name} is ${status}.` }],
  };
}
