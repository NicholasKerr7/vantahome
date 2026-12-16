import { selectRoutineDeviceBindings } from '../features/three-d-home/deviceRoutineBinding';
import { supportsSimulationRoutineAction, supportsSimulationRoutinePower } from '../features/routines/simulationRoutineCapabilities';
import type { HomeState } from './useHomeStore';
import type { RoutineDraft } from './routineModel';

type ExecutionScope = 'simulation' | 'ordinary' | 'blocked';

/** Include every nested scene target, including scenes used only as triggers. */
export function routineTargetIds(state: HomeState, routine: RoutineDraft): Set<string> | null {
  const targets = new Set<string>();
  for (const step of [...routine.triggers, ...routine.conditions, ...routine.actions]) {
    if ('deviceId' in step) targets.add(step.deviceId);
    if ('sceneId' in step) {
      const scene = state.scenes.find((candidate) => candidate.id === step.sceneId);
      if (!Array.isArray(scene?.actions) || !scene.actions.length) return null;
      for (const action of scene.actions) {
        if (!action?.deviceId) return null;
        targets.add(action.deviceId);
      }
    }
  }
  return targets;
}

/**
 * Classify all direct and indirect references before a signed-in routine is saved or run.
 * A routine saved for the simulator must never become a hardware command after a catalog refresh.
 */
export function routineSimulationScope(
  state: HomeState,
  routine: RoutineDraft & { simulationOnly?: true },
): ExecutionScope {
  const signedIn = Boolean(state.accountUserId || state.accountHomeId || state.authenticatedUserId || state.activeHomeId);
  if (!signedIn) return routine.simulationOnly ? 'blocked' : 'ordinary';

  const devices = new Map(state.devices.map((device) => [device.id, device]));
  const targets = routineTargetIds(state, routine);
  if (!targets) return 'blocked';
  const referenced = [...targets].map((id) => devices.get(id));
  if (referenced.some((device) => !device)) return 'blocked';
  if (!routine.simulationOnly && !referenced.some((device) => device?.simulationOnly)) return 'ordinary';
  const bindings = selectRoutineDeviceBindings(state);
  for (const device of referenced) {
    if (!device?.simulationOnly || !device.modelDeviceId || bindings[device.modelDeviceId] !== device.id) return 'blocked';
  }

  for (const action of routine.actions) {
    if ('deviceId' in action) {
      const device = devices.get(action.deviceId);
      if (!device || !supportsSimulationRoutineAction(device, action)) return 'blocked';
    }
    if (action.type === 'run-scene') {
      const scene = state.scenes.find((candidate) => candidate.id === action.sceneId);
      // Scheduled scenes still pass through the normal per-setting validator when run.
      if (!scene || scene.actions.some((step) => {
        const device = devices.get(step.deviceId);
        return !device || !supportsSimulationRoutinePower(device);
      })) return 'blocked';
    }
  }
  return 'simulation';
}
