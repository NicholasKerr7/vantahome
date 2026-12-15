import { PlaneGeometry, type Group } from 'three';
import { createPavilionGeometryBuilder, pavilionBlock, type PavilionGeometryBuilder } from './pavilionGeometry';
import { pavilionPlanPoint, type PavilionPoint } from './pavilionLayout';

interface Downlight {
  position: PavilionPoint;
  radius: number;
}

/** Recess apertures by zone. The shared lamp state drives these and the original room light. */
export const PAVILION_DOWNLIGHTS: readonly Downlight[] = [
  ...[1050, 2760, 4800].map((x) => ({ position: pavilionPlanPoint(x, 2100, 2494), radius: 0.054 })),
  ...[647, 2210, 3430, 4840, 6420, 9025].map((x) => ({ position: pavilionPlanPoint(x, 485, 3009), radius: 0.042 })),
  ...[6540, 8910].flatMap((x) => [1270, 3380].map((y) => ({ position: pavilionPlanPoint(x, y, 3009), radius: 0.043 }))),
];

/** Keep the equipment-room lintels and shutter cassette on the removable side of the cut. */
function addUpperWalls(builder: PavilionGeometryBuilder): void {
  const block = pavilionBlock(builder);
  block('frame', 54, 907, 2540, 5829, 4078, 3010, 4);
  block('rubber', 61, 898, 2540, 5824, 911, 2998);
  for (let i = 0; i < 6; i += 1) {
    const bottom = 2580 + i * 62;
    block('frame', 68, 886, bottom, 5824, 900, bottom + 47);
  }
  block('bronze', 59, 880, 2543, 5812, 901, 2554);
  block('frame', 5710, 880, 2540, 5900, 1000, 3010);
  block('frame', 5829, 3800, 2540, 5900, 3900, 3010);
  for (const [left, right, lintel] of [[190, 2730, 2300], [2850, 3750, 2200], [3870, 5710, 2200]]) {
    block('frame', left, 920, lintel, right, 1030, 2540, 5);
    for (let z = lintel + 15; z < 2510; z += 26) {
      block('rubber', left + 4, 897, z, right - 4, 925, z + 13);
    }
    block('bronze', left + 5, 891, lintel, right - 5, 926, lintel + 13);
  }
  block('frame', 192, 1030, 2301, 2728, 1170, 2535, 12);
}

/** The slender graphite cap and its continuous warm soffit span all three bays. */
function addCanopy(builder: PavilionGeometryBuilder): void {
  const block = pavilionBlock(builder);
  block('frame', 0, 0, 3045, 9700, 4100, 3210, 7);
  block('rubber', 15, 18, 3020, 9685, 4080, 3048);
  block('bronze', 0, -1, 3162, 9700, 1, 3174);
  block('bronze', 0, -1, 3053, 9700, 1, 3063);
  block('bronze', 9699, 0, 3162, 9701, 4100, 3174);
  block('frame', 0, 0, 3010, 9700, 74, 3048, 2);
  for (let i = 0; i < 60; i += 1) {
    const x = 94 + i * 158.5;
    block('oak', x, 93, 3011, x + 155, x < 5900 ? 885 : 4060, 3021);
  }
  for (const { position: [x, y, z], radius } of PAVILION_DOWNLIGHTS) {
    const inner = radius === 0.054;
    const height = inner ? 0.044 : 0.008;
    builder.cylinder('rubber', [x, y + height / 2 + 0.001, z], inner ? 0.065 : 0.068, height);
  }
}

/** Match the 100 mm perimeter, two rows and nine columns of the architectural roof study. */
function addSolarArray(builder: PavilionGeometryBuilder): void {
  const block = pavilionBlock(builder);
  for (const y of [530, 1600, 2480, 3550]) block('rubber', 128, y, 3210, 9572, y + 40, 3240);
  for (let column = 0; column < 9; column += 1) {
    const x = 100 + column * 1057.5;
    for (const y of [100, 2060]) {
      // A solid backing only 4 mm below the cells wins the depth test at property scale.
      // Frame the glass with a 13 mm rim and point the underside away from the sky.
      for (const edge of [x, x + 1027]) block('metal', edge, y, 3240, edge + 13, y + 1940, 3290);
      for (const edge of [y, y + 1927]) block('metal', x + 13, edge, 3240, x + 1027, edge + 13, 3290);
      const top = pavilionPlanPoint(x + 520, y + 970, 3290);
      const underside = pavilionPlanPoint(x + 520, y + 970, 3240);
      builder.add('solar', new PlaneGeometry(1.014, 1.914), top, [-Math.PI / 2, 0, 0]);
      builder.add('metal', new PlaneGeometry(1.014, 1.914), underside, [Math.PI / 2, 0, 0]);
    }
  }
}

/** Remove the whole roof as a single unit when opening an overhead equipment view. */
export function createPavilionRoof(): Group {
  const builder = createPavilionGeometryBuilder();
  addUpperWalls(builder);
  addCanopy(builder);
  addSolarArray(builder);
  return builder.finish('pavilion-solar-roof');
}
