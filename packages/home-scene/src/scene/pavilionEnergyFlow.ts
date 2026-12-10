import { DEVICES, ROOMS } from '../data';
import { canViewEnergyFlow } from '../energyAccess';
import { readEnergyAllocation } from '../energySimulation';
import type { SceneAccess } from '../sceneAccess';
import type { SimulationSnapshot } from '../simulationBridgeProtocol';
import type { DeviceStates } from '../simulationTypes';

export type PavilionEnergySourceId = 'solar' | 'battery' | 'grid' | 'generator';

/** A source cable carries an unsigned magnitude and an explicit direction. */
export interface PavilionEnergySource {
  id: PavilionEnergySourceId;
  kw: number;
  direction: 'to-bus' | 'from-bus' | 'idle';
  active: boolean;
}

/** Only modeled operating loads contribute; a lit safety preview is not evidence of power. */
export interface PavilionRoomAllocation {
  roomId: string;
  kw: number;
  requestedKw: number;
  waitingCount: number;
  deviceCount: number;
}

export interface PavilionEnergyFlow {
  sources: PavilionEnergySource[];
  rooms: PavilionRoomAllocation[];
  homeKw: number;
  requestedKw: number;
  unservedKw: number;
  batteryPercent: number;
}

interface PavilionEnergyInput {
  snapshot?: SimulationSnapshot;
  access?: SceneAccess;
  /** Proposed scene settings never become an operational allocation display. */
  previewActive?: boolean;
}

const ACTIVE_KW = 0.000001;

/** Describe a signed bus transfer without animating zero output or reversing a stopped route. */
function source(id: PavilionEnergySourceId, signedKw: number): PavilionEnergySource {
  const active = Math.abs(signedKw) > ACTIVE_KW;
  return { id, kw: Math.abs(signedKw), active,
    direction: !active ? 'idle' : signedKw < 0 ? 'from-bus' : 'to-bus' };
}

/** Whole-property paths require complete device visibility and the canonical directory. */
export function canViewPavilionEnergyFlow(access: SceneAccess | undefined, states: DeviceStates | undefined): boolean {
  if (!canViewEnergyFlow(access) || !states) return false;
  const visibleIds = new Set(access!.deviceIds);
  return DEVICES.every((device) => visibleIds.has(device.id) && Boolean(states[device.id]));
}

/**
 * Project the canonical local simulation into read-only pavilion paths.
 * Whole-property allocations require complete data and device visibility. A partial
 * directory, paused authority or proposed scene produces no stale or invented flow.
 */
export function derivePavilionEnergyFlow({ snapshot, access, previewActive = false }: PavilionEnergyInput): PavilionEnergyFlow | null {
  if (!snapshot?.energy?.enabled || !canViewPavilionEnergyFlow(access, snapshot.deviceStates) || previewActive
    || (snapshot.energyMode !== undefined && snapshot.energyMode !== 'local')) return null;

  const { flow, loads } = readEnergyAllocation(snapshot.energy, snapshot.deviceStates, snapshot.night);
  const roomAllocations = new Map<string, PavilionRoomAllocation>();
  for (const load of loads) {
    const room = roomAllocations.get(load.roomId) ?? { roomId: load.roomId, kw: 0, requestedKw: 0, waitingCount: 0, deviceCount: 0 };
    room.kw += load.suppliedKw;
    room.requestedKw += load.requestedKw;
    room.waitingCount += load.suppliedKw === 0 ? 1 : 0;
    room.deviceCount += 1;
    roomAllocations.set(load.roomId, room);
  }
  return {
    sources: [source('solar', flow.solarKw), source('battery', flow.batteryKw), source('grid', flow.gridKw), source('generator', flow.generatorKw)],
    // Stable manifest order avoids hopping labels as household loads change.
    rooms: ROOMS.flatMap((room) => roomAllocations.has(room.id) ? [roomAllocations.get(room.id)!] : []),
    homeKw: flow.homeKw, requestedKw: flow.requestedKw, unservedKw: flow.unservedKw, batteryPercent: flow.batteryPercent,
  };
}
