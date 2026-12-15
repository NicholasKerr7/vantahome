import { Mesh, MeshStandardMaterial, RingGeometry, type Group, type Object3D } from 'three';
import { addPavilionEquipment } from './pavilionEquipment';
import { addEntrancePost } from './pavilionFrontage';
import { createPavilionGeometryBuilder, pavilionBlock, type PavilionGeometryBuilder } from './pavilionGeometry';
import { pavilionPlanPoint } from './pavilionLayout';
import { addPavilionRaceways } from './pavilionRaceways';

export { createPavilionDoors, createPavilionShutter } from './pavilionFrontage';
export { createPavilionRoof, PAVILION_DOWNLIGHTS } from './pavilionRoof';

/** A flush movement joint separates paving grids without introducing a step at the standby bay. */
function addPavilionTerrace(builder: PavilionGeometryBuilder): void {
  const block = pavilionBlock(builder);
  block('grout', 0, 0, -200, 9700, 4100, -28, 8);
  block('rubber', 5900, 0, -28, 5920, 4100, 0);
  block('rubber', 10, -2, -146, 9690, 4, -40);
  block('metal', 5, -8, -42, 9695, 2, -24);
  for (const [start, columns, pitch] of [[0, 5, 1180], [5920, 4, 945]]) {
    for (let col = 0; col < columns; col += 1) {
      const x = start + col * pitch;
      for (let y = 0; y < 4100; y += 1025) {
        block('stone', x + 2, y + 2, -28, x + pitch - 2, y + 1023, 0);
      }
    }
  }
  // The inset and four corner medallions designate the independent pad's service area.
  for (const x of [6250, 9340]) {
    block('bronze', x - 4, 414, 0, x + 4, 3552, 2);
    for (const y of [375, 3590]) builder.cylinder('bronze', pavilionPlanPoint(x, y, 3), 0.032, 0.006);
  }
  for (const y of [375, 3590]) block('bronze', 6289, y - 4, 0, 9301, y + 4, 2);
}

/** Separate the electrical and water rooms with full-height returns and a lined rear wall. */
function addServiceRooms(builder: PavilionGeometryBuilder): void {
  const block = pavilionBlock(builder);
  block('frame', 100, 3920, 0, 5800, 4080, 2540, 6);
  for (const [left, right] of [[175, 3740], [3880, 5710]]) {
    const pitch = (right - left) / 4;
    for (let i = 0; i < 4; i += 1) {
      const x = left + i * pitch;
      block('wall', x + 3, 3890, 0, x + pitch - 3, 3925, 2538);
    }
    block('frame', left, 3850, 0, right, 3895, 110);
    block('bronze', left, 3847, 99, right, 3851, 105);
  }
  for (const start of [205, 3470, 3940, 5330]) {
    for (let i = 0; i < 7; i += 1) {
      const x = start + 29 * i;
      block('oak', x, 3820, 110, x + 16, 3891, 2518);
    }
  }
  for (const [left, right] of [[50, 170], [3740, 3880], [5710, 5830]]) {
    block('wall', left, 1025, 0, right, 3940, 2540, 5);
    block('frame', left - 7, 1025, 0, right + 7, 3930, 95);
  }
  for (const x of [130, 3810, 5770]) addEntrancePost(builder, x);
}

/** Machine the bay number and inlaid cabinet mark into the side plaque without a text atlas. */
function addStandbyPlaque(builder: PavilionGeometryBuilder): void {
  const block = pavilionBlock(builder);
  block('frame', 5830, 1810, 1180, 5850, 3110, 1620, 7);
  block('bronze', 5850, 1823, 1190, 5857, 3097, 1198);
  block('bronze', 5850, 2260, 1280, 5860, 2272, 1520);
  const facing: [number, number, number] = [0, Math.PI / 2, 0];
  const zero = new RingGeometry(0.074, 0.095, 24).scale(0.72, 1, 1);
  builder.add('cabinet', zero, pavilionPlanPoint(5852, 1970, 1400), facing);
  for (const height of [1357, 1443]) {
    const arc = new RingGeometry(0.032, 0.052, 18, 1, -2.64, 5.28).scale(1.22, 1, 1);
    builder.add('cabinet', arc, pavilionPlanPoint(5852, 2120, height), facing);
  }
  for (const side of [-1, 1]) {
    for (const row of [-1, 1]) {
      const centre = pavilionPlanPoint(5854, 2680 + side * 48, 1400 + row * 48);
      builder.box('bronze', centre, [0.008, 0.136, 0.018], 0, [row * side * Math.PI / 4, 0, 0]);
    }
  }
}

/** A single bank of 18 bronze fins leaves the entire front and rear of the standby bay open. */
function addStandbyScreen(builder: PavilionGeometryBuilder): void {
  const block = pavilionBlock(builder);
  for (const y of [900, 3800]) {
    block('frame', 5830, y, 0, 5900, y + 100, 2540, 4);
    block('frame', 9560, y, 0, 9660, y + 100, 3010, 5);
    block('rubber', 9558, y - 2, 0, 9660, y + 102, 95);
    block('bronze', 9578, y - 2, 106, 9587, y + 2, 2980);
  }
  for (const bottom of [140, 2770]) {
    block('frame', 9560, 1000, bottom, 9660, 3800, bottom + 60);
    block('bronze', 9659, 1006, bottom + 7, 9661, 3794, bottom + 12);
  }
  for (let fin = 0; fin < 18; fin += 1) {
    const y = 1030 + 160 * fin;
    block('bronze', 9560, y, 200, 9602, y + 42, 2770);
  }
  // Echo the bronze screen on the opposite face of the shared water-room wall.
  for (const start of [1070, 3360]) {
    for (let rib = 0; rib < 12; rib += 1) {
      const y = start + rib * 42;
      block('oak', 5830, y, 132, 5870, y + 21, 2480);
    }
  }
}

/** Batch all permanent surfaces together; cutaway and shutter motion have independent geometry. */
export function createPavilionArchitecture(): Group {
  const builder = createPavilionGeometryBuilder();
  addPavilionTerrace(builder);
  addServiceRooms(builder);
  addStandbyScreen(builder);
  addStandbyPlaque(builder);
  addPavilionEquipment(builder);
  addPavilionRaceways(builder);
  return builder.finish();
}

/** Release only this procedural assembly, including its private mipmapped solar texture. */
export function disposePavilionArchitecture(root: Object3D): void {
  root.traverse((node) => {
    if (!(node instanceof Mesh)) return;
    node.geometry.dispose();
    for (const material of Array.isArray(node.material) ? node.material : [node.material]) {
      if (material instanceof MeshStandardMaterial) material.map?.dispose();
      material.dispose();
    }
  });
}
