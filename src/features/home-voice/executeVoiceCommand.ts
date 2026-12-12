import { getFireIncident } from '../../../packages/home-scene/src/fireSafetySimulation';
import { FIRE_PREVIEW_LIGHT_IDS } from '../../../packages/home-scene/src/safetySimulation';
import type { DeviceState } from '../../../packages/home-scene/src/simulationTypes';
import type { SimulationControlClient } from '../three-d-home/simulationControlClient';
import type { HomeVoiceCommand } from './voiceCommandParser';

export type VoiceCommandOutcome =
  | { status: 'reconnecting' }
  | { status: 'completed' }
  | { status: 'pending' }
  | { status: 'review-required' }
  | { status: 'auto-generator-release' }
  | { status: 'denied' }
  | { status: 'scoped' }
  | { status: 'limited'; completedCount: number; requestedCount: number; fireHeldLightCount: number };

const firePreviewLightIds = new Set<string>(FIRE_PREVIEW_LIGHT_IDS);

/** Confirm the requested value after the shared reducer has enforced cross-device safety rules. */
function matchesCommand(state: DeviceState | undefined, command: HomeVoiceCommand, brightnessTarget?: number): boolean {
  if (!state) return false;
  if (command.type === 'power') return state.on === command.on;
  if (command.type === 'temperature') return state.settings?.tempC === command.value;
  if (command.type === 'brightness-adjustment') return state.level === brightnessTarget;
  return state.level === command.value;
}

/** Gate closing takes foreground time; an accepted target is pending rather than completed or blocked. */
function isCommandPending(id: string, state: DeviceState | undefined, command: HomeVoiceCommand): boolean {
  return id === 'entry-gate' && command.type === 'position' && state?.settings?.gatePhase === 'closing'
    && state.settings.gateCloseTargetPercent === command.value;
}

/** Apply local intent and report its actual optimistic result without treating readiness as success. */
export function executeVoiceCommand(client: SimulationControlClient, command: HomeVoiceCommand): VoiceCommandOutcome {
  const snapshot = client.getSnapshot();
  if (!snapshot.ready) return { status: 'reconnecting' };
  const permittedIds = command.deviceIds.filter((id) => snapshot.access?.controllableDeviceIds.includes(id));
  if (!permittedIds.length) return { status: 'denied' };
  const limitedAccess = permittedIds.length !== command.deviceIds.length;
  command = { ...command, deviceIds: permittedIds };
  // Relative changes retain each light's current level and never acquire an implicit power-on action.
  const brightnessTargets = new Map<string, number>();
  if (command.type === 'brightness-adjustment') {
    for (const id of command.deviceIds) {
      const level = snapshot.state.deviceStates[id]?.level;
      if (typeof level !== 'number' || !Number.isFinite(level)) return { status: 'reconnecting' };
      brightnessTargets.set(id, Math.max(0, Math.min(100, level + command.delta)));
    }
  }
  if (command.type === 'power') client.setPower(command.deviceIds, command.on);
  else for (const id of command.deviceIds) {
    if (command.type === 'position') client.setLevel(id, command.value);
    else if (command.type === 'brightness-adjustment') client.setSetting(id, 'brightness', brightnessTargets.get(id)!);
    else client.setSetting(id, command.type === 'temperature' ? 'tempC' : 'brightness', command.value);
  }
  const { ready, state, energyReviewPending } = client.getSnapshot();
  if (!ready) return { status: 'reconnecting' };
  if (energyReviewPending) return { status: 'review-required' };
  if (command.type === 'power' && !command.on && command.deviceIds.length === 1
    && command.deviceIds[0] === 'utility-generator' && state.energy?.enabled
    && state.energyMode !== 'shared-paused' && state.deviceStates['utility-generator']?.on === false
    && state.deviceStates['utility-generator']?.settings?.generatorMode === 'auto') {
    return { status: 'auto-generator-release' };
  }
  const unmatchedIds = command.deviceIds.filter((id) => !matchesCommand(state.deviceStates[id], command, brightnessTargets.get(id)));
  if (!unmatchedIds.length) return { status: limitedAccess ? 'scoped' : 'completed' };
  if (unmatchedIds.every((id) => isCommandPending(id, state.deviceStates[id], command))) return { status: 'pending' };
  const fireHeldLightCount = getFireIncident(state.deviceStates).active
    ? unmatchedIds.filter((id) => firePreviewLightIds.has(id)).length : 0;
  return { status: 'limited', completedCount: command.deviceIds.length - unmatchedIds.length,
    requestedCount: command.deviceIds.length, fireHeldLightCount };
}
