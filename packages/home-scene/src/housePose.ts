/** Positions in the Blender exports and saved indoor placements stay in house-local metres. */
type Point = [number, number, number];

// A half turn followed by this translation seats the garden landing against the existing
// driveway (17.55 -> 2.53) and keeps its centre at z = -8.76. The lot stays in site space.
export const HOUSE_POSE: { position: Point; rotation: Point } = {
  position: [20.08, 0, -17.52],
  rotation: [0, Math.PI, 0],
};

/** Convert between the local plan and the fixed lot. This half turn is its own inverse. */
export function houseWorldPoint([x, y, z]: readonly [number, number, number]): Point {
  return [HOUSE_POSE.position[0] - x, y, HOUSE_POSE.position[2] - z];
}
