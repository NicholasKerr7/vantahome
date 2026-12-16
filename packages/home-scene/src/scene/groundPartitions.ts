import type { BufferGeometry } from 'three';
import type { InteriorBuilder } from './interiorBuilder';
import { WALL_IVORY } from './interiorMaterials';
import { addBedroomOnePartitions, alignBedroomOneWalls } from './bedroomOneStorage';
import { PLAN_WALL_HEIGHT } from './planSection';
import { addBedroomFourPartitions, alignBedroomFourWalls } from './bedroomFourWalls';

/**
 * Correct the ends on a clone of either ground wall batch. The 6 mm test includes each
 * exported bevel. The original coordinates remain available to other presentations.
 */
export function alignGroundWalls(geometry: BufferGeometry) {
  alignBedroomOneWalls(geometry);
  alignBedroomFourWalls(geometry);
  const p = geometry.getAttribute('position');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i);
    // End the bathroom at the new D07 return. The old wall projected 810 mm into the bedroom.
    if (Math.abs(x - 9.5) < 0.006 && Math.abs(z + 12.78) < 0.077) p.setX(i, x - 0.886);
    if (Math.abs(x - 8.69) < 0.077 && Math.abs(z + 12.78) < 0.006) p.setZ(i, z + 0.1995);
    // Butt the back of the southwest closet against the return, leaving the 1.829 m D08 opening.
    if (Math.abs(x - 10.42) < 0.006 && Math.abs(z + 10.51) < 0.077) p.setX(i, x + 0.076);
  }
}

// Both ends of the south passage have an 813 mm opening on the same centre line.
const southEntries = [['bedroom-1', 3.956], ['bedroom-2', 8.69]] as const;

/** Fill the short return and bridge above the doorway while leaving the opening unobstructed. */
function hallEntry(b: InteriorBuilder, x: number) {
  const height = b.cutaway ? PLAN_WALL_HEIGHT : 2.7964;
  b.box('matte', b.cutaway ? '#ffffff' : WALL_IVORY, [x, height / 2, -11.70575], [0.152, height, 0.1235]);
  if (!b.cutaway) b.box('matte', WALL_IVORY, [x, (height + 2.032) / 2, -12.174], [0.152, height - 2.032, 0.813]);
}

/** The two doors at the ends of the hall face one another. Keep the cupboard on the bedroom side. */
function bedroomTwoPartitions(b: InteriorBuilder, isolated: string) {
  const height = b.cutaway ? PLAN_WALL_HEIGHT : 2.7964;
  const plaster = b.cutaway ? '#ffffff' : WALL_IVORY;
  const infill = Math.min(height, 2.032);
  // The old entrance from the living room has a lintel in the full-height model.
  b.box('matte', plaster, [10.02, infill / 2, -11.568], [0.813, infill, 0.152]);
  if (isolated !== 'bedroom-2') {
    // East side of D08 continues past the cupboard back as the short living/dining divider.
    b.box('matte', plaster, [10.42, height / 2, -10.705], [0.152, height, 1.574]);
  }
}

/** Restore only the assigned perimeter for a private plan. No shared recess or fitting is added there. */
export function addGroundPartitions(b: InteriorBuilder, isolated = '', hasFacade = false) {
  for (const [room, x] of southEntries) {
    if (!isolated || isolated === room) hallEntry(b, x);
  }
  if (!isolated || isolated === 'bedroom-1') addBedroomOnePartitions(b, Boolean(isolated), hasFacade);
  if (!isolated || isolated === 'bedroom-2' || isolated === 'living') bedroomTwoPartitions(b, isolated);
  if (!isolated) addBedroomFourPartitions(b);
}
