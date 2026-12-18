import { ROOMS } from '../data';
import { getEntranceCamera } from './siteGeometry';
import type { SuiteView } from './suiteViews';

// Site coordinates are already Y-up and aligned to the revised parcel. The gate
// stays adaptive in CameraRig, the remaining lenses are architectural views only.
const gate = getEntranceCamera(1);
export const groundsViews: readonly SuiteView[] = [
  { id: 'gate', label: 'Entrance', room: 'grounds', eye: gate.position, aim: gate.target },
  {
    id: 'walkout', label: 'Lower terrace', room: 'grounds', setting: 'outdoor',
    eye: [29.5, -0.48, -6.1], aim: [19.9, -1.02, -9.62],
    portraitEye: [31.1, -0.44, -4.68], portraitAim: [19.95, -0.23, -10.56],
  },
];

// Face the garden from the aisle beside the media wall, the near end of the
// kitchen counter and the foot of the bed. The glazing frames each room.
const gardenArrivals: Partial<Record<string, Pick<SuiteView, 'eye' | 'aim'>>> = {
  'lower-lounge': { eye: [3.87, 1.36, -8.96], aim: [1.60, 1.10, -6.05] },
  'lower-kitchen': { eye: [1.61, 1.40, -10.22], aim: [0.20, 1.11, -13.28] },
  'lower-bedroom': { eye: [1.81, 1.33, -4.39], aim: [0.91, 1.01, -1.45] },
};

/** Each entrance changes the active room through the ordinary access-checked room picker. */
const gardenRooms: SuiteView[] = ROOMS.filter(room => room.floor === 'lower').map(({ id, name, eye, look }) => ({
  id, room: id, label: name.replace(/^Garden /, '').replace(/^./, letter => letter.toUpperCase()),
  ...(gardenArrivals[id] ?? { eye, aim: look }),
}));

/** Alternate angles reveal the fittings behind each room's arrival view. */
export const gardenViews: readonly SuiteView[] = [
  ...gardenRooms,
  { id: 'lounge-seating', room: 'lower-lounge', label: 'Seating', eye: [0.4, 1.29, -9.01], aim: [2.86, 1.08, -6.11] },
  { id: 'media-wall', room: 'lower-lounge', label: 'Media wall', eye: [2.78, 1.39, -6.93], aim: [3.345, 1.12, -9.534] },
  { id: 'terrace-doors', room: 'lower-lounge', label: 'Terrace doors', eye: [3.83, 1.42, -7.4], aim: [0.03, 1.25, -7] },
  { id: 'kitchen-appliances', room: 'lower-kitchen', label: 'Appliances', eye: [1.51, 1.34, -12.68], aim: [0.63, 1.15, -10.39] },
  { id: 'laundry-nook', room: 'lower-kitchen', label: 'Laundry nook', eye: [0.22, 1.24, -14.26], aim: [1.34, 0.775, -14.56] },
  { id: 'picture-window', room: 'lower-bedroom', label: 'Picture window', eye: [2.94, 1.47, -3.26], aim: [0.15, 1.32, -2.36] },
  { id: 'ensuite-vanity', room: 'lower-ensuite', label: 'Suite vanity', eye: [3.11, 1.46, -0.91], aim: [2.25, 1.23, -1.43] },
  { id: 'guest-closet', room: 'lower-guest', label: 'Guest wardrobe', eye: [2.48, 1.4, -10.5], aim: [2.48, 1.36, -13.3] },
  { id: 'bath-vanity', room: 'lower-bath', label: 'Guest vanity', eye: [3.03, 1.43, -14.35], aim: [3.05, 1.21, -16] },
];
