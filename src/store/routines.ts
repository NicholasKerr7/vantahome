import { selectVisibleDevices, selectVisibleRooms, type HomeState } from "./useHomeStore";
import { sceneIsVisible } from "../features/scenes/sceneScope";
import { canManageRoutines } from "./routineAccess";
import { selectRoutines, type Routine } from "./routineModel";

export { canManageRoutines };
export { routineId, selectRoutines } from "./routineModel";
export type { Routine, RoutineDraft } from "./routineModel";

const visibleCache = new WeakMap<HomeState, Routine[]>();
const hidden: Routine[] = [];

/** Hide routines whose device or scene references cross the current access scope. */
export function selectVisibleRoutines(state: HomeState): Routine[] {
  // Recheck time-sensitive grants even when no device reading has changed.
  const signedIn = state.accountUserId || state.authenticatedUserId || state.accountHomeId || state.activeHomeId;
  if (state.authTaskBlockingHome || (signedIn && !canManageRoutines(state))) return hidden;
  const cached = visibleCache.get(state);
  if (cached) return cached;
  if (!state.household.some((member) => member.id === state.activeMemberId)) return hidden;
  const devices = selectVisibleDevices(state);
  const rooms = selectVisibleRooms(state);
  const deviceIds = new Set(devices.map(({ id }) => id));
  const accessibleScenes = new Set(state.scenes.filter((scene) =>
    sceneIsVisible(scene, rooms, devices),
  ).map(({ id }) => id));
  const routines = selectRoutines(state).filter((routine) =>
    [...routine.triggers, ...routine.conditions, ...routine.actions].every((part) => {
      if ("deviceId" in part) return deviceIds.has(part.deviceId);
      if ("sceneId" in part) return accessibleScenes.has(part.sceneId);
      if ("memberId" in part) return state.household.some((member) => member.id === part.memberId);
      return true;
    }),
  );
  visibleCache.set(state, routines);
  return routines;
}
