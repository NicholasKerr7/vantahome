import { LatheGeometry, Vector2 } from 'three';
import type { PavilionGeometryBuilder } from './pavilionGeometry';
import { PAVILION_EQUIPMENT, PAVILION_INDICATORS, type PavilionPoint } from './pavilionLayout';

const ACROSS: PavilionPoint = [0, 0, Math.PI / 2];
const FORWARD: PavilionPoint = [Math.PI / 2, 0, 0];

/** Keep all plumbing on the wet side of the new partition, leaving the standby bay fully open. */
export function addPavilionWaterEquipment(builder: PavilionGeometryBuilder): void {
  addPressureSet(builder);
  addFiltrationBank(builder);
  addWaterHeater(builder);
  addDrain(builder);
}

/** Spin a short profile to round the shoulders of the tank without adding extra meshes. */
function addPressureSet({ add, box, cylinder }: PavilionGeometryBuilder): void {
  const [x, , z] = PAVILION_EQUIPMENT['utility-water'].position;
  box('graphite', [x, -0.1515, z], [0.74, 0.097, 0.62], 0.018);
  box('metal', [x, -0.101, z], [0.724, 0.02, 0.604], 0.006);
  const profile = [
    new Vector2(0, 0), new Vector2(0.194, 0), new Vector2(0.238, 0.018), new Vector2(0.256, 0.062),
    new Vector2(0.256, 0.407), new Vector2(0.238, 0.451), new Vector2(0.194, 0.469), new Vector2(0, 0.469),
  ];
  add('teal', new LatheGeometry(profile, 28), [x, -0.091, z]);
  for (const y of [-0.019, 0.312]) cylinder('metal', [x, y, z], 0.259, 0.023);
  box('rubber', [x, 0.392, z + 0.012], [0.4, 0.048, 0.315], 0.015);
  cylinder('frame', [x, 0.502, z - 0.01], 0.101, 0.458, ACROSS);
  for (let i = 0; i < 9; i += 1) cylinder('metal', [x - 0.183 + 0.045 * i, 0.502, z - 0.01], 0.105, 0.009, ACROSS);
  box('cabinet', [x, 0.51, z + 0.153], [0.335, 0.16, 0.125], 0.018);
  box('glass', [x, 0.51, z + 0.218], [0.172, 0.058, 0.008]);
}

/** A triple filter bank with a common manifold and an engraved mechanical gauge. */
function addFiltrationBank({ box, cylinder }: PavilionGeometryBuilder): void {
  const [x, , z] = PAVILION_EQUIPMENT['utility-water'].position;
  const pipeZ = z - 0.328;
  const filterZ = z - 0.278;
  box('frame', [x + 0.0625, 1.18, z - 0.454], [0.955, 0.90, 0.019], 0.006);
  for (const y of [0.655, 1.38]) {
    cylinder('metal', [x + 0.07, y, pipeZ], 0.025, 0.86, ACROSS);
    for (const offset of [-0.21, 0.02, 0.25, 0.44]) cylinder('bronze', [x + offset, y, pipeZ], 0.035, 0.05, ACROSS);
  }
  for (const offset of [-0.21, 0.02, 0.25]) {
    const tap = x + offset;
    cylinder('bronze', [tap, 1.016, pipeZ], 0.021, 0.748);
    cylinder('cabinet', [tap, 0.968, filterZ], 0.084, 0.428);
    for (const y of [0.817, 1.142]) cylinder('metal', [tap, y, filterZ], 0.086, 0.014);
    cylinder('teal', [tap, 1.203, filterZ], 0.099, 0.08);
    box('glass', [tap, 0.971, filterZ + 0.084], [0.029, 0.237, 0.008]);
    box('metal', [tap, 0.966, filterZ + 0.09], [0.009, 0.16, 0.004]);
  }
  const feed = x + 0.43;
  cylinder('metal', [feed, 0.59, pipeZ], 0.022, 1.58);
  cylinder('metal', [feed, 0.99, pipeZ + 0.058], 0.087, 0.14, FORWARD);
  cylinder('cabinet', [feed, 0.99, pipeZ + 0.13], 0.076, 0.005, FORWARD);
  box('teal', [feed + 0.018, 1.011, pipeZ + 0.136], [0.006, 0.057, 0.005], 0, [0, 0, -0.72]);
}

/** WH1 faces inward from the right wall, with the indicator on its recessed negative-X face. */
function addWaterHeater({ box, cylinder }: PavilionGeometryBuilder): void {
  const [x, y, z] = PAVILION_EQUIPMENT['utility-water-heater'].position;
  box('frame', [x + 0.152, y, z], [0.067, 0.892, 0.49], 0.01);
  box('cabinet', [x, y, z], [0.29, 0.95, 0.56], 0.055);
  const [screenX, screenY, screenZ] = PAVILION_INDICATORS.heater;
  box('glass', [screenX + 0.012, screenY, screenZ], [0.025, 0.372, 0.25], 0.008);
  for (const offset of [-0.125, 0.135]) {
    cylinder('bronze', [x - 0.035, 0.23, z + offset], 0.019, 0.86);
    for (const h of [-0.037, 0.556]) cylinder('metal', [x - 0.035, h, z + offset], 0.03, 0.058);
  }
}

/** Inset wet-bay drain with a flush slotted cover. */
function addDrain({ box, cylinder }: PavilionGeometryBuilder): void {
  cylinder('metal', [2.2, -0.1975, 0.9], 0.087, 0.005);
  for (let i = -3; i <= 3; i += 1) box('rubber', [2.2, -0.194, 0.9 + i * 0.017], [0.104, 0.002, 0.006]);
}
