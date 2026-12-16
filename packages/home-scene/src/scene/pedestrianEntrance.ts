import { Group, MathUtils } from 'three';
import site from '../site-layout.json';
import { openingFraction } from './deviceMotion';
import { PEDESTRIAN_GATE_FINS } from '../pedestrianGate';
import { BRASS, GRAPHITE, SHADOW, type HouseTrim, createHouseTrim } from './houseTrim';

export const PEDESTRIAN_LEAF = 'seaview-pedestrian-leaf';
const walk = site.runtime.pedestrianGate;
const { leafWidth: width, leafHeight: height, leafDepth: depth } = walk;

/** A low-profile canopy joins the side piers with a lit bronze reveal and a cedar soffit. */
export function addPedestrianPortal(trim: HouseTrim) {
  const x = walk.centerX;
  const z = site.runtime.gate.openingStart[2];
  const span = walk.openingWidth;
  trim.block('metal', SHADOW, [x, 1.858, z], [span, 0.102, 0.525]);
  trim.block('metal', BRASS, [x, 1.904, z], [span, 0.018, 0.54]);
  trim.block('stone', '#a99d8c', [x, 1.95, z], [span, 0.073, 0.531]);
  for (let i = 0; i < 5; i++) {
    trim.block('wood', PEDESTRIAN_GATE_FINS[i].fill, [x, 1.794, z - 0.177 + i * 0.093], [span, 0.026, 0.087]);
  }
  trim.block('lamp', '#f3ce98', [x, 1.788, z - 0.244], [span - 0.08, 0.021, 0.028]);
  trim.gradient('road', [x, 1.296, z - 0.001], span, 1.01, 'wash', 0.31);
  trim.gradient('floor', [x, site.driveway.elevation + 0.012, z + 0.32], span, 1.73, 'pool', 0.43);
  for (const sign of [-1, 1]) {
    trim.block('metal', GRAPHITE, [x + sign * (span / 2 - 0.008), 0.79, z + 0.104],
      [0.016, 1.98, 0.139]);
  }
  for (const y of [0.045, 0.683, 1.402]) {
    trim.block('metal', BRASS, [walk.pivot[0] + 0.033, y, walk.pivot[2]], [0.066, 0.123, 0.055]);
  }
}

/** Construct the two-sided leaf in hinge space. Positive yaw takes the pull handle into the garden. */
export function createPedestrianLeaf(): Group {
  const leaf = new Group();
  leaf.name = PEDESTRIAN_LEAF;
  leaf.position.fromArray(walk.pivot);
  const trim = createHouseTrim();
  const frame = 0.053;
  const centre = -width / 2;
  const inner = height - 2 * frame;
  for (const x of [-frame / 2, -width + frame / 2]) {
    trim.block('metal', GRAPHITE, [x, height / 2, 0], [frame, inner, depth]);
  }
  for (const y of [frame / 2, height - frame / 2]) {
    trim.block('metal', GRAPHITE, [centre, y, 0], [width, frame, depth]);
  }
  // Vertical fins echo the driveway gate. A wider dark stile frames the satin-bronze pull.
  const stile = 0.175;
  const pitch = (width - 2 * frame - stile) / PEDESTRIAN_GATE_FINS.length;
  for (const [i, { fill }] of PEDESTRIAN_GATE_FINS.entries()) {
    const x = -frame - (i + 0.5) * pitch;
    trim.block('wood', fill, [x, height / 2, 0], [pitch - 0.012, inner, 0.047], 0.12);
    trim.block('wood', '#c98f61', [x + pitch * 0.34, height / 2, -0.028], [0.006, inner, 0.004], 0.12);
  }
  const pull = -width + frame + stile / 2;
  trim.block('metal', '#29292e', [pull, height / 2, 0], [stile, inner, 0.066]);
  trim.block('metal', BRASS, [pull + stile / 2, height / 2, 0], [0.012, inner, 0.07]);
  for (const side of [-1, 1]) {
    trim.block('metal', '#cea570', [pull, 0.948, side * 0.105], [0.033, 0.86, 0.033]);
    for (const y of [0.597, 1.299]) {
      trim.block('metal', BRASS, [pull, y, side * 0.062], [0.03, 0.033, 0.065]);
    }
    for (const y of [frame + 0.008, height - frame - 0.008]) {
      trim.block('metal', BRASS, [centre, y, side * 0.034], [width - 2 * frame, 0.016, 0.008]);
    }
  }
  trim.build(leaf);
  return leaf;
}

/** Bound the swing to a quarter turn and settle exactly at the stored position, even on a rapid reversal. */
export function pedestrianAngle(level: number, current?: number, delta = 0): number {
  const goal = openingFraction(level) * Math.PI / 2;
  if (current === undefined || Math.abs(current - goal) < 0.0005) return goal;
  return MathUtils.damp(current, goal, 5.8, Math.min(Math.max(delta, 0), 0.07));
}
