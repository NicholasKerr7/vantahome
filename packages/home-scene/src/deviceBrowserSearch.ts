import { PEDESTRIAN_GATE_ID } from './pedestrianGate';
import { isSmartCurtain } from './bedroomTreatments';
import { getRoom, roomLocation, type DeviceDefinition } from './data';

/** Search by the visible device type and room, never the motor protocol shared by curtains and blinds. */
export function deviceMatchesQuery(device: DeviceDefinition, query: string): boolean {
  const terms = query.trim().toLocaleLowerCase().split(/[\s-]+/).filter(Boolean);
  if (!terms.length) return true;
  const kind = device.id === PEDESTRIAN_GATE_ID ? 'side gate walk gate' : isSmartCurtain(device) ? 'curtains' : device.kind;
  const room = getRoom(device.roomId);
  const film = device.kind === 'privacy-glass' ? 'PDLC smart film frost frosted clear privacy glass' : '';
  const text = `${film} ${device.name} ${kind} ${room.name} ${roomLocation(room)}`.toLocaleLowerCase();
  return terms.every((term) => text.includes(term));
}
