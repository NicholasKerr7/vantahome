import { ENERGY_SOURCE_IDS } from './energyAccess';
import { getDevice } from './data';
import { advanceEnergySimulation, readEnergyAllocation, synchronizeEnergyInputs } from './energySimulation';
import type { SimulationSnapshot } from './simulationBridgeProtocol';

export interface EnergySupplyImpact {
  affectedDeviceIds: string[];
  lostWatts: number;
  /** Exact bounded review identity; no counters, credentials or persistent approval. */
  key: string;
}
type EnergySnapshot = Pick<SimulationSnapshot, 'deviceStates' | 'night' | 'energy' | 'energyMode'>;
export const ENERGY_REVIEW_KEY_LIMIT = 16_384;
const FORECAST_SECONDS = 45;

/** Serialize source intent in fixed order; ordinary clock counters do not expire a review. */
function sourceIntent(snapshot: EnergySnapshot): string {
  return JSON.stringify(ENERGY_SOURCE_IDS.map((id) => {
    const state = snapshot.deviceStates[id];
    return [id, state?.on, state?.level, Object.entries(state?.settings ?? {}).sort(([a], [b]) => a.localeCompare(b))];
  }));
}

/** Compare the actual model before/after a source command without spending or saving energy. */
export function assessEnergySupplyImpact(before: EnergySnapshot, after: EnergySnapshot): EnergySupplyImpact | null {
  if (!before.energy?.enabled || before.energyMode === 'shared-paused') return null;
  const previousIntent = sourceIntent(before);
  const nextIntent = sourceIntent(after);
  if (previousIntent === nextIntent) return null;
  let previousRuntime = before.energy;
  let nextRuntime = synchronizeEnergyInputs(before.energy, after.deviceStates, after.night) ?? before.energy;
  const affected = new Set<string>();
  let lostWatts = 0;
  // Compare equal foreground times: an existing depleted source is not a new command-induced loss.
  for (let second = 0; second <= FORECAST_SECONDS; second += 1) {
    const baseline = new Map(readEnergyAllocation(previousRuntime, before.deviceStates, before.night).loads
      .map((load) => [load.deviceId, load.suppliedKw]));
    const proposed = readEnergyAllocation(nextRuntime, after.deviceStates, after.night).loads;
    let lostKw = 0;
    for (const load of proposed) {
      const loss = Math.max(0, Math.min(load.requestedKw, baseline.get(load.deviceId) ?? 0) - load.suppliedKw);
      if (loss > 1e-8) { affected.add(load.deviceId); lostKw += loss; }
    }
    lostWatts = Math.max(lostWatts, Math.ceil(lostKw * 1000 - 1e-6));
    previousRuntime = advanceEnergySimulation(previousRuntime, before.deviceStates, before.night, 1);
    nextRuntime = advanceEnergySimulation(nextRuntime, after.deviceStates, after.night, 1);
  }
  if (!affected.size) return null;
  const affectedDeviceIds = [...affected].sort();
  return { affectedDeviceIds, lostWatts,
    key: JSON.stringify([previousIntent, nextIntent, before.night, after.night, affectedDeviceIds, lostWatts]) };
}

/** Keep the warning brief while preserving a full affected-device count for larger scenes. */
export function energySupplyImpactMessage(impact: EnergySupplyImpact): string {
  const names = impact.affectedDeviceIds.slice(0, 3).map((id) => getDevice(id)?.name ?? 'Device');
  const remaining = impact.affectedDeviceIds.length - names.length;
  return `This change would interrupt or delay simulated power to ${names.join(', ')}${remaining ? ` and ${remaining} more` : ''}. Up to ${impact.lostWatts.toLocaleString()} W of requested power would be unavailable.\n\nKeep the current supply, or continue with this simulation change. No real equipment is connected.`;
}

/** Fail closed at a canonical write if a command's current impact was never reviewed. */
export function requireEnergySupplyApproval(before: EnergySnapshot, after: EnergySnapshot, key?: string): void {
  const impact = assessEnergySupplyImpact(before, after);
  if (impact && impact.key !== key) throw new EnergySupplyReviewRequired(impact);
}

export class EnergySupplyReviewRequired extends Error {
  /** Carry a fresh review without permitting a stale command to be automatically replayed. */
  constructor(readonly impact: EnergySupplyImpact) {
    super('Supply changed. Review the energy impact before trying again.');
    this.name = 'EnergySupplyReviewRequired';
  }
}
