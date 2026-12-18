import type { SuiteView } from './suiteViews';
import type { Point } from './interiorBuilder';
import { getDevice, getRoom } from '../data';
import { readLightAppearance } from '../lightAppearance';
import { floorElevation, readDevice, type HouseSceneProps } from './types';

// Keep the existing six-light rendering budget while giving every fill a real device owner.
const ROOM_FILLS = [
  { id: 'living-light', position: [7.6, 2.1, -9], day: 7, night: 4, distance: 9 },
  { id: 'kitchen-light', position: [14.7, 2.1, -12.5], day: 8, night: 4, distance: 6 },
  { id: 'laundry-light', position: [14.5, 2.1, -15.2], day: 5, night: 5, distance: 5 },
  { id: 'family-light', position: [8.3, 2.1, -9.1], day: 9, night: 5, distance: 10 },
  { id: 'master-light', position: [10, 2.2, -14], day: 8, night: 5, distance: 8 },
  { id: 'gym-light', position: [12.5, 2.1, -4.2], day: 7, night: 7, distance: 7 },
] as const;

const gardenFills = ['lounge', 'kitchen', 'bedroom', 'ensuite', 'guest', 'bath'].map(room => {
  const id = 'lower-' + room + '-light';
  const [x, , z] = getDevice(id)!.position;
  return { id, position: [x, 2.16, z], day: 3.5, night: 4.5, distance: room === 'lounge' ? 4.5 : 3 };
});

// Reuse the out-of-view laundry fill. Coordinates are absolute, including upper landings.
const accents: Record<string, Point> = {
  arrival: [3.45, 2.36, -9.28], loggia: [15.54, 2.29, -9.52],
  balcony: [3.71, 5.14, -10.12], terrace: [14.7, 5.17, -11.08],
  breakfast: [14.97, 4.97, -14.74], sundeck: [15.17, 5.12, -9.37],
  ascent: [6.75, 3.48, -6.16], sculpture: [7.57, 3.85, -6.24],
  landing: [6.91, 3.89, -6.12], foyer: [8.86, 2.29, -5.78],
  gallery: [7.07, 2.19, -12.13], hall: [8.89, 5.1, -4.41],
};

/** Use the same source as the trim. A restricted or unpowered circuit contributes no fill. */
function accentFill(lens: SuiteView, states: HouseSceneProps['deviceStates'], night: boolean) {
  const id = lens.setting === 'outdoor' ? 'grounds-light' : lens.id === 'hall' ? 'family-light' : 'living-light';
  const light = readLightAppearance(getDevice(id)!, readDevice(states, id));
  return {
    id: 'passage-accent',
    position: accents[lens.id],
    intensity: light.on ? (night ? 5.5 : 3.6) * light.brightness / 100 : 0,
    color: light.colorHex,
    distance: 5,
  };
}

/** Bind architectural fill to the same power, dimming and color state as its fixture. */
export function roomFillLights({ deviceStates, view, floor, night }: Pick<HouseSceneProps, 'deviceStates' | 'view' | 'floor' | 'night'>, dressing = false, lens?: SuiteView) {
  const full = view === 'exterior' || view === 'immersive';
  const fixtures = view === 'lower' || (view === 'immersive' && floor === 'lower') ? gardenFills : ROOM_FILLS;
  return fixtures.flatMap((fill) => {
    if (view === 'immersive' && fill.id === 'laundry-light' && lens?.setting && accents[lens.id]) {
      return [accentFill(lens, deviceStates, night)];
    }
    const device = getDevice(fill.id)!;
    const room = getRoom(device.roomId);
    if (!full && room.floor !== floor) return [];
    const light = readLightAppearance(device, readDevice(deviceStates, fill.id));
    const elevation = full ? floorElevation(room.floor) : 0;
    // Reuse the suite circuit for the vanity rather than introducing a seventh point light.
    const position = dressing && view === 'immersive' && fill.id === 'master-light' ? [6.215, 2.25, -13.85] : fill.position;
    return [{
      id: fill.id,
      position: [position[0], position[1] + elevation, position[2]] as [number, number, number],
      intensity: light.on ? (night ? fill.night : fill.day) * light.brightness / 100 : 0,
      color: light.colorHex,
      distance: fill.distance,
    }];
  });
}
