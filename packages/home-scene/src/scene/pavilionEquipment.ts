import { CapsuleGeometry, TubeGeometry } from 'three';
import { roundedPavilionCurve } from './pavilionCableGeometry';
import type { PavilionGeometryBuilder } from './pavilionGeometry';
import { PAVILION_BATTERY_LEVELS, PAVILION_EQUIPMENT, PAVILION_INDICATORS, type PavilionPoint } from './pavilionLayout';

/** Assemble coordinated appliance housings, shadow reveals and service connections on the shared grid. */
export function addPavilionEquipment(builder: PavilionGeometryBuilder): void {
  addBatteryBank(builder);
  addInverter(builder);
  addWaterStation(builder);
  addWaterHeater(builder);
  addGenerator(builder);
}

/** A continuous mounting spine makes the three individually serviceable cabinets read as one bank. */
function addBatteryBank({ box, cylinder }: PavilionGeometryBuilder): void {
  const [x, , z] = PAVILION_EQUIPMENT['utility-battery'].position;
  box('rubber', [x, 0.94, -1.44], [0.92, 2.13, 0.045], 0.025);
  for (const [index, y] of PAVILION_BATTERY_LEVELS.entries()) {
    box('graphite', [x, y, z - 0.07], [0.88, 0.63, 0.20], 0.045);
    box('cabinet', [x, y, z + 0.015], [0.86, 0.62, 0.29], 0.065);
    // A hairline lower joint and paired fasteners add scale without a busy front face.
    box('metal', [x, y - 0.24, -1.084], [0.68, 0.005, 0.004]);
    box('glass', PAVILION_INDICATORS.battery[index], [0.27, 0.024, 0.006], 0.006);
    for (const side of [-1, 1]) cylinder('metal', [x + side * 0.34, y - 0.21, -1.083], 0.009, 0.005, [Math.PI / 2, 0, 0]);
    // The shared battery feeder reaches each cabinet through short, level glands.
    cylinder('rubber', [-1.605, y, -1.12], 0.022, 0.13, [0, 0, Math.PI / 2]);
    cylinder('metal', [-1.667, y, -1.12], 0.031, 0.025, [0, 0, Math.PI / 2]);
  }
}

/** Layered graphite front, recessed ventilation and concealed lower conduit keep the center uncluttered. */
function addInverter({ add, box, cylinder }: PavilionGeometryBuilder): void {
  const [x, y, z] = PAVILION_EQUIPMENT['utility-energy'].position;
  box('rubber', [x, y, -1.439], [0.89, 1.12, 0.045], 0.035);
  box('metal', [x, y, z - 0.035], [0.81, 1.03, 0.26], 0.05);
  box('graphite', [x, y, z + 0.018], [0.80, 1.02, 0.32], 0.055);
  box('graphite', [x, y + 0.065, -1.045], [0.72, 0.81, 0.032], 0.035);
  box('rubber', [x, 0.61, -1.048], [0.62, 0.085, 0.025], 0.018);
  for (let index = 0; index < 14; index += 1) box('graphite', [x - 0.272 + index * 0.042, 0.61, -1.031], [0.016, 0.056, 0.012], 0.003);
  box('glass', PAVILION_INDICATORS.inverter, [0.32, 0.024, 0.008], 0.005);
  for (const offset of [-0.13, 0.02]) {
    const connectionX = x + offset;
    cylinder('metal', [connectionX, 0.493, -1.29], 0.027, 0.045);
    const points: PavilionPoint[] = [[connectionX, 0.48, -1.29], [connectionX, 0.01, -1.29], [-0.52, 0.01, -1.29], [-0.52, -0.16, -1.29]];
    add('rubber', new TubeGeometry(roundedPavilionCurve(points, 0.07), 32, 0.013, 6, false), [0, 0, 0]);
  }
}

/** Keep plumbing within its own compact service board and tray, clear of the three electrical drops. */
function addWaterStation({ add, box, cylinder }: PavilionGeometryBuilder): void {
  box('stone', [0.26, 0.73, -1.443], [0.76, 1.64, 0.042], 0.018);
  box('graphite', [0.24, -0.13, -1.10], [0.69, 0.14, 0.57], 0.022);
  box('rubber', [0.24, -0.053, -1.10], [0.59, 0.016, 0.47], 0.008);
  add('cabinet', new CapsuleGeometry(0.20, 0.18, 6, 24), [0.24, 0.22, -1.10]);
  box('graphite', [0.24, 0.43, -1.10], [0.39, 0.07, 0.23], 0.012);
  cylinder('graphite', [0.24, 0.55, -1.10], 0.105, 0.29, [0, 0, Math.PI / 2]);
  for (const x of [0.14, 0.19, 0.24, 0.29]) cylinder('metal', [x, 0.55, -1.10], 0.108, 0.008, [0, 0, Math.PI / 2]);
  cylinder('metal', [0.49, 0.86, -1.24], 0.018, 0.77);
  cylinder('metal', [0.245, 1.245, -1.24], 0.018, 0.49, [0, 0, Math.PI / 2]);
  for (const x of [0.02, 0.24]) {
    cylinder('cabinet', [x, 1.015, -1.21], 0.064, 0.32);
    cylinder('graphite', [x, 1.195, -1.21], 0.079, 0.05);
    cylinder('metal', [x, 1.23, -1.21], 0.03, 0.04);
    box('graphite', [x, 1.015, -1.143], [0.043, 0.15, 0.003], 0.008);
  }
  for (const y of [0.66, 1.12]) cylinder('graphite', [0.49, y, -1.24], 0.029, 0.034);
  cylinder('metal', [0.49, 0.79, -1.15], 0.052, 0.025, [Math.PI / 2, 0, 0]);
  cylinder('glass', [0.49, 0.79, -1.132], 0.04, 0.009, [Math.PI / 2, 0, 0]);
  box('metal', [0.49, 0.8, -1.123], [0.004, 0.035, 0.004], 0, [0, 0, -0.65]);
}

/** A slim recessed backing plate and covered pipe drop integrate the heater with the side wall. */
function addWaterHeater({ box, cylinder }: PavilionGeometryBuilder): void {
  box('rubber', [-2.774, 1.13, 0.35], [0.025, 1.05, 0.65], 0.008);
  box('cabinet', [-2.61, 1.13, 0.35], [0.29, 0.95, 0.56], 0.055);
  box('graphite', [-2.451, 1.16, 0.35], [0.014, 0.19, 0.21], 0.004);
  box('glass', PAVILION_INDICATORS.heater, [0.008, 0.11, 0.13], 0.003);
  box('wall', [-2.76, 0.22, 0.35], [0.07, 0.80, 0.40], 0.014);
  for (const z of [0.22, 0.48]) {
    cylinder('metal', [-2.64, 0.35, z], 0.016, 0.64);
    for (const y of [0.13, 0.61]) cylinder('graphite', [-2.64, y, z], 0.028, 0.045);
  }
}

/** A floating cover, deep louvers and brushed perimeter distinguish the quiet generator bay. */
function addGenerator({ box, cylinder }: PavilionGeometryBuilder): void {
  box('stone', [1.85, -0.11, 0.10], [1.86, 0.18, 1.24], 0.025);
  box('rubber', [1.85, -0.012, 0.10], [1.65, 0.015, 1.05], 0.02);
  for (const x of [1.22, 2.48]) for (const z of [-0.23, 0.43]) {
    box('rubber', [x, 0.035, z], [0.15, 0.09, 0.17], 0.015);
    box('metal', [x, 0.079, z], [0.12, 0.025, 0.14], 0.008);
  }
  box('graphite', [1.85, 0.57, 0.10], [1.55, 0.96, 0.96], 0.07);
  box('rubber', [1.85, 1.04, 0.10], [1.49, 0.025, 0.91], 0.008);
  box('graphite', [1.85, 1.085, 0.10], [1.59, 0.065, 0.99], 0.03);
  box('metal', [1.85, 0.16, 0.58], [1.38, 0.012, 0.012], 0.003);
  box('rubber', [2.18, 0.58, 0.589], [0.68, 0.73, 0.018], 0.03);
  for (let index = 0; index < 9; index += 1) box('graphite', [2.18, 0.30 + index * 0.067, 0.610], [0.63, 0.023, 0.03], 0.006, [-0.16, 0, 0]);
  box('rubber', [1.41, 0.56, 0.591], [0.56, 0.79, 0.016], 0.02);
  box('graphite', [1.41, 0.56, 0.606], [0.53, 0.76, 0.022], 0.02);
  box('glass', PAVILION_INDICATORS.generator, [0.27, 0.12, 0.008], 0.008);
  box('metal', [1.62, 0.54, 0.625], [0.018, 0.14, 0.025], 0.005);
  for (const y of [0.22, 0.93]) for (const x of [1.18, 2.53]) cylinder('metal', [x, y, 0.604], 0.009, 0.006, [Math.PI / 2, 0, 0]);
}
