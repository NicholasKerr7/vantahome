import { PEDESTRIAN_GATE_ID } from './pedestrianGate';
import { isSmartCurtain } from './bedroomTreatments';
import { getRoom, type DeviceDefinition } from './data';

/** Search by the visible device type and room, never the motor protocol shared by curtains and blinds. */
export function deviceMatchesQuery(device: DeviceDefinition, query: string): boolean {
  const terms = query.trim().toLocaleLowerCase().split(/[\s-]+/).filter(Boolean);
  if (!terms.length) return true;
  const kind = device.id === PEDESTRIAN_GATE_ID ? 'side gate walk gate' : isSmartCurtain(device) ? 'curtains' : device.kind;
  const text = `${device.name} ${kind} ${getRoom(device.roomId).name}`.toLocaleLowerCase();
  return terms.every((term) => text.includes(term));
}
