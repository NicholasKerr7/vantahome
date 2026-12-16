import { getDevice, isPositionDevice } from '../../../packages/home-scene/src/data';
import { applyDeviceSetting, toggleDeviceState } from '../../../packages/home-scene/src/deviceControlActions';
import { assessEnergySupplyImpact } from '../../../packages/home-scene/src/energySupplyReview';
import {
  diffSimulationSnapshots, mergeSimulationChanges, type SimulationSnapshot,
} from '../../../packages/home-scene/src/simulationBridgeProtocol';
import { canManageRoutines, type Routine } from '../../store/routines';
import { routineSimulationScope, routineTargetIds } from '../../store/routineSimulationScope';
import type { FlowAction, HomeState } from '../../store/useHomeStore';
import { modelSimulationScope, resolveModelSceneAccess } from '../three-d-home/modelSceneAccess';
import { simulationPersistence, type SimulationPersistence } from '../three-d-home/simulationPersistence';
import { equalSimulationDeviceState } from '../three-d-home/simulationStateEquality';
import { supportsSimulationRoutineAction } from './simulationRoutineCapabilities';

type DeviceAction = Extract<FlowAction, { deviceId: string }>;

/** Keep a run on its original transport and device identities across delays and asynchronous saves. */
export function routineExecutionKey(state: HomeState, routine: Routine, snapshot: SimulationSnapshot | null): string | null {
  const route = routineSimulationScope(state, routine);
  if (route === 'ordinary') return route;
  if (route === 'blocked' || !snapshot || state.authTaskBlockingHome || !canManageRoutines(state)) return null;
  const targets = routineTargetIds(state, routine);
  if (!targets) return null;
  const bindings = [];
  for (const id of targets) {
    const device = state.devices.find((item) => item.id === id);
    if (!device?.simulationOnly || !device.modelDeviceId || !snapshot.deviceStates[device.modelDeviceId]) return null;
    bindings.push([id, device.modelDeviceId, device.roomId, device.kind, device.modelRevision]);
  }
  return JSON.stringify(bindings);
}

/** Apply explicit targets to the canonical 3D state, preserving settings, holds and unrelated devices. */
function applyRoutineAction(snapshot: SimulationSnapshot, state: HomeState, action: DeviceAction): SimulationSnapshot {
  const device = state.devices.find((item) => item.id === action.deviceId);
  const id = device?.modelDeviceId;
  const definition = id && getDevice(id);
  const allowed = new Set(resolveModelSceneAccess(state).controllableDeviceIds);
  if (!device?.simulationOnly || !id || !definition || definition.kind !== device.kind || !allowed.has(id)
    || !supportsSimulationRoutineAction(device, action) || !snapshot.deviceStates[id]) {
    throw new Error('This simulated routine device is no longer available.');
  }
  const previous = snapshot.deviceStates[id];
  const on = action.type === 'toggle' ? action.on : action.type === 'set-brightness' ? action.brightness > 0 : true;
  let target = previous;
  if (isPositionDevice(definition)) {
    target = applyDeviceSetting(id, previous, 'openPercent', on ? 100 : 0);
  } else if (on !== previous.on) {
    target = toggleDeviceState(id, previous);
  }
  if (action.type === 'set-brightness') {
    target = applyDeviceSetting(id, target, 'brightness', action.brightness);
  } else if (action.type === 'set-ac') {
    target = applyDeviceSetting(id, target, 'tempC', action.tempC);
    target = applyDeviceSetting(id, target, 'mode', action.mode);
  }
  if (target === previous) return snapshot;
  const next = mergeSimulationChanges(snapshot, { deviceStates: { [id]: target } });
  // A safety hold can override a requested action. Do not issue a dependent success notification.
  if (!equalSimulationDeviceState(next.deviceStates[id], target)) {
    throw new Error('The simulation is holding this device in its current state.');
  }
  const changes = diffSimulationSnapshots(snapshot, next);
  if (Object.keys(changes.deviceStates ?? {}).some((key) => !allowed.has(key)) || assessEnergySupplyImpact(snapshot, next)) {
    throw new Error('This simulated change requires additional controls or a power review.');
  }
  return next;
}

/** Observe the existing signed-in simulation without opening a renderer or creating another clock. */
export function createRoutineSimulation(initial: HomeState, persistence: SimulationPersistence = simulationPersistence) {
  const scope = modelSimulationScope(initial, false);
  let snapshot: SimulationSnapshot | null = null;

  /** Use the first restored state as a baseline. Only subsequent accepted changes can fire a trigger. */
  function subscribe(onChange: (before: SimulationSnapshot, after: SimulationSnapshot) => void, onReady: () => void, onPause: () => void) {
    if (!initial.accountUserId || !canManageRoutines(initial)) return () => undefined;
    let ready = false;
    const stopStatus = persistence.subscribe(scope, (status) => {
      ready = ['saved', 'saving', 'shared', 'syncing'].includes(status);
      if (!ready) {
        if (snapshot) onPause();
        snapshot = null;
      } else if (!snapshot) {
        snapshot = persistence.getSnapshot(scope);
        if (snapshot) onReady();
      }
    });
    const stopState = persistence.subscribeState(scope, (next) => {
      if (!ready || next === snapshot) return;
      const before = snapshot;
      snapshot = next;
      if (!before) onReady();
      else if (before.deviceStates !== next.deviceStates) onChange(before, next);
    });
    return () => { stopState(); stopStatus(); snapshot = null; };
  }

  /** A cancelled, edited or revoked run cannot commit a pending operation after hydration. */
  async function apply(action: DeviceAction, readCurrent: () => HomeState | null): Promise<void> {
    await persistence.update(scope, (previous) => {
      const current = readCurrent();
      if (!current) throw new Error('The simulated routine is no longer active.');
      return applyRoutineAction(previous, current, action);
    });
    await persistence.awaitSaved(scope);
  }

  return { subscribe, apply, get snapshot() { return snapshot; } };
}
