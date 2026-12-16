import { suiteKey } from './guestFinishes';
import type { SuiteView } from './suiteViews';

export const fittedRooms = ['family', 'gym', 'laundry'] as const;
export type FittedRoom = typeof fittedRooms[number];

/** Narrow a known manifest ID before using its local viewpoints or finish schedule. */
export function isFittedRoom(id: string): id is FittedRoom {
  return fittedRooms.some((room) => room === id);
}

/** The gallery opening connects the family room and gym. Reuse their model on either side. */
export function interiorGroup(id: string) {
  if (id === 'gym' || id === 'family') return 'family';
  if (id === 'laundry') return id;
  return suiteKey(id);
}

// Each preset belongs to one room. No lens enters a different device scope.
// Coordinates are local to each floor, with a narrower composition on portrait screens.
export const roomViews: Record<FittedRoom, readonly SuiteView[]> = {
  family: [
    {
      id: 'cinema', label: 'Cinema', room: 'family',
      eye: [10.99, 1.48, -11.263], aim: [9.11, 1.03, -7.637],
      portraitEye: [9.383, 1.456, -10.432], portraitAim: [9.379, 1.037, -7.39],
    },
    {
      id: 'lounge', label: 'Lounge', room: 'family',
      eye: [10.623, 1.368, -7.752], aim: [8.919, 1.044, -10.548],
      portraitEye: [9.375, 1.36, -7.737], portraitAim: [9.41, 1.086, -10.648],
    },
    {
      id: 'library', label: 'Library', room: 'family',
      eye: [7.427, 1.31, -9.534], aim: [6.23, 1.076, -7.478],
      portraitEye: [6.237, 1.314, -9.681], portraitAim: [6.21, 1.102, -7.353],
    },
  ],
  gym: [
    {
      id: 'studio', label: 'Studio', room: 'gym',
      eye: [10.756, 1.45, -6.79], aim: [12.65, 1.02, -3.58],
      portraitEye: [11.967, 1.41, -6.825], portraitAim: [12.562, 1, -3.46],
    },
    {
      id: 'strength', label: 'Strength', room: 'gym',
      eye: [12.109, 1.417, -5.052], aim: [11.897, 1.094, -2.614],
      portraitEye: [11.491, 1.418, -4.833], portraitAim: [11.457, 1.093, -2.511],
    },
    {
      id: 'cardio', label: 'Cardio', room: 'gym',
      eye: [10.892, 1.245, -3.788], aim: [13.412, 0.924, -4.942],
      portraitEye: [10.783, 1.407, -4.626], portraitAim: [13.533, 0.915, -4.86],
    },
  ],
  laundry: [
    {
      // Start just inside the open passage to show the full height of the stack without clipping its sides.
      id: 'stack', label: 'Stack', room: 'laundry',
      eye: [13.732, 1.144, -13.836], aim: [13.555, 1.002, -15.29],
      portraitEye: [13.692, 1.16, -13.862], portraitAim: [13.172, 1.001, -15.245],
    },
    {
      id: 'linen', label: 'Linen', room: 'laundry',
      eye: [14.489, 1.397, -14.626], aim: [15.652, 1.246, -15.895],
      portraitEye: [15.527, 1.364, -14.61], portraitAim: [15.653, 1.302, -15.94],
    },
  ],
};
