export const guestBedrooms = ['bedroom-1', 'bedroom-2', 'bedroom-3', 'bedroom-4', 'bedroom-5'] as const;
export const guestBaths = ['bath-1', 'bath-2', 'bath-3', 'bath-4', 'bath-6', 'bath-7'] as const;
export type GuestBedroomId = typeof guestBedrooms[number];
export type GuestBathId = typeof guestBaths[number];
export type GuestRoomId = GuestBedroomId | GuestBathId;

export interface GuestFinish {
  wood: string;
  bronze: string;
  accent: string;
  mid: string;
  soft: string;
  clay: string;
  ivory: string;
  floor: string;
}

const atlantic = {
  wood: '#714630', bronze: '#d3a460', accent: '#173750', mid: '#32657c',
  soft: '#a0bdc3', clay: '#bc7842', ivory: '#f0e6d5', floor: '#9f7656',
};
const sunset = {
  wood: '#743e29', bronze: '#d39a68', accent: '#81392d', mid: '#b35f43',
  soft: '#e4b9a1', clay: '#ae6a37', ivory: '#f5e8d8', floor: '#b78764',
};
const grove = {
  wood: '#936b46', bronze: '#b99458', accent: '#334b36', mid: '#71825d',
  soft: '#bcc6a7', clay: '#b87b39', ivory: '#eeeadc', floor: '#ae8966',
};
const orchid = {
  wood: '#513432', bronze: '#cfac80', accent: '#482638', mid: '#885167',
  soft: '#d6afb5', clay: '#ae775c', ivory: '#f4e9df', floor: '#89644f',
};
const lagoon = {
  wood: '#ac835c', bronze: '#c7a981', accent: '#19565c', mid: '#518b91',
  soft: '#b9d4ce', clay: '#8581a0', ivory: '#f2ede6', floor: '#c29f78',
};
const amber = {
  wood: '#694732', bronze: '#cb9a56', accent: '#263134', mid: '#545b5b',
  soft: '#b9b4a8', clay: '#ab652e', ivory: '#e9e3d8', floor: '#ada596',
};

// The upper guest bathroom is bath-6. Bath-5 is the existing primary spa, and bath-7 is shared.
export const guestFinish: Record<GuestRoomId, GuestFinish> = {
  'bedroom-1': atlantic, 'bath-1': atlantic,
  'bedroom-2': sunset, 'bath-2': sunset,
  'bedroom-3': grove, 'bath-3': grove,
  'bedroom-4': orchid, 'bath-4': orchid,
  'bedroom-5': lagoon, 'bath-6': lagoon,
  'bath-7': amber,
};

/** Narrow a manifest ID before looking up authored fittings. */
export function isGuestRoom(id: string): id is GuestRoomId {
  return Object.hasOwn(guestFinish, id);
}

// The upstairs bedrooms and bathrooms have different numbers, so keep the doorway mapping explicit.
export const suiteForBath = {
  'bath-1': 'bedroom-1', 'bath-2': 'bedroom-2', 'bath-3': 'bedroom-3',
  'bath-4': 'bedroom-4', 'bath-6': 'bedroom-5', 'bath-7': 'bath-7',
} as const satisfies Record<GuestBathId, GuestBedroomId | 'bath-7'>;

/** Pair rooms by their physical doorway. The shared bath remains its own destination. */
export function suiteKey(id: string): GuestBedroomId | 'bath-7' | undefined {
  if (!isGuestRoom(id)) return undefined;
  return id in suiteForBath ? suiteForBath[id as GuestBathId] : id as GuestBedroomId;
}
