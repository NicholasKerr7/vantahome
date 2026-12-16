import { getDevice } from '../../../packages/home-scene/src/data';
import { isMonitor } from '../../../packages/home-scene/src/deviceCapabilities';
import { parseSimulationDevicePlacement } from '../../../packages/home-scene/src/devicePlacement';
import type { SceneAccess } from '../../../packages/home-scene/src/sceneAccess';
import { runtimePolicy, type RuntimeMode } from '../../config/runtimeMode';
import { selectActiveMember, selectVisibleDevices, selectVisibleRooms, type Device, type HomeState } from '../../store/useHomeStore';
import { selectHomeNavigationAccess } from '../home-shell/homeNavigationAccess';
import { resolveDemoDeviceMapping } from './demoDeviceMapping';
import { resolveModelSceneAccess } from './modelSceneAccess';

/** Reject every side of a duplicate binding, including collisions with hidden or physical rows. */
function duplicateIds(ids: readonly (string | null | undefined)[]): Set<string> {
  const seen = new Set<string>();
  const duplicates = new Set<string>();
  for (const id of ids) {
    if (!id) continue;
    if (seen.has(id)) duplicates.add(id);
    seen.add(id);
  }
  return duplicates;
}

/** A placed device must still match the active catalog even during a room move or registry refresh. */
function matchesSimulation(device: Device, modelId: string, modelRoomId?: string | null): boolean {
  const definition = getDevice(modelId);
  if (device.simulationOnly !== true || !definition || definition.kind !== device.kind || definition.roomId !== modelRoomId) return false;
  if (!definition.templateDeviceId) return !device.modelPlacement;
  const placement = parseSimulationDevicePlacement(device.modelPlacement);
  return modelId === `placed-${device.id}` && placement?.modelRoomId === modelRoomId
    && placement.templateId === definition.templateDeviceId;
}

/**
 * Map renderer IDs to private household IDs. Publish only the keys to the renderer.
 * The current host snapshot may supply its already resolved access for presentation.
 * Commands must resolve again from the current store at submission and execution.
 */
export function selectRoutineDeviceBindings(
  state: HomeState,
  mode: RuntimeMode = runtimePolicy.mode,
  access?: SceneAccess,
): Readonly<Record<string, string>> {
  const bindings: Record<string, string> = Object.create(null);
  if ((mode !== 'demo' && mode !== 'development') || state.authTaskBlockingHome || state.realtime.useMqtt
    || (state.realtime.enabled && state.realtime.wsUrl.trim())) return bindings;

  const grants = selectHomeNavigationAccess(state, mode);
  if (!grants.automations || !grants.devices) return bindings;
  if (!state.accountUserId) {
    // Only the original offline owner can use the explicit pre-registry aliases.
    if (mode !== 'demo' || state.realtime.enabled || selectActiveMember(state)?.role !== 'Owner') return bindings;
    for (const device of state.devices) {
      const mapping = resolveDemoDeviceMapping(device);
      if (mapping && (!bindings[mapping.sceneId] || device.id === mapping.sceneId)) bindings[mapping.sceneId] = device.id;
    }
    return bindings;
  }

  if (state.activeMemberId !== state.accountUserId) return bindings;
  const scene = access ?? resolveModelSceneAccess(state, mode);
  const visible = new Set(scene.deviceIds);
  const controllable = new Set(scene.controllableDeviceIds);
  const rooms = new Map(selectVisibleRooms(state).map((room) => [room.id, room.modelRoomId]));
  const duplicateRegistry = duplicateIds(state.devices.map((device) => device.id));
  const duplicateModels = duplicateIds(state.devices.map((device) => device.modelDeviceId));

  for (const device of selectVisibleDevices(state)) {
    const id = device.modelDeviceId;
    if (!id || !device.id || duplicateRegistry.has(device.id) || duplicateModels.has(id) || !visible.has(id)) continue;
    if (!matchesSimulation(device, id, rooms.get(device.roomId))) continue;
    // Monitors can provide triggers or conditions without granting a device command.
    if (controllable.has(id) || isMonitor(device.kind)) bindings[id] = device.id;
  }
  return bindings;
}

/** Resolve a single control against fresh grants without trusting IDs supplied by the renderer. */
export function resolveRoutineDeviceId(state: HomeState, sceneDeviceId: string, mode: RuntimeMode): string | null {
  return selectRoutineDeviceBindings(state, mode)[sceneDeviceId] ?? null;
}
