import type { HomeState, Scene } from '../../store/useHomeStore';
import { selectRoutines, type Routine, type RoutineDraft } from '../../store/routineModel';

/** Internal complete directory only; callers must apply current visibility before presenting results. */
export type DeviceChangeDirectory = Pick<HomeState, 'devices' | 'rooms' | 'scenes' | 'rules' | 'flows' | 'household'>;
type SceneDirectory = Pick<DeviceChangeDirectory, 'devices' | 'rooms'>;
type RoutineDirectory = Pick<DeviceChangeDirectory, 'devices' | 'rooms' | 'scenes' | 'household'>;

/** Reference integrity is independent of access permissions and never grants execution authority. */
export interface SceneDependencyHealth {
  needsReview: boolean;
  missingDeviceIds: string[];
  outsideRoomDeviceIds: string[];
  missingRoomId: string | null;
  hasActions: boolean;
}

/** Broken triggers, conditions, targets and nested scenes are reported without changing the routine. */
export interface RoutineDependencyHealth {
  needsReview: boolean;
  missingDeviceIds: string[];
  missingSceneIds: string[];
  invalidSceneIds: string[];
  missingMemberIds: string[];
  hasTriggers: boolean;
  hasActions: boolean;
}

/** Null removes the device; a room ID previews a same-identity room move. */
export interface ProposedDeviceChange {
  deviceId: string;
  nextRoomId: string | null;
}

/** A dependent scene may remain valid, such as a whole-home scene after a room move. */
export interface SceneChangeImpact {
  id: string;
  name: string;
  before: SceneDependencyHealth;
  after: SceneDependencyHealth;
}

/** Routine identity follows the existing normalized rule/flow directory, including promoted schedules. */
export interface RoutineChangeImpact {
  id: string;
  name: string;
  source: Routine['source'];
  direct: boolean;
  sceneIds: string[];
  before: RoutineDependencyHealth;
  after: RoutineDependencyHealth;
}

/** Serializable review data; this does not mutate definitions, pause runtimes or perform commands. */
export interface DeviceChangeImpact {
  scenes: SceneChangeImpact[];
  routines: RoutineChangeImpact[];
}

/** Stable unique identifiers keep repeated actions from duplicating warnings. */
function uniqueIds(ids: readonly string[]): string[] {
  return [...new Set(ids)].sort();
}

/** Sort independent of localized display names or incoming registry order. */
function byId(left: { id: string }, right: { id: string }): number {
  return left.id < right.id ? -1 : left.id > right.id ? 1 : 0;
}

/** Detect deleted references and stale room scope without hiding or editing the saved scene. */
export function getSceneDependencyHealth(scene: Scene, directory: SceneDirectory): SceneDependencyHealth {
  const devices = new Map(directory.devices.map((device) => [device.id, device]));
  const roomScoped = scene.scope !== 'home';
  const missingRoomId = roomScoped && !directory.rooms.some((room) => room.id === scene.roomId) ? scene.roomId : null;
  const missingDeviceIds = uniqueIds(scene.actions.filter((action) => !devices.has(action.deviceId)).map((action) => action.deviceId));
  const outsideRoomDeviceIds = roomScoped ? uniqueIds(scene.actions.filter((action) => {
    const device = devices.get(action.deviceId);
    return device !== undefined && device.roomId !== scene.roomId;
  }).map((action) => action.deviceId)) : [];
  const hasActions = scene.actions.length > 0;
  return {
    needsReview: missingRoomId !== null || missingDeviceIds.length > 0 || outsideRoomDeviceIds.length > 0 || !hasActions,
    missingDeviceIds, outsideRoomDeviceIds, missingRoomId, hasActions,
  };
}

/** Resolve every routine reference, including scenes used as triggers or as actions. */
export function getRoutineDependencyHealth(routine: RoutineDraft, directory: RoutineDirectory): RoutineDependencyHealth {
  const devices = new Set(directory.devices.map((device) => device.id));
  const scenes = new Map(directory.scenes.map((scene) => [scene.id, scene]));
  const members = new Set(directory.household.map((member) => member.id));
  const parts = [...routine.triggers, ...routine.conditions, ...routine.actions];
  const deviceIds = uniqueIds(parts.flatMap((part) => 'deviceId' in part ? [part.deviceId] : []));
  const sceneIds = uniqueIds(parts.flatMap((part) => 'sceneId' in part ? [part.sceneId] : []));
  const memberIds = uniqueIds(parts.flatMap((part) => 'memberId' in part ? [part.memberId] : []));
  const missingDeviceIds = deviceIds.filter((id) => !devices.has(id));
  const missingSceneIds = sceneIds.filter((id) => !scenes.has(id));
  const invalidSceneIds = sceneIds.filter((id) => {
    const scene = scenes.get(id);
    return scene !== undefined && getSceneDependencyHealth(scene, directory).needsReview;
  });
  const missingMemberIds = memberIds.filter((id) => !members.has(id));
  const hasTriggers = routine.triggers.length > 0;
  const hasActions = routine.actions.length > 0;
  return {
    needsReview: missingDeviceIds.length > 0 || missingSceneIds.length > 0 || invalidSceneIds.length > 0
      || missingMemberIds.length > 0 || !hasTriggers || !hasActions,
    missingDeviceIds, missingSceneIds, invalidSceneIds, missingMemberIds, hasTriggers, hasActions,
  };
}

/** Preview dependent definitions against an immutable future registry; permission checks belong to the caller. */
export function analyzeDeviceChange(directory: DeviceChangeDirectory, change: ProposedDeviceChange): DeviceChangeImpact {
  const nextRoomId = change.nextRoomId;
  const device = directory.devices.find((candidate) => candidate.id === change.deviceId);
  if (!device || device.roomId === nextRoomId) return { scenes: [], routines: [] };
  const next: DeviceChangeDirectory = {
    ...directory,
    devices: nextRoomId === null
      ? directory.devices.filter((candidate) => candidate.id !== change.deviceId)
      : directory.devices.map((candidate) => candidate.id === change.deviceId ? { ...candidate, roomId: nextRoomId } : candidate),
  };
  const scenes = directory.scenes.filter((scene) => scene.actions.some((action) => action.deviceId === change.deviceId))
    .map((scene): SceneChangeImpact => ({ id: scene.id, name: scene.name,
      before: getSceneDependencyHealth(scene, directory), after: getSceneDependencyHealth(scene, next) })).sort(byId);
  const affectedSceneIds = new Set(scenes.map((scene) => scene.id));
  const routines = selectRoutines(directory).flatMap((routine): RoutineChangeImpact[] => {
    const parts = [...routine.triggers, ...routine.conditions, ...routine.actions];
    const direct = parts.some((part) => 'deviceId' in part && part.deviceId === change.deviceId);
    const sceneIds = uniqueIds(parts.flatMap((part) => 'sceneId' in part && affectedSceneIds.has(part.sceneId) ? [part.sceneId] : []));
    return direct || sceneIds.length > 0 ? [{ id: routine.id, name: routine.name, source: { ...routine.source }, direct, sceneIds,
      before: getRoutineDependencyHealth(routine, directory), after: getRoutineDependencyHealth(routine, next) }] : [];
  }).sort(byId);
  return { scenes, routines };
}

/** Pause unhealthy saved definitions only against an authoritative complete directory; never infer deletion from a restricted view. */
export function pauseInvalidRoutines(directory: DeviceChangeDirectory): Pick<DeviceChangeDirectory, 'rules' | 'flows'> {
  let rulesChanged = false;
  let flowsChanged = false;
  const rules = directory.rules.map((rule) => {
    if (!rule.enabled || !getRoutineDependencyHealth({ ...rule, triggers: [rule.trigger], conditions: [], actions: [rule.action] }, directory).needsReview) return rule;
    rulesChanged = true;
    return { ...rule, enabled: false };
  });
  const flows = directory.flows.map((flow) => {
    if (!flow.enabled || !getRoutineDependencyHealth(flow, directory).needsReview) return flow;
    flowsChanged = true;
    return { ...flow, enabled: false };
  });
  return { rules: rulesChanged ? rules : directory.rules, flows: flowsChanged ? flows : directory.flows };
}
