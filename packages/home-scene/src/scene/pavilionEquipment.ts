import { RingGeometry } from 'three';
import type { PavilionGeometryBuilder } from './pavilionGeometry';
import { PAVILION_BATTERY_LEVELS, PAVILION_EQUIPMENT, PAVILION_INDICATORS, PAVILION_SW1, pavilionPlanPoint, type PavilionPoint } from './pavilionLayout';
import { addPavilionWaterEquipment } from './pavilionWaterEquipment';

const FORWARD: PavilionPoint = [Math.PI / 2, 0, 0];
const ACROSS: PavilionPoint = [0, 0, Math.PI / 2];

/** Keep all P06 equipment in shared static batches. Only the authorized overlays carry live status. */
export function addPavilionEquipment(builder: PavilionGeometryBuilder): void {
  addBatteryBank(builder);
  addInverter(builder);
  addAcInterface(builder);
  addSideController(builder);
  addPavilionWaterEquipment(builder);
  addGenerator(builder);
}

/** A small inlaid diamond ties the inverter dial and each ceramic battery face together. */
function addCabinetMark({ box }: PavilionGeometryBuilder, [x, y, z]: PavilionPoint, dark: boolean): void {
  for (const side of [-1, 1]) {
    for (const row of [-1, 1]) {
      box(dark ? 'graphite' : 'cabinet', [x + side * 0.018, y + row * 0.018, z],
        [0.052, 0.008, 0.003], 0, [0, 0, -side * row * Math.PI / 4]);
    }
  }
}

/** Three battery shells share a carrier. Short terminal collars meet the live feeder on the right. */
function addBatteryBank(builder: PavilionGeometryBuilder): void {
  const { box, cylinder } = builder;
  const [x, , z] = PAVILION_EQUIPMENT['utility-battery'].position;
  const face = z + 0.145;
  box('rubber', [x, 0.94, -1.39], [0.752, 2.093, 0.12], 0.018);
  for (const [index, y] of PAVILION_BATTERY_LEVELS.entries()) {
    box('metal', [x, y, z - 0.015], [0.86, 0.62, 0.26], 0.042);
    box('rubber', [x, y, face - 0.041], [0.842, 0.594, 0.058], 0.018);
    box('cabinet', [x, y, face - 0.02], [0.838, 0.582, 0.04], 0.016);
    box('metal', [x, y - 0.214, face + 0.002], [0.752, 0.004, 0.005]);
    box('glass', [x - 0.25, y - 0.15, face + 0.003], [0.17, 0.058, 0.006]);
    box('bronze', [x - 0.275, y - 0.15, face + 0.007], [0.006, 0.035, 0.003]);
    for (let i = 0; i < 16; i += 1) {
      box('graphite', [x - 0.36 + i * 0.016, y + 0.21, face + 0.002], [0.007, 0.043, 0.004]);
    }
    addCabinetMark(builder, [x, y + 0.032, face + 0.003], true);
    box('glass', PAVILION_INDICATORS.battery[index], [0.262, 0.037, 0.008]);
    if (index > 0) cylinder('rubber', [x + 0.495, y, -1.21], 0.016, 0.13, ACROSS);
    cylinder('bronze', [x + 0.432, y, -1.21], 0.03, 0.028, ACROSS);
  }
}

/** The inverter's recessed circular display sits above its status bar and cooling slots. */
function addInverter(builder: PavilionGeometryBuilder): void {
  const { add, box, cylinder } = builder;
  const [x, y, z] = PAVILION_EQUIPMENT['utility-energy'].position;
  const dialY = y + 0.05;
  const face = z + 0.17;
  box('rubber', [x, 0.905, -1.38], [0.656, 1.99, 0.145], 0.016);
  box('metal', [x, y, z], [0.8, 1.02, 0.32], 0.044);
  box('glass', [x, y, face - 0.004], [0.738, 0.95, 0.026], 0.012);
  cylinder('graphite', [x, dialY, face + 0.017], 0.217, 0.022, FORWARD);
  cylinder('glass', [x, dialY, face + 0.032], 0.201, 0.009, FORWARD);
  add('metal', new RingGeometry(0.201, 0.209, 48), [x, dialY, face + 0.038]);
  add('metal', new RingGeometry(0.166, 0.174, 48), [x, dialY, face + 0.04]);
  addCabinetMark(builder, [x, dialY + 0.026, face + 0.041], false);
  box('rubber', PAVILION_INDICATORS.inverter, [0.335, 0.047, 0.009]);
  for (let i = 0; i < 20; i += 1) {
    box('graphite', [x - 0.275 + i * 0.029, y - 0.35, face + 0.012], [0.011, 0.087, 0.008]);
  }
  for (const offset of [-0.096, 0.096]) {
    cylinder('graphite', [x + offset, 0.167, -1.24], 0.02, 0.735);
    for (const h of [-0.09, 0.305]) cylinder('metal', [x + offset, h, -1.24], 0.025, 0.035);
  }
}

/** SW1 is the physical end of the input and load paths, with three inset rows of relay switches. */
function addAcInterface({ box }: PavilionGeometryBuilder): void {
  const [x] = PAVILION_SW1;
  box('rubber', [x, 0.905, -1.38], [0.656, 1.99, 0.145], 0.016);
  box('graphite', PAVILION_SW1, [0.72, 1.36, 0.32], 0.032);
  box('metal', [x, 1.10, -1.075], [0.684, 1.318, 0.036], 0.012);
  box('frame', [x, 1.10, -1.065], [0.664, 1.296, 0.024], 0.008);
  box('glass', [x, 1.23, -1.045], [0.592, 0.602, 0.018], 0.005);
  for (const h of [1.42, 1.245, 1.07]) {
    box('metal', [x, h - 0.072, -1.034], [0.525, 0.005, 0.006]);
    box('grout', [x - 0.2, h, -1.034], [0.071, 0.014, 0.007]);
    for (let i = 0; i < 6; i += 1) {
      const pole = -0.048 + i * 0.054;
      box('graphite', [pole, h, -1.031], [0.044, 0.094, 0.015]);
      box('metal', [pole, h - 0.009, -1.018], [0.026, 0.024, 0.013]);
    }
  }
  for (let i = 0; i < 9; i += 1) {
    box('rubber', [-0.045, 0.543 + i * 0.029, -1.05], [0.37, 0.012, 0.012]);
  }
  box('glass', [0.257, 0.69, -1.046], [0.066, 0.275, 0.02]);
  box('bronze', [0.257, 0.69, -1.032], [0.035, 0.207, 0.032], 0.006);
}

/** The side-mounted EC1 is a passive part of the existing home energy controller. */
function addSideController({ box }: PavilionGeometryBuilder): void {
  box('frame', [-2.727, 1.23, -0.325], [0.111, 0.54, 0.51]);
  box('metal', pavilionPlanPoint(335, 2775, 1450), [0.24, 0.64, 0.58], 0.034);
  box('glass', [-2.497, 1.25, -0.325], [0.023, 0.60, 0.536], 0.007);
  for (let i = 0; i < 6; i += 1) {
    box('metal', [-2.482, 1.069 + 0.055 * i, -0.203 - i * 0.02], [0.006, 0.018, 0.135 + i * 0.04]);
  }
}

/** Standby occupies the covered right bay on its own shallow stone support and isolating foot. */
function addGenerator({ box, cylinder }: PavilionGeometryBuilder): void {
  const [x, , z] = PAVILION_EQUIPMENT['utility-generator'].position;
  const face = z + 0.46;
  box('rubber', [x, -0.197, z], [2.15, 0.006, 1.36]);
  box('stone', [x, -0.145, z], [2.07, 0.11, 1.28], 0.018);
  box('bronze', [x, -0.116, z], [2.078, 0.009, 1.288]);
  box('rubber', [x, -0.02, z], [1.49, 0.14, 0.82], 0.023);
  box('frame', [x, -0.01, z], [1.56, 0.10, 0.88], 0.018);
  box('graphite', [x, 0.43, z], [1.58, 0.826, 0.88], 0.048);
  box('rubber', [x, 0.83, z], [1.584, 0.068, 0.888], 0.018);
  box('bronze', [x, 0.839, z], [1.604, 0.015, 0.906]);
  box('graphite', [x, 0.885, z], [1.62, 0.076, 0.918], 0.025);
  box('frame', [x, 0.922, z], [1.53, 0.026, 0.83], 0.008);
  box('rubber', [x, 0.432, face - 0.02], [1.5, 0.708, 0.022], 0.007);
  box('graphite', [x, 0.432, face - 0.009], [1.488, 0.696, 0.02], 0.006);
  box('rubber', [x - 0.45, 0.43, face + 0.002], [0.52, 0.59, 0.016]);
  for (let i = 0; i < 22; i += 1) {
    box('graphite', [x - 0.45, 0.158 + i * 0.026, face + 0.012], [0.486, 0.011, 0.021], 0, [-0.26, 0, 0]);
  }
  for (const side of [-1, 1]) {
    box('rubber', [x + side * 0.797, 0.435, z], [0.016, 0.63, 0.74]);
    for (let i = 0; i < 22; i += 1) {
      box('graphite', [x + side * 0.815, 0.159 + i * 0.026, z], [0.03, 0.011, 0.716]);
    }
  }
  const [screenX, screenY, screenZ] = PAVILION_INDICATORS.generator;
  box('frame', [screenX, screenY, screenZ - 0.018], [0.75, 0.27, 0.038], 0.01);
  box('glass', [screenX, screenY, screenZ - 0.005], [0.74, 0.25, 0.016], 0.005);
  box('bronze', [x + 0.275, 0.362, face + 0.029], [0.737, 0.014, 0.009]);
  box('bronze', [x + 0.106, 0.49, face + 0.032], [0.004, 0.11, 0.005]);
  box('metal', [x + 0.55, 0.194, face + 0.008], [0.182, 0.068, 0.01]);
  cylinder('rubber', [x + 0.255, 0.702, face + 0.013], 0.027, 0.025, FORWARD);
  cylinder('metal', [x + 0.255, 0.702, face + 0.029], 0.018, 0.006, FORWARD);
}
