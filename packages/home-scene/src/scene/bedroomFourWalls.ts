import type { BufferGeometry } from 'three';
import type { InteriorBuilder } from './interiorBuilder';
import { WALL_IVORY } from './interiorMaterials';
import { PLAN_WALL_HEIGHT } from './planSection';

/** Match an exported end face and its 5 mm bevel, allowing for float rounding in both house meshes. */
function atEnd(value: number, end: number) {
  return Math.abs(value - end) < 0.006;
}

/**
 * Align the existing ground-floor wall ends on a presentation copy. Both exports share the same
 * X/Z survey lines. Moving the whole bevel preserves the plaster normals and the section edge.
 */
export function alignBedroomFourWalls(geometry: BufferGeometry) {
  const positions = geometry.getAttribute('position');
  for (let i = 0; i < positions.count; i++) {
    const x = positions.getX(i), z = positions.getZ(i);
    if (x < 9.19 || x > 10.43) continue;
    // A101. Continue the bedroom wall past D09 and butt both cupboard fronts into its inside face.
    if (x > 10.19 && x < 10.36 && atEnd(z, -6.3)) {
      positions.setZ(i, z - 1.37);
    } else if (atEnd(x, 10.42) && z > -7.08 && z < -6.22) {
      positions.setX(i, x - 0.068);
    }
    // The bath partition duplicates the bedroom wall and its last 134 mm run through D14.
    if (x > 10.19 && x < 10.36 && atEnd(z, -3.15)) {
      positions.setZ(i, z + 1.027);
    }
    // Stop the end of the hall cupboard at the corridor face, clear of the perpendicular D14 leaf.
    if (atEnd(x, 10.276) && z > -3.23 && z < -3.07) {
      positions.setX(i, x - 0.076);
    }
    // Recess the opposite return behind D15. Preserve its clearance to the neighbouring cabinet.
    if (x > 9.27 && x < 9.43 && atEnd(z, -3.15)) positions.setZ(i, z + 0.076);
  }
}

/** Close the two independent cupboards without crossing the dining or bedroom door openings. */
export function addBedroomFourPartitions(builder: InteriorBuilder) {
  const height = builder.cutaway ? PLAN_WALL_HEIGHT : 2.7964;
  const plaster = builder.cutaway ? '#ffffff' : WALL_IVORY;
  // D09 opens to dining on the east. The D12 bifold opens into the bedroom on the west.
  builder.box('matte', plaster, [11.5, height / 2, -6.648], [0.152, height, 0.544]);
  // Lap the offsets behind both hall cupboard jambs, outside the door sweeps.
  builder.box('matte', plaster, [10.124, height / 2, -2.998], [0.152, height, 0.152]);
  builder.box('matte', plaster, [9.236, height / 2, -3.018], [0.076, height, 0.112]);
  // The full-height veranda already owns this garden return. The floor plan has no veranda shell.
  if (builder.cutaway) {
    builder.box('matte', plaster, [14.553, height / 2, -6.648], [0.152, height, 0.544]);
  }
}
