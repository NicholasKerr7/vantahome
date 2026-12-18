import { readEnergyControllerState } from './energyController';
import { coordinatedEnergyController } from './energyFlowPresentation';
import type { DeviceDefinition } from './data';
import type { DeviceState } from './simulationTypes';
import { ENERGY_SOURCE_IDS, canViewEnergyFlow } from './energyAccess';
import { readEnergyFlow } from './energySimulation';
import { useHomeStore } from './state';

// A library can mount the whole inventory. Share one allocation per immutable store
// snapshot across the library, inspector and hotspots without retaining old households.
const pausedBySnapshot = new WeakMap<ReturnType<typeof useHomeStore.getState>, ReadonlySet<string>>();

/** Read only a visible device's interruption; requested controls remain unchanged. */
export function useDeviceSupplyPaused(id: string): boolean {
  return useHomeStore((state) => {
    if (!state.access.deviceIds.includes(id) || (state.energyMode !== undefined && state.energyMode !== 'local')) return false;
    if (state.energy?.enabled && canViewEnergyFlow(state.access)) {
      let paused = pausedBySnapshot.get(state);
      if (!paused) {
        paused = new Set(readEnergyFlow(state.energy, state.deviceStates, state.night).deferredDeviceIds);
        pausedBySnapshot.set(state, paused);
      }
      return paused.has(id);
    }
    return state.powerPausedDeviceIds?.includes(id) === true;
  });
}

/** Keep energy summaries consistent with the console without replacing requested controls. */
export function useCoordinatedEnergyStatus(device: DeviceDefinition, current: DeviceState): string | null {
  return useHomeStore((state) => {
    if (!ENERGY_SOURCE_IDS.some((id) => id === device.id) || !state.energy?.enabled || !canViewEnergyFlow(state.access)) return null;
    const base = readEnergyControllerState(device, current);
    if (!base) return null;
    if (state.energyMode && state.energyMode !== 'local') return 'Power flow paused';
    const flow = readEnergyFlow(state.energy, state.deviceStates, state.night);
    const linked = coordinatedEnergyController(base, flow, state.energy);
    return linked.kind === 'battery' ? `${flow.batteryPercent.toFixed(1)}% · ${linked.status}` : `${linked.status} · Simulation`;
  });
}
