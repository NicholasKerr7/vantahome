import { houseWorldPoint } from './housePose';

/** Transform opposite corners of the authored roof and porch envelope into site space. */
export const HOUSE_SCENE_BOUNDS = {
  min: houseWorldPoint([17.3, -0.36, 1]),
  max: houseWorldPoint([-1, 8, -17.2]),
} as const;
