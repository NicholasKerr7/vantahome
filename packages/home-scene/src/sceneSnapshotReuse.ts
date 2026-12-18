import { shallow } from 'zustand/vanilla/shallow';
import type { SceneAccess } from './sceneAccess';
import type { DeviceStates } from './simulationTypes';

/** Preserve ordering and distinguish omitted grants from explicit empty lists. */
export function sameList<T>(previous?: readonly T[], next?: readonly T[]): boolean {
  return previous === next || (previous !== undefined && next !== undefined
    && previous.length === next.length && previous.every((value, index) => value === next[index]));
}

/** Compare every validated capability before sharing any of the previous presentation. */
export function sameSceneAccess(previous: SceneAccess, next: SceneAccess): boolean {
  return previous === next || (previous.fullHome === next.fullHome
    && previous.propertyOverview === next.propertyOverview && previous.interiorLayout === next.interiorLayout
    && sameList(previous.roomIds, next.roomIds) && sameList(previous.deviceIds, next.deviceIds)
    && sameList(previous.controllableDeviceIds, next.controllableDeviceIds)
    && sameList(previous.editableDeviceIds, next.editableDeviceIds)
    && sameList(previous.routineDeviceIds, next.routineDeviceIds));
}

/** Incoming bridge values are fresh objects. Copy only changed readings after pending edits are rebased. */
export function shareDeviceStates(previous: DeviceStates, next: DeviceStates): DeviceStates {
  if (previous === next) return previous;
  const ids = Object.keys(next);
  if (ids.length !== Object.keys(previous).length) return next;
  let result = previous;
  for (const id of ids) {
    const before = previous[id];
    const after = next[id];
    if (!before) return next;
    if (before === after || (before.level === after.level && before.on === after.on
      && shallow(before.settings, after.settings))) continue;
    if (result === previous) result = { ...previous };
    result[id] = after;
  }
  return result;
}
