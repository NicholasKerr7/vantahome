import { useCallback } from 'react';
import { runtimePolicy } from '../../config/runtimeMode';
import { AppFeedback } from '../../services/appFeedback';
import { useHomeStore, type HomeState } from '../../store/useHomeStore';
import { homeEditorScope } from '../home-shell/homeEditorScope';
import { resolveRoutineDeviceId } from './deviceRoutineBinding';

export type RoutineTarget = {
  modelId: string;
  deviceId: string;
  roomId: string;
  scope: string;
};

/** Recheck the selected device independently of the renderer, including on delayed saves. */
export function currentRoutineTarget(state: HomeState, target: RoutineTarget): boolean {
  return target.scope === homeEditorScope(state)
    && resolveRoutineDeviceId(state, target.modelId, runtimePolicy.mode) === target.deviceId
    && state.devices.some((device) => device.id === target.deviceId && device.roomId === target.roomId);
}

/** Bind a renderer request to the current household without accepting a client-supplied registry ID. */
export function useDeviceRoutines(onOpen: (target: RoutineTarget) => void) {
  const scope = useHomeStore(homeEditorScope);
  return useCallback((modelId: string) => {
    const state = useHomeStore.getState();
    if (homeEditorScope(state) !== scope) return;
    const id = resolveRoutineDeviceId(state, modelId, runtimePolicy.mode);
    const device = id && state.devices.find((item) => item.id === id);
    if (!device) {
      AppFeedback.alert('Routines unavailable', 'Reopen the device to check its current access and simulation connection.');
      return;
    }
    onOpen({ modelId, deviceId: device.id, roomId: device.roomId, scope });
  }, [onOpen, scope]);
}
