import { isInteriorRoomDoor } from '../../../packages/home-scene/src/roomDoors';
import { AC_TEMP_MAX_C, AC_TEMP_MIN_C, type Device, type FlowAction } from '../../store/useHomeStore';

const POWER_KINDS = new Set<Device['kind']>([
  'ac', 'light', 'fan', 'speaker', 'tv', 'blinds', 'window', 'vacuum', 'washer', 'dryer',
  'dishwasher', 'coffee', 'sprinkler', 'water-heater',
]);

/** Allow only ordinary simulated loads and openings. Sensitive and supply controls need direct review. */
export function supportsSimulationRoutinePower(device: Device): boolean {
  return POWER_KINDS.has(device.kind) || (device.kind === 'door' && isInteriorRoomDoor(device.modelDeviceId));
}

/** Validate the target and value independently of the actor's current household and device grants. */
export function supportsSimulationRoutineAction(device: Device, action: Extract<FlowAction, { deviceId: string }>): boolean {
  if (device.id !== action.deviceId) return false;
  switch (action.type) {
    case 'toggle':
      return supportsSimulationRoutinePower(device) && typeof action.on === 'boolean';
    case 'set-brightness':
      return device.kind === 'light' && Number.isInteger(action.brightness) && action.brightness >= 0 && action.brightness <= 100;
    case 'set-ac':
      return device.kind === 'ac' && Number.isInteger(action.tempC) && action.tempC >= AC_TEMP_MIN_C
        && action.tempC <= AC_TEMP_MAX_C && ['cold', 'fan', 'dry'].includes(action.mode);
    default:
      return false;
  }
}
