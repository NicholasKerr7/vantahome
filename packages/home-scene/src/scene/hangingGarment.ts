import { BufferGeometry, Float32BufferAttribute } from 'three';
import type { InteriorBuilder } from './interiorBuilder';

/** Shape the collar, shoulders and slightly flared hem around a hanger, with shallow folds down the cloth. */
export function hangingGarment(b: InteriorBuilder, x: number, z: number, colour: string, hem: number) {
  const positions: number[] = [], indices: number[] = [];
  const rings = [[1.969, 0.031, 0.068], [1.916, 0.033, 0.081], [1.846, 0.048, 0.226],
    [1.688, 0.044, 0.231], [hem + 0.12, 0.049, 0.207], [hem, 0.056, 0.218]];
  const steps = 16;
  for (const [row, [y, width, depth]] of rings.entries()) {
    for (let i = 0; i < steps; i++) {
      const angle = Math.PI * 2 * i / steps;
      const fold = 0.009 * Math.sin(angle * 5) * row / rings.length;
      positions.push(x + (width + fold) * Math.cos(angle), y + fold, z + depth * Math.sin(angle));
      if (row === 0) continue;
      const a = row * steps + i, next = row * steps + (i + 1) % steps;
      indices.push(a - steps, next - steps, a, next - steps, next, a);
    }
  }
  const cloth = new BufferGeometry();
  cloth.setAttribute('position', new Float32BufferAttribute(positions, 3));
  cloth.setIndex(indices);
  b.mesh('fabric', colour, cloth);
  b.tube('metal', '#c69b61', [
    [x, 1.936, z], [x, 1.998, z], [x, 2.024, z + 0.022],
    [x, 2.049, z], [x, 2.024, z - 0.022],
  ], 0.004);
}
