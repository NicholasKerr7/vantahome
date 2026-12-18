import { parcelGrade } from './parcelGrade';

type VectorTuple = [number, number, number];

/** Sample the sloping Blender lamp at its diffuser and its pool on the lawn. */
export function solarMount(x: number, yaw: number) {
  // Measure each local depth from the foot of the pole in world X.
  const rise = (offset: number) => parcelGrade(x + offset * Math.sin(yaw)) - parcelGrade(x);
  // Emit 10 mm below the LED insert, aiming slightly inward and just above the grass.
  const position: VectorTuple = [0, 3.868 + rise(-0.45), -0.45];
  const target: VectorTuple = [0, 0.02 + rise(-0.95), -0.95];
  return { position, target };
}
