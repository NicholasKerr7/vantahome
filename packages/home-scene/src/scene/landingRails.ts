import type { Object3D } from 'three';
import { BRASS, GRAPHITE } from './houseTrim';
import type { Point } from './interiorBuilder';
import { retireParts } from './stairShell';

type RailBlock = (finish: 'metal' | 'wood', tint: string, centre: Point, size: Point) => void;

/** Replace the ten old bars/posts in the ground-floor batch. Keep the upper balcony unbroken. */
export function fitLandingRails(model: Object3D, block: RailBlock, height: number) {
  retireParts(model, 'ground--bronze', [16.53, 16.59, -0.01, 1.1, -10.49, -7.02]);
  // A metre-wide passage lines up with the dining doors, between the tea table and planter.
  const x = 16.56;
  const railTop = height - 0.07;
  for (const [start, end] of [[-10.46, -9.141], [-8.051, -7.05]]) {
    for (const z of [start, end]) {
      block('metal', GRAPHITE, [x, railTop / 2, z], [0.065, railTop, 0.065]);
      block('metal', BRASS, [x, railTop - 0.022, z], [0.068, 0.024, 0.068]);
    }
    const centre = (start + end) / 2;
    const bars = Math.round(railTop / 0.172);
    for (let i = 1; i < bars; i++) {
      block('metal', GRAPHITE, [x, i * railTop / bars, centre], [0.024, 0.026, end - start]);
    }
    block('wood', '#925935', [x, height - 0.035, centre], [0.095, 0.07, end - start + 0.08]);
  }
}
