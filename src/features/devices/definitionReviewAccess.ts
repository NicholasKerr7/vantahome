import { roleHasPermission } from '../../security/permissions';
import { selectVisibleDevices, selectVisibleRooms, type HomeState, type Scene } from '../../store/useHomeStore';
import { selectRoutines, type Routine } from '../../store/routineModel';
import { selectVisibleRoutines } from '../../store/routines';
import { canManageScenes } from '../scenes/sceneManagement';
import { sceneIsVisible } from '../scenes/sceneScope';
import { analyzeDeviceChange, getSceneDependencyHealth, type DeviceChangeImpact, type ProposedDeviceChange } from './deviceChangeImpact';

/** Missing records are repairable only when this session can see the complete home directory. */
export function canReviewDeviceDefinitions(state: HomeState): boolean {
  if (state.authTaskBlockingHome || !canManageScenes(state)) return false;
  const member = state.household.find((entry) => entry.id === state.activeMemberId);
  if (!member || !['Owner', 'Admin', 'Member'].includes(member.role)) return false;
  const overrides = state.memberPermissionOverrides.filter((entry) => entry.memberId === member.id);
  return roleHasPermission(member.role, 'camera.live', overrides);
}

/** Existing invisible records remain private; complete-directory managers may repair absent targets. */
export function canReviewSceneDefinition(state: HomeState, scene: Scene): boolean {
  if (state.authTaskBlockingHome || !canManageScenes(state)) return false;
  if (sceneIsVisible(scene, selectVisibleRooms(state), selectVisibleDevices(state))) return true;
  if (!canReviewDeviceDefinitions(state)) return false;
  const visibleIds = new Set(selectVisibleDevices(state).map((device) => device.id));
  return scene.actions.every((action) => !state.devices.some((device) => device.id === action.deviceId) || visibleIds.has(action.deviceId));
}

/** A saved routine can be repaired without treating an inaccessible scene as a deleted one. */
export function canReviewRoutineDefinition(state: HomeState, routine: Routine): boolean {
  if (state.authTaskBlockingHome || !canManageScenes(state)) return false;
  const complete = canReviewDeviceDefinitions(state);
  const visibleIds = new Set(selectVisibleDevices(state).map((device) => device.id));
  return [...routine.triggers, ...routine.conditions, ...routine.actions].every((part) => {
    if ('deviceId' in part) return visibleIds.has(part.deviceId)
      || (complete && !state.devices.some((device) => device.id === part.deviceId));
    if ('sceneId' in part) {
      const scene = state.scenes.find((entry) => entry.id === part.sceneId);
      return scene ? canReviewSceneDefinition(state, scene) : complete;
    }
    if ('memberId' in part) return complete || state.household.some((member) => member.id === part.memberId);
    return true;
  });
}

const EMPTY_IMPACT: DeviceChangeImpact = { scenes: [], routines: [] };
const impactCache = new WeakMap<HomeState, Map<string, DeviceChangeImpact>>();

/** Management-only collection; execution and assistant directories keep their stricter selectors. */
export function selectReviewableScenes(state: HomeState): Scene[] {
  const rooms = selectVisibleRooms(state);
  const devices = selectVisibleDevices(state);
  const scenes = state.scenes.filter((scene) => canReviewSceneDefinition(state, scene)
    || (!getSceneDependencyHealth(scene, state).needsReview && sceneIsVisible(scene, rooms, devices)));
  return scenes;
}

/** Include damaged definitions only in an authorized repair collection, never in the runtime selector. */
export function selectReviewableRoutines(state: HomeState): Routine[] {
  const visible = new Set(selectVisibleRoutines(state).map((routine) => routine.id));
  const routines = selectRoutines(state).filter((routine) => visible.has(routine.id) || canReviewRoutineDefinition(state, routine));
  return routines;
}

/** Memoized, permission-filtered impact data is safe for a reactive review card. */
export function selectDeviceChangeImpact(state: HomeState, change: ProposedDeviceChange): DeviceChangeImpact {
  if (state.authTaskBlockingHome || !canManageScenes(state)) return EMPTY_IMPACT;
  let cache = impactCache.get(state);
  if (!cache) { cache = new Map(); impactCache.set(state, cache); }
  const key = JSON.stringify([change.deviceId, change.nextRoomId]);
  const cached = cache.get(key);
  if (cached) return cached;
  const impact = analyzeDeviceChange(state, change);
  const sceneIds = new Set(state.scenes.filter((scene) => canReviewSceneDefinition(state, scene)).map((scene) => scene.id));
  const routineIds = new Set(selectRoutines(state).filter((routine) => canReviewRoutineDefinition(state, routine)).map((routine) => routine.id));
  const result = { scenes: impact.scenes.filter((scene) => sceneIds.has(scene.id)), routines: impact.routines.filter((routine) => routineIds.has(routine.id)) };
  cache.set(key, result);
  return result;
}
