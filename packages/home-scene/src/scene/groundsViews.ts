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
  {
    id: 'lower-lounge', label: 'Lower lounge', room: 'grounds', setting: 'walkout',
    eye: [19.54, -1.61, -8.56], aim: [17.31, -2.02, -11.55],
    portraitEye: [19.42, -1.62, -8.18], portraitAim: [17.42, -2.02, -11.53],
  },
  {
    id: 'lower-kitchen', label: 'Kitchen', room: 'grounds', setting: 'walkout',
    eye: [18.55, -1.55, -2.04], aim: [19.69, -1.99, -5.43],
  },
  {
    id: 'lower-bedroom', label: 'Bedroom', room: 'grounds', setting: 'walkout',
    eye: [18.11, -1.65, -13.05], aim: [18.82, -2.13, -16.3],
  },
  {
    id: 'lower-ensuite', label: 'En suite', room: 'grounds', setting: 'walkout',
    eye: [17.49, -1.52, -15.22], aim: [16.63, -2.38, -16.22],
  },
  {
    id: 'lower-guest', label: 'Guest room', room: 'grounds', setting: 'walkout',
    eye: [17.78, -1.63, -4.62], aim: [16.81, -2.12, -6.7],
  },
  {
    id: 'lower-bath', label: 'Guest bath', room: 'grounds', setting: 'walkout',
    eye: [16.29, -1.56, -3.17], aim: [17.34, -2.03, -1.94],
  },
];
