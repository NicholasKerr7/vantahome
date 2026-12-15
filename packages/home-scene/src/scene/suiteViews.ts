// Eye and aim are measured from the upper finished floor, including the open spa threshold.
export const suiteViews = [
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
  { id: 'bath', label: 'Bath', room: 'bath-5', eye: [6.23, 1.38, -13.87], aim: [3.39, 1.23, -13.87] },
  { id: 'shower', label: 'Shower', room: 'bath-5', eye: [4.45, 1.5, -15.67], aim: [3.72, 1.1, -13.13] },
] as const;
export type SuiteView = typeof suiteViews[number];

/** Keep bedroom markers behind the partition out of the vanity and wardrobe views. */
export function inDressingRoom(view?: SuiteView) {
  return view?.id === 'vanity' || view?.id === 'wardrobe';
}

/** The ceiling lifts off in the plan. Keep the controls and light output above the furniture. */
export function onSuiteCeiling(id: string) {
  return id === 'master-light' || id === 'master-smoke' || id === 'bath-5-light' || id === 'bath-5-fan';
}

/** Match projected marker positions to the devices on the visible side of the dressing wall. */
export function showsSuiteMarker(view: SuiteView | undefined, id: string) {
  return !inDressingRoom(view) || id === 'master-dressing-door';
}
