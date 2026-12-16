import { PEDESTRIAN_GATE_ID } from './pedestrianGate';
import type { DeviceDefinition } from './data';
import { isOpeningDeviceKind, openingPositionStatus, readOpeningPosition, type OpeningDeviceKind } from './openingPosition';
import type { DeviceState } from './simulationTypes';
import { getRoomDoor } from './roomDoors';

export { isOpeningDeviceKind } from './openingPosition';
export type { OpeningDeviceKind } from './openingPosition';

export const OPENING_POSITION_BOUNDS = { min: 0, max: 100, step: 5 } as const;
export type OpeningControllerKey = 'open' | 'close' | 'increase' | 'decrease' | 'vent';
export type OpeningControllerVariant = 'hinged-door' | 'roller-shutter' | 'awning-window';

const OPENING_VARIANTS: Record<OpeningDeviceKind, OpeningControllerVariant> = {
  door: 'hinged-door', garage: 'roller-shutter', window: 'awning-window',
};
const OPENING_ACTIONS = {
  open: 'command-open', close: 'command-close', increase: 'position-up', decrease: 'position-down',
} as const;

// The pedestrian entrance uses a hinged door's position protocol, but is labelled as a gate.
export function openingNoun(kind: OpeningDeviceKind, deviceId: string): string {
  return deviceId === PEDESTRIAN_GATE_ID ? 'pedestrian gate' : kind;
}

/** Name the actual mechanism without presenting an interior door as a security entry. */
export function openingControllerLabels(kind: OpeningDeviceKind, deviceId: string): { title: string; mechanism: string } {
  if (kind === 'garage') return { title: 'GARAGE', mechanism: 'Roller shutter' };
  if (kind === 'window') return { title: 'WINDOW', mechanism: 'Awning window' };
  if (deviceId === PEDESTRIAN_GATE_ID) return { title: 'SIDE GATE', mechanism: 'Hinged gate' };
  const door = getRoomDoor(deviceId);
  return { title: door?.security === 'interior' ? 'ROOM' : 'ENTRY',
    mechanism: door?.layout === 'bifold' ? 'Folding closet doors' : door?.layout === 'double' ? 'Paired hinged doors' : 'Side-hinged door' };
}

/** One selected fixture's accepted position, without inferred locks, travel or safety readings. */
export interface OpeningControllerState {
  readonly kind: OpeningDeviceKind;
  readonly variant: OpeningControllerVariant;
  readonly openPercent: number | null;
  readonly status: string;
  readonly canOpen: boolean;
  readonly canClose: boolean;
}

/** Map controls onto the existing guarded command path; only windows support a vent preset. */
export function openingControllerActionId(kind: OpeningDeviceKind, key: Exclude<OpeningControllerKey, 'vent'>): string;
export function openingControllerActionId(kind: 'window', key: 'vent'): 'window-vent';
export function openingControllerActionId(kind: OpeningDeviceKind, key: OpeningControllerKey): string | null;
export function openingControllerActionId(kind: OpeningDeviceKind, key: OpeningControllerKey): string | null {
  if (key === 'vent') return kind === 'window' ? 'window-vent' : null;
  return `${kind}-${OPENING_ACTIONS[key]}`;
}

/** Explicit targets can recover unknown position; relative steps require a known percentage. */
export function readOpeningControllerState(device: DeviceDefinition, state: DeviceState): OpeningControllerState | null {
  if (!isOpeningDeviceKind(device.kind)) return null;
  const openPercent = readOpeningPosition(state);
  return {
    kind: device.kind,
    variant: OPENING_VARIANTS[device.kind],
    openPercent,
    status: openingPositionStatus(state),
    canOpen: openPercent !== OPENING_POSITION_BOUNDS.max,
    canClose: openPercent !== OPENING_POSITION_BOUNDS.min,
  };
}
