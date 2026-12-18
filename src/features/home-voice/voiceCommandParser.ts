import { PEDESTRIAN_GATE_ID } from '../../../packages/home-scene/src/pedestrianGate';
import { DEVICES, ROOMS, isPositionDevice, type DeviceDefinition, type RoomDefinition } from '../../../packages/home-scene/src/data';
import { isSmartCurtain } from '../../../packages/home-scene/src/bedroomTreatments';
import { getLowerDoor, getRoomDoor } from '../../../packages/home-scene/src/roomDoors';
import { isMonitor } from '../../../packages/home-scene/src/deviceCapabilities';
import { hasVoicePhrase, normalizeSingleVoiceCommand, normalizeVoiceText, spokenWholeNumber } from './voiceCommandLanguage';

export type HomeVoiceCommand =
  | { type: 'power'; deviceIds: string[]; on: boolean }
  | { type: 'brightness'; deviceIds: string[]; value: number }
  | { type: 'brightness-adjustment'; deviceIds: string[]; delta: 10 | -10 }
  | { type: 'temperature'; deviceIds: string[]; value: number }
  | { type: 'position'; deviceIds: string[]; value: number };
export type HomeVoiceParseResult = { command: HomeVoiceCommand; description: string } | { error: string };
/** Callers can supply only currently permitted definitions; this context never grants command authority. */
export type HomeVoiceContext = {
  devices?: readonly DeviceDefinition[];
  rooms?: readonly Pick<RoomDefinition, 'id' | 'name'>[];
  selectedRoomId?: string | null;
};

const ROOM_ALIASES: Readonly<Record<string, readonly string[]>> = {
  living: ['living room', 'living', 'lounge'], kitchen: ['kitchen and dining', 'kitchen', 'dining', 'dining room'],
  master: ['primary bedroom', 'primary suite', 'master bedroom', 'master suite', 'master'],
  family: ['family room', 'family'], gym: ['exercise room', 'studio', 'gym'],
  'bedroom-5': ['upper guest bedroom'],
  'bath-5': ['primary bathroom', 'master bathroom'],
  'lower-lounge': ['garden living room', 'lower living room', 'lower level lounge'],
  'lower-kitchen': ['lower level kitchen'],
  'lower-bedroom': ['lower level bedroom'],
  'lower-ensuite': ['garden ensuite', 'lower en suite', 'lower level en suite', 'lower level ensuite'],
  'lower-guest': ['garden guest bedroom', 'lower guest room', 'lower guest bedroom', 'lower level guest room'],
  'lower-bath': ['garden guest bathroom', 'lower guest bath', 'lower guest bathroom', 'lower level guest bath'],
  grounds: ['grounds and entry', 'grounds', 'outside', 'outdoor', 'property'],
  utility: ['energy pavilion', 'energy shed', 'utility'],
};
const KIND_ALIASES: Readonly<Record<string, readonly string[]>> = {
  light: ['lights', 'light', 'lamps', 'lamp', 'lighting'], fan: ['fans', 'fan'],
  ac: ['air conditioning', 'air conditioner', 'air conditioners', 'ac', 'thermostat', 'temperature'],
  tv: ['television', 'tv'], blinds: ['blinds', 'window blinds'], gate: ['gate'],
  curtains: ['curtains', 'curtain', 'smart curtains', 'smart curtain', 'drapes', 'drapery'],
  door: ['door', 'front door'], garage: ['garage', 'roller door'], window: ['window', 'windows'],
  speaker: ['speakers', 'speaker'], sprinkler: ['irrigation', 'sprinkler'],
  washer: ['washer', 'washing machine'], dryer: ['dryer'], vacuum: ['vacuum', 'robot vacuum'],
  fridge: ['fridge', 'refrigerator'], coffee: ['coffee machine', 'espresso machine'],
};
const NOT_FOUND = 'Device not found in your available rooms. Use its room and device name.';
const AMBIGUOUS = 'That name matches more than one device. Include the room, or say “all lights”.';
type RoomMatch = { roomId: string; alias: string; remaining: string };

/** Derive split compass words from the current display label so a moved room never retains its former direction. */
function directionalRoomAliases(name: string): string[] {
  const match = /^(north|south)(east|west) (suite|bathroom)$/i.exec(name);
  if (!match) return [];
  const [, vertical, horizontal, space] = match;
  const split = `${vertical} ${horizontal}`;
  return space.toLowerCase() === 'suite'
    ? [`${split} suite`, `${split} bedroom`, `${vertical}${horizontal} bedroom`]
    : [`${split} bathroom`];
}

/** Keep canonical names authoritative and reject aliases that could identify different available rooms. */
function findRoom(target: string, rooms: NonNullable<HomeVoiceContext['rooms']>): RoomMatch | { error: string } | null {
  const matches = rooms.flatMap((room) => {
    const aliases = new Set([room.name, room.id, ...directionalRoomAliases(room.name), ...(ROOM_ALIASES[room.id] ?? [])].map(normalizeVoiceText));
    // An interior word like “outside” in “Laundry outside door” belongs to the fixture.
    return [...aliases].flatMap(alias => {
      const remaining = removeRoom(target, alias);
      return remaining ? [{ roomId: room.id, alias, remaining }] : [];
    });
  }).sort((a, b) => b.alias.length - a.alias.length);
  const best = matches[0];
  if (!best) return null;
  // A short “master” alias inside “master bathroom” is not a second room.
  if (matches.some((match) => match.roomId !== best.roomId
    && (match.alias === best.alias || !hasVoicePhrase(best.alias, match.alias)))) {
    return { error: 'Name one room at a time so I can select the right devices.' };
  }
  return best;
}

/** Remove only a full room prefix/suffix; unexplained words remain and prevent a guessed action. */
function removeRoom(target: string, alias: string): string | null {
  // “Living room speaker in Living room” repeats the room as part of the fixture name.
  if (target.endsWith(` ${alias}`)) return target.slice(0, -alias.length - 1).replace(/ (?:in|for|of)$/, '');
  return target.startsWith(`${alias} `) ? target.slice(alias.length + 1) : null;
}

// Curtains and blinds share a position protocol. Never treat those names as interchangeable.
export function spokenDeviceKind(device: DeviceDefinition) {
  // Generic door/front door and gate commands must never acquire the pedestrian entrance.
  if (device.id === PEDESTRIAN_GATE_ID) return 'pedestrian gate';
  return isSmartCurtain(device) ? 'curtains' : device.kind;
}

/** Exact names and IDs remain available after household additions or renaming. */
function namedDevices(target: string, devices: readonly DeviceDefinition[]): DeviceDefinition[] {
  // Resolve shared motor vocabulary by model even if a user renames another device to match it.
  if (KIND_ALIASES.curtains.includes(target) || KIND_ALIASES.blinds.includes(target)) return [];
  return devices.filter((device) => [normalizeVoiceText(device.id), normalizeVoiceText(device.name)].includes(target));
}

/** A bedroom's closet and its entry are separate openings, even when speech splits the compass words. */
function roomFixtureId(roomId: string, name: string): string | undefined {
  if (name === 'door') {
    const id = `${roomId}-door`;
    return getRoomDoor(id)?.id ?? getLowerDoor(id)?.id;
  }
  if (name === 'closet' || name === 'closet door') return getRoomDoor(`${roomId}-closet-door`)?.id;
  return undefined;
}

const indoorFloors = new Map(ROOMS.filter(room => !room.outdoor).map(room => [room.id, room.floor]));

/** Only an explicit floor and plural lighting command can group rooms, always within the supplied grants. */
function floorLights(target: string, catalog: readonly DeviceDefinition[]): DeviceDefinition[] | null {
  const floor = /^(?:all )?(lower|ground|upper) (?:floor|level) lights$/.exec(target)?.[1]
    ?? /^(?:all )?lights (?:on|in|for) (lower|ground|upper) (?:floor|level)$/.exec(target)?.[1];
  if (!floor) return null;
  return catalog.filter(device => device.kind === 'light' && indoorFloors.get(device.roomId) === floor);
}

/** Resolve one complete target against the supplied catalog without expanding a room or permission scope. */
function resolveDevices(target: string, context: HomeVoiceContext): { devices: DeviceDefinition[] } | { error: string } {
  const rooms = context.rooms ?? ROOMS;
  const roomIds = new Set(rooms.map((room) => room.id));
  const catalog = (context.devices ?? DEVICES).filter((device) => roomIds.has(device.roomId));
  const selectedRoomId = rooms.some((room) => room.id === context.selectedRoomId) ? context.selectedRoomId : null;
  const exact = namedDevices(target, catalog);
  if (exact.length === 1) return { devices: exact };
  if (exact.length > 1) {
    const selected = selectedRoomId ? exact.filter((device) => device.roomId === selectedRoomId) : [];
    return selected.length === 1 ? { devices: selected } : { error: AMBIGUOUS };
  }
  const floorGroup = floorLights(target, catalog);
  if (floorGroup) return floorGroup.length ? { devices: floorGroup } : { error: NOT_FOUND };
  // “All ... in the house” is explicit breadth; ordinary “property lights” retains its grounds meaning.
  const wholeHome = /^all .+ (?:in|throughout|across) (?:house|home|entire property)$/.test(target);
  if (wholeHome) target = target.replace(/ (?:in|throughout|across) (?:house|home|entire property)$/, '');
  const here = /(?:^| )(?:here|this room|current room)$/.test(target);
  if (here && !selectedRoomId) return { error: 'Choose a room first, or include its name in the command.' };
  if (here) target = target.replace(/(?: (?:in|for))? (?:here|this room|current room)$/, '');
  // Scope both “all southwest suite lights” and “all lights in the southwest suite” to that suite.
  const leadingAll = target.startsWith('all ');
  if (leadingAll) target = target.slice(4);
  const room = findRoom(target, rooms);
  if (room && 'error' in room) return room;
  const withoutRoom = room?.remaining ?? target;
  const all = leadingAll || /^all\b/.test(withoutRoom);
  const name = withoutRoom.replace(/^all\s+/, '').trim();
  const roomId = room?.roomId ?? (here || !all ? selectedRoomId : null);
  const devicesInScope = roomId ? catalog.filter((device) => device.roomId === roomId) : catalog;
  const fixtureId = roomId && roomFixtureId(roomId, name);
  if (fixtureId) {
    // A missing or hidden room door must never fall through to another opening.
    const fixture = devicesInScope.find(device => device.id === fixtureId && device.kind === 'door');
    return fixture ? { devices: [fixture] } : { error: NOT_FOUND };
  }
  const named = namedDevices(name, devicesInScope);
  // “Southeast bathroom ceiling light” shares the word “bathroom” with its registered fixture.
  if (roomId && !named.length && (name === 'ceiling light' || name === 'ceiling fan')) {
    const kind = name === 'ceiling light' ? 'light' : 'fan';
    named.push(...devicesInScope.filter(device => device.kind === kind && normalizeVoiceText(device.name).endsWith(` ${name}`)));
  }
  if (named.length === 1) return { devices: named };
  if (named.length > 1) return { error: AMBIGUOUS };
  const kind = Object.entries(KIND_ALIASES).find(([, aliases]) => aliases.includes(name))?.[0];
  const devices = kind ? devicesInScope.filter((device) => spokenDeviceKind(device) === kind) : [];
  if (!devices.length) return { error: NOT_FOUND };
  if (kind === 'door' && (devices.length !== 1 || devices[0].id.endsWith('-closet-door')
    || (name === 'front door' && devices[0].id !== 'entry-door'))) {
    return { error: 'Use the exact name of one door so I can identify the opening.' };
  }
  if (devices.length > 1 && !roomId && !all) return { error: AMBIGUOUS };
  return { devices };
}

type ParsedIntent = { target: string; type: Exclude<HomeVoiceCommand['type'], 'brightness-adjustment'>; value: number | boolean };

/** Read one imperative; setting units and any room suffix are consumed completely before target lookup. */
function parseIntent(phrase: string): ParsedIntent | { error: string } {
  const leadingPower = phrase.match(/^(?:turn|switch) (on|off) (.+)$/);
  const trailingPower = phrase.match(/^(?:turn|switch) (.+?) (on|off)( (?:in|for|on) .+| here)?$/);
  if (leadingPower) return { type: 'power', target: leadingPower[2], value: leadingPower[1] === 'on' };
  if (trailingPower) return { type: 'power', target: `${trailingPower[1]}${trailingPower[3] ?? ''}`, value: trailingPower[2] === 'on' };
  const position = phrase.match(/^(open|close) (.+)$/);
  if (position) return { type: 'position', target: position[2], value: position[1] === 'open' ? 100 : 0 };
  const setting = phrase.match(/^(?:set|dim) (.+?) to (.+?)(?:\s*(percent|%|degrees(?: celsius)?|celsius|°c|c))?( (?:in|for|on) .+)?$/);
  if (!setting) return { error: 'Try “turn on kitchen lights”, “set primary suite lights to 40 percent”, or “open primary suite blinds”.' };
  const value = spokenWholeNumber(setting[2].trim());
  if (value === null) return { error: 'Use a whole number for brightness or temperature.' };
  let target = setting[1].replace(/ brightness$/, '');
  const type = /^(?:degrees|celsius|°c|c)/.test(setting[3] ?? '') || /\b(?:temperature|thermostat|ac|air conditioning|air conditioner)\b/.test(target) ? 'temperature' : 'brightness';
  if (type === 'temperature' && ['percent', '%'].includes(setting[3] ?? '')) return { error: 'Use degrees Celsius for air conditioning.' };
  if (type === 'temperature' && target.endsWith(' temperature')) target = target.replace(/ temperature$/, /(?:ac|air conditioning|air conditioner) temperature$/.test(target) ? '' : ' ac');
  return { target: `${target}${setting[4] ?? ''}`, type, value };
}

/** Parse a bounded command using current property vocabulary; ambiguity never produces a partial action. */
export function parseHomeVoiceCommand(input: string, context: HomeVoiceContext = {}): HomeVoiceParseResult {
  const phrase = normalizeSingleVoiceCommand(input);
  if (!phrase) return { error: 'Use one direct command at a time, without conditions or exceptions.' };
  const intent = parseIntent(phrase);
  if ('error' in intent) return intent;
  const { type, value } = intent;
  const result = resolveDevices(intent.target, context);
  if ('error' in result) return result;
  const devices = result.devices;
  // New physical openings require the explicit device console. A voice group may not silently expand.
  if (devices.some(device => device.id === PEDESTRIAN_GATE_ID)) {
    return { error: 'Use the pedestrian gate controls to review that opening.' };
  }
  if (devices.some(device => device.kind === 'window' && device.id !== 'kitchen-window')) {
    return { error: 'Use the window controls to review that opening.' };
  }
  if (type === 'brightness' && devices.every(isSmartCurtain)) {
    if (!/^set .+? to .+?(?:%|percent)(?: (?:in|for) .+)?$/.test(phrase)
      || /\bbrightness\b/.test(phrase) || Number(value) < 0 || Number(value) > 100) {
      return { error: 'Set the curtains to a position from 0 to 100 percent.' };
    }
    const deviceIds = devices.map(device => device.id);
    const label = devices.length === 1 ? devices[0].name : `${devices.length} curtain sets`;
    return { command: { type: 'position', deviceIds, value: Number(value) }, description: `${label} set to ${value}% open` };
  }
  if (type === 'power' && devices.some((device) => isMonitor(device.kind) || isPositionDevice(device) || ['camera', 'gas-meter', 'gas-leak', 'battery', 'solar', 'energy'].includes(device.kind))) {
    return { error: 'Use full controls for this device. For doors, gates, blinds and curtains, say “open” or “close”.' };
  }
  if (type === 'brightness' && (devices.some((device) => device.kind !== 'light') || Number(value) < 0 || Number(value) > 100)) return { error: 'Brightness commands need a light and a value from 0 to 100 percent.' };
  if (type === 'temperature' && (devices.some((device) => device.kind !== 'ac') || Number(value) < 18 || Number(value) > 26)) return { error: 'Air conditioning accepts 18 to 26 degrees Celsius.' };
  if (type === 'position' && devices.some((device) => !isPositionDevice(device))) return { error: 'Open and close commands work with blinds, curtains, gates, doors and windows.' };
  const deviceIds = devices.map((device) => device.id);
  const label = devices.length === 1 ? devices[0].name : `${devices.length} devices`;
  if (type === 'power') return { command: { type, deviceIds, on: Boolean(value) }, description: `${label} turned ${value ? 'on' : 'off'}` };
  return { command: { type, deviceIds, value: Number(value) }, description: `${label} ${type === 'position' ? value ? 'opened' : 'closed' : `set to ${value}${type === 'temperature' ? '°C' : '%'}`}` };
}
