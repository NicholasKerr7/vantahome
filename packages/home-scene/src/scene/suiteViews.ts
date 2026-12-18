import { groundsViews, gardenViews } from './groundsViews';
import { bedroomWindowViews } from './bedroomWindowViews';
import { isFittedRoom, roomViews } from './roomViews';
import { breakfastView, deckView, familyPassages, kitchenViews, livingViews } from './passageViews';
import { getDevice } from '../data';
import { bathViews } from './guestBath';
import { guestBaths, isGuestRoom, suiteForBath, suiteKey, type GuestBedroomId } from './guestFinishes';
import type { Point } from './interiorBuilder';

interface Lens {
  eye: Point;
  aim: Point;
  portraitEye?: Point;
  portraitAim?: Point;
}

export interface SuiteView extends Lens {
  id: string;
  label: string;
  room: string;
  setting?: 'passage' | 'outdoor';
  markerId?: string;
  windowId?: string;
}

// All viewpoints use floor-local coordinates. The camera applies the floor elevation once.
export const suiteViews: readonly SuiteView[] = [
  {
    id: 'bedroom', label: 'Bedroom', room: 'master',
    eye: [8.5, 1.43, -12.045], aim: [10.08, 1.055, -15.34],
    portraitEye: [9.98, 1.46, -11.97], portraitAim: [10, 1.085, -15.5],
  },
  {
    id: 'lounge', label: 'Lounge', room: 'master',
    eye: [9.14, 1.43, -15.85], aim: [10.54, 1.16, -12.1],
    portraitAim: [10.94, 1.04, -12.1],
  },
  { id: 'vanity', label: 'Vanity', room: 'master', eye: [6.215, 1.375, -14.79], aim: [6.215, 1.24, -11.99] },
  { id: 'wardrobe', label: 'Wardrobe', room: 'master', eye: [6.015, 1.42, -12.6], aim: [6.24, 1.28, -15.56] },
  ...bedroomWindowViews('master'),
  breakfastView,
  { id: 'bath', label: 'Bath', room: 'bath-5', eye: [6.23, 1.38, -13.87], aim: [3.39, 1.23, -13.87] },
  { id: 'shower', label: 'Shower', room: 'bath-5', eye: [4.45, 1.5, -15.67], aim: [3.72, 1.1, -13.13] },
];

// Look along the bed in portrait. In wider views, frame the bed with a window or the reading chair.
const bedroomViews: Record<GuestBedroomId, [Lens, Lens]> = {
  'bedroom-1': [
    { eye: [2.76, 1.43, -11.992], aim: [1.534, 1.09, -15.201], portraitEye: [1.6, 1.396, -12.127], portraitAim: [1.6, 1.095, -15.48] },
    { eye: [2.417, 1.39, -15.234], aim: [1.52, 1.124, -11.869], portraitAim: [1.417, 1.14, -11.863] },
  ],
  'bedroom-2': [
    { eye: [8.986, 1.406, -13.503], aim: [11.73, 1.06, -14.414], portraitEye: [8.981, 1.4, -14.395], portraitAim: [11.93, 1.044, -14.42] },
    { eye: [11.324, 1.38, -13.465], aim: [8.892, 1.204, -14.959] },
  ],
  'bedroom-3': [
    { eye: [6.496, 1.432, -4.17], aim: [5.167, 1.059, -0.997], portraitEye: [5.2, 1.43, -3.99], portraitAim: [5.2, 1.124, -0.746] },
    { eye: [5.895, 1.386, -0.892], aim: [4.87, 1.131, -4.158] },
  ],
  'bedroom-4': [
    { eye: [14.127, 1.4, -3.474], aim: [11.312, 1.062, -4.751], portraitEye: [14.124, 1.4, -4.818], portraitAim: [11.154, 1.071, -4.82] },
    { eye: [11.27, 1.402, -3.36], aim: [14.193, 1.102, -4.428] },
  ],
  'bedroom-5': [
    { eye: [6.445, 1.38, -4.125], aim: [5.117, 1.108, -0.974], portraitEye: [5.15, 1.38, -3.89], portraitAim: [5.15, 1.126, -0.755] },
    { eye: [5.82, 1.39, -0.98], aim: [4.941, 1.168, -4.212] },
  ],
};

/** Build one stable list per physical suite. The shared bathroom never links to a private bedroom. */
const guestViews = new Map<string, SuiteView[]>();
for (const bath of guestBaths) {
  const key = suiteForBath[bath];
  const { eye, aim, showerEye, showerAim } = bathViews[bath];
  const options: SuiteView[] = [];
  if (key !== 'bath-7') {
    const [bed, lounge] = bedroomViews[key];
    const desk = key === 'bedroom-2' || key === 'bedroom-4';
    options.push({ ...bed, id: 'bedroom', label: 'Bedroom', room: key },
      { ...lounge, id: 'lounge', label: desk ? 'Desk' : 'Lounge', room: key });
    options.push(...bedroomWindowViews(key));
  }
  options.push({ eye, aim, id: 'vanity', label: 'Vanity', room: bath }, {
    eye: showerEye, aim: showerAim, id: 'shower', label: bath === 'bath-4' || bath === 'bath-7' ? 'Soak' : 'Shower', room: bath,
  });
  guestViews.set(key, options);
}

// Cache the combined lists so changing a camera never rebuilds the available options.
const sharedViews = {
  family: [...roomViews.family, ...familyPassages],
  gym: [...roomViews.gym, deckView],
  laundry: roomViews.laundry,
};

/** Limit the picker to viewpoints within the current room or its connected suite. */
export function viewsForRoom(room: string | null): readonly SuiteView[] {
  if (room === 'grounds') return groundsViews;
  if (room?.startsWith('lower-')) return gardenViews;
  if (room === 'living') return livingViews;
  if (room === 'kitchen') return kitchenViews;
  if (room && isFittedRoom(room)) return sharedViews[room];
  if (room === 'master' || room === 'bath-5') return suiteViews;
  const key = room && suiteKey(room);
  return key ? guestViews.get(key) ?? [] : [];
}

/** Keep bedroom markers behind the partition out of the vanity and wardrobe views. */
export function inDressingRoom(view?: SuiteView) {
  return view?.room === 'master' && (view.id === 'vanity' || view.id === 'wardrobe');
}

/** The ceiling lifts off in the plan. Keep the controls and light output above the furniture. */
export function onSuiteCeiling(id: string) {
  const device = getDevice(id);
  return Boolean(device && !device.templateDeviceId && device.mount === 'ceiling'
    && (device.roomId.startsWith('lower-') || device.roomId === 'master' || device.roomId === 'bath-5' || isGuestRoom(device.roomId) || isFittedRoom(device.roomId)));
}

/** Match projected marker positions to the devices on the visible side of the dressing wall. */
export function showsSuiteMarker(view: SuiteView | undefined, id: string) {
  if (view?.windowId) return id === view.windowId || id === view.room + '-curtains'
    || (view.windowId === 'master-window' && id === 'master-blinds');
  if (view?.setting) return view.markerId === id;
  return !inDressingRoom(view) || id === 'master-dressing-door';
}
