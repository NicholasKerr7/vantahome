import { getRoom } from '../data';
import type { SuiteView } from './suiteViews';

// Camera coordinates are floor-local. The shared views never introduce a room grant or create a device.
type PassageView = SuiteView & { setting: 'passage' | 'outdoor' };

/** Keep the original starting camera when a room gains a choice of adjoining spaces. */
function originalView(room: 'living' | 'kitchen', label: string): SuiteView {
  const { eye, look } = getRoom(room);
  return { id: room, room, label, eye, aim: look };
}

export const livingViews: readonly SuiteView[] = [
  { ...originalView('living', 'Living'), portraitEye: [5.85, 1.41, -7.67], portraitAim: [8.08, 1.05, -10.18] },
  {
    id: 'arrival', label: 'Arrival', room: 'living', setting: 'outdoor', markerId: 'entry-door',
    eye: [1.106, 1.48, -9.184], aim: [4.754, 1.16, -9.31],
    portraitEye: [0.628, 1.39, -9.305], portraitAim: [4.74, 1.143, -9.31],
  },
  {
    id: 'ascent', label: 'Stairs', room: 'living', setting: 'passage',
    eye: [9.515, 1.535, -6.32], aim: [5.608, 1.943, -5.755],
    portraitEye: [9.71, 1.435, -6.413], portraitAim: [5.627, 2.114, -6.026],
  },
  {
    id: 'sculpture', label: 'Turn', room: 'living', setting: 'passage',
    eye: [5.254, 2.96, -5.132], aim: [8.049, 3.408, -5.825],
    portraitEye: [5.147, 2.866, -5.33], portraitAim: [7.647, 3.523, -5.673],
  },
  {
    id: 'foyer', label: 'Hall', room: 'living', setting: 'passage', markerId: 'hall-storage-door',
    eye: [9.704, 1.444, -6.813], aim: [8.69, 1.274, -4.812],
    portraitEye: [8.881, 1.405, -6.945], portraitAim: [8.503, 1.325, -4.74],
  },
  {
    id: 'gallery', label: 'Gallery', room: 'living', setting: 'passage',
    eye: [6.475, 1.45, -10.972], aim: [7.62, 1.3, -12.668],
  },
];

export const kitchenViews: readonly SuiteView[] = [
  { ...originalView('kitchen', 'Kitchen'), portraitEye: [13.81, 1.55, -10.14], portraitAim: [15.46, 1.14, -13.27] },
  { id: 'dining', label: 'Dining', room: 'kitchen', eye: [10.56, 1.57, -10.26], aim: [12.48, 1.11, -8.65] },
  {
    id: 'loggia', label: 'Loggia', room: 'kitchen', setting: 'outdoor', markerId: 'kitchen-terrace-door',
    eye: [15.74, 1.32, -7.255], aim: [15.552, 1.047, -10.059],
    portraitEye: [15.618, 1.329, -7.238], portraitAim: [15.574, 1.053, -10.232],
  },
];

export const familyPassages: readonly PassageView[] = [
  {
    id: 'landing', label: 'Landing', room: 'family', setting: 'passage',
    eye: [9.87, 1.382, -5.151], aim: [5.58, 0.545, -5.87],
    portraitEye: [9.473, 1.422, -5.04], portraitAim: [5.38, 0.78, -5.553],
  },
  {
    id: 'hall', label: 'Hall', room: 'family', setting: 'passage', markerId: 'upper-storage-door',
    eye: [10.296, 1.465, -6.029], aim: [8.828, 1.247, -3.431],
    portraitEye: [9.435, 1.39, -5.983], portraitAim: [8.777, 1.308, -3.38],
  },
  {
    id: 'balcony', label: 'Balcony', room: 'family', setting: 'outdoor', markerId: 'family-balcony-door',
    eye: [4.123, 1.365, -8.36], aim: [3.733, 0.912, -10.947],
    portraitEye: [3.883, 1.317, -8.216], portraitAim: [3.773, 0.873, -10.86],
  },
  {
    id: 'terrace', label: 'Terrace', room: 'family', setting: 'outdoor', markerId: 'family-terrace-door',
    eye: [13.408, 1.485, -8.109], aim: [15.102, 0.928, -11.3],
    portraitEye: [13.66, 1.454, -8.272], portraitAim: [15.131, 0.937, -11.258],
  },
];

export const breakfastView: PassageView = {
  id: 'breakfast', label: 'Breakfast', room: 'master', setting: 'outdoor', markerId: 'master-terrace-door',
  eye: [13.124, 1.415, -12.978], aim: [14.982, 0.934, -14.841],
  portraitEye: [13.181, 1.39, -12.706], portraitAim: [14.898, 0.927, -14.649],
};

export const deckView: PassageView = {
  id: 'sundeck', label: 'Deck', room: 'gym', setting: 'outdoor', markerId: 'gym-terrace-door',
  eye: [15.96, 1.482, -12.986], aim: [14.72, 0.932, -8.562],
  portraitEye: [15.725, 1.488, -12.61], portraitAim: [15.118, 0.858, -8.165],
};
