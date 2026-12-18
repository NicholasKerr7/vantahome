import { GATE_CLOSING_PERCENT_PER_SECOND } from '../gateSafetySimulation';
import type { DeviceState } from '../simulationTypes';

const CLOSE_INHIBITORS = ['gateHoldOpen', 'gateVehiclePresent', 'gateBeamBlocked', 'gateEmergencyHold', 'gateEmergencyActive'] as const;

/** Track the allowed directions even if a safety stop changes without a new target position. */
export function gateTravel(gate: DeviceState) {
  const settings = gate.settings;
  const stopped = settings?.gatePhase === 'paused' || settings?.gateSensorFault === true;
  return {
    canOpen: !stopped && settings?.gatePhase !== 'closing',
    canClose: !stopped && !CLOSE_INHIBITORS.some((field) => settings?.[field] === true),
  };
}

/** Smooth confirmed gate samples without predicting movement ahead of the safety clock.
 * Closing uses the simulator's constant travel speed: exponential easing would slow
 * at each one-second sample and surge at the next. Opening retains its responsive
 * easing. A new close must never continue an unfinished opening animation, and a
 * stop/fault must cancel visual catch-up immediately. This never changes device state.
 */
export function advanceGateMotion(current: number, target: number, gate: DeviceState, delta: number): number {
  const position = Number.isFinite(current) ? Math.max(0, Math.min(100, current)) : 0;
  const destination = Number.isFinite(target) ? Math.max(0, Math.min(100, target)) : position;
  const seconds = Number.isFinite(delta) ? Math.max(0, Math.min(0.08, delta)) : 0;
  if (position === destination) return position;
  const travel = gateTravel(gate);
  if (destination < position) {
    if (!travel.canClose) return position;
    return Math.max(destination, position - GATE_CLOSING_PERCENT_PER_SECOND * seconds);
  }
  if (!travel.canOpen) return position;
  const next = position + (destination - position) * -Math.expm1(-2 * seconds);
  return Math.abs(next - destination) < 0.01 ? destination : next;
}
