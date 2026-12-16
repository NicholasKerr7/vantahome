import { Group, Mesh, type Object3D } from 'three';
import site from '../site-layout.json';
import { BRASS, createHouseTrim, GRAPHITE, SHADOW, type HouseTrim } from './houseTrim';

export const GATE_DETAIL = 'estate-sliding-gate';
const gate = site.runtime.gate;
const walk = site.runtime.pedestrianGate;
const wheelOffset = gate.width * 0.377;
const brassHighlight = '#d9b477';
const cedar = ['#9c5c37', '#8b5031', '#915438', '#ae7147', '#885032', '#995833'];

/** Draw solid inlaid strokes in the XY plane; from the road positive X runs to the left. */
function inlay(trim: HouseTrim, x: number, y: number, z: number, points: readonly number[],
  width: number, tint: string, lit = false) {
  for (let i = 2; i < points.length; i += 2) {
    const x0 = points[i - 2], y0 = points[i - 1], x1 = points[i], y1 = points[i + 1];
    trim.block(lit ? 'lamp' : 'metal', tint, [x - (x0 + x1) / 2, y + (y0 + y1) / 2, z],
      [Math.hypot(x1 - x0, y1 - y0) + width * 0.42, width, 0.012], 0, Math.atan2(y1 - y0, x0 - x1));
  }
}

/** A small faceted house-and-V crest rides with the leaf. It has no independent device state. */
function addCrest(trim: HouseTrim) {
  trim.block('metal', '#29282b', [0, 0, 0], [0.764, 1.405, 0.084]);
  for (const side of [-1, 1]) {
    trim.block('metal', BRASS, [side * 0.366, 0, 0], [0.016, 1.41, 0.101]);
    for (const face of [-1, 1]) {
      const depth = face * 0.05;
      inlay(trim, 0, 0, depth, [side * 0.239, 0.039, 0, 0.272], 0.028, brassHighlight);
      inlay(trim, 0, 0, depth, [side * 0.204, 0.011, side * 0.151, -0.113, 0, -0.268], 0.015, BRASS);
      inlay(trim, 0, 0, depth, [side * 0.14, 0.058, 0, -0.126], 0.042, brassHighlight, true);
      inlay(trim, 0, 0, depth, [side * 0.044, 0.077, 0, 0.122], 0.013, brassHighlight);
    }
  }
  for (const face of [-1, 1]) {
    trim.gradient(face < 0 ? 'road' : 'rear', [0, 0, face * 0.043], 0.722, 0.97, 'pool', 0.12);
    trim.block('lamp', brassHighlight, [0, 0.042, face * 0.052], [0.061, 0.061, 0.013], 0, Math.PI / 4);
  }
}

/** Fit the framed slider to the vehicle opening, leaving its track and the entry reader aligned. */
export function createEstateGate(): Group {
  const detail = new Group();
  detail.name = GATE_DETAIL;
  const trim = createHouseTrim();
  const half = gate.width / 2;
  const frame = 0.096;
  const slatTop = gate.height / 2 - frame;
  for (const sign of [-1, 1]) {
    trim.block('metal', '#302f35', [0, sign * (slatTop + frame / 2), 0], [gate.width, frame, gate.depth]);
    trim.block('metal', '#302f35', [sign * (half - 0.046), 0, 0], [0.092, 2 * slatTop, gate.depth]);
    trim.block('metal', BRASS, [0, sign * (slatTop - 0.008), 0], [gate.width - 0.185, 0.016, gate.depth - 0.003]);
    const count = gate.slatCount / 2;
    const pitch = (half - 0.486) / count;
    for (let index = 0; index < count; index++) {
      const x = sign * (0.394 + (index + 0.5) * pitch);
      // Broader boards frame the monogram. Slim ends retain sightlines through the gate.
      const metal = index < 2 || index >= count - 4;
      const width = pitch * (metal ? 0.54 : 0.79);
      trim.block(metal ? 'metal' : 'wood', metal ? GRAPHITE : cedar[index % cedar.length],
        [x, 0, 0], [width, slatTop * 2 - 0.032, 0.088], sign * 0.21);
      if (!metal) trim.block('wood', '#bb8053', [x + sign * (width / 2 - 0.014), 0, -0.052],
        [0.009, slatTop * 2 - 0.033, 0.006], sign * 0.21);
    }
    for (const index of [2, count - 4]) {
      trim.block('metal', BRASS, [sign * (0.394 + index * pitch), 0, 0], [0.014, slatTop * 2 - 0.032, 0.11]);
    }
    trim.block('metal', SHADOW, [sign * wheelOffset, -0.81, 0], [0.18, 0.034, 0.091]);
  }
  addCrest(trim);
  trim.build(detail);
  return detail;
}

/** End the old full-width rail at the centre pier so the side gate opens onto bare pavers. */
export function fitGateTrack(landscape: Object3D, detail: Group) {
  const hardware = landscape.getObjectByName('landscape-Site_Gate_metal');
  if (!(hardware instanceof Mesh)) return;
  // The GLB batches the straight rail with the motor and reader. Only its outer end moves.
  const geometry = hardware.geometry.clone();
  const vertices = geometry.getAttribute('position');
  const stop = gate.openingStart[0] - 0.02;
  for (let i = 0; i < vertices.count; i++) {
    if (vertices.getX(i) < stop && Math.abs(vertices.getZ(i) - gate.position[2]) < 0.025) {
      vertices.setX(i, stop);
    }
  }
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
  hardware.geometry = geometry;
  hardware.material = hardware.material.clone();
  detail.add(hardware);
}

/** Move the exported wheels inwards without squeezing the tyres or modifying the shared GLB. */
export function fitMovingGate(leaf: Object3D) {
  const authored = leaf.getObjectByName('gate-Site_Gate_metal');
  if (authored) {
    authored.visible = false;
    // Invisible meshes still participate in raycasting, including the old span across the pedestrian entrance.
    authored.layers.disableAll();
  }
  const finish = createEstateGate();
  const wheels = leaf.getObjectByName('gate-Site_Rubber');
  if (wheels instanceof Mesh) {
    const geometry = wheels.geometry.clone();
    const vertices = geometry.getAttribute('position');
    const originalOffset = 2.5;
    for (let i = 0; i < vertices.count; i++) {
      const x = vertices.getX(i);
      vertices.setX(i, x + Math.sign(x) * (wheelOffset - originalOffset));
    }
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    wheels.geometry = geometry;
    wheels.material = wheels.material.clone();
    finish.add(wheels);
  }
  leaf.add(finish);
  return finish;
}

// Lettering is geometry rather than a browser font or an external texture.
const inscription = [
  [[0.154, 0.183, 0.126, 0.21, 0.035, 0.21, 0, 0.18, 0, 0.139, 0.032, 0.111, 0.12, 0.099, 0.151, 0.07, 0.151, 0.03, 0.12, 0, 0.03, 0, 0, 0.026]],
  [[0.147, 0.21, 0, 0.21, 0, 0, 0.147, 0], [0, 0.106, 0.119, 0.106]],
  [[0, 0, 0.086, 0.21, 0.172, 0], [0.031, 0.071, 0.143, 0.071]],
  [[0, 0.21, 0.087, 0, 0.174, 0.21]],
  [[0.063, 0, 0.063, 0.21]],
  [[0.147, 0.21, 0, 0.21, 0, 0, 0.147, 0], [0, 0.106, 0.119, 0.106]],
  [[0, 0.21, 0.062, 0, 0.126, 0.172, 0.19, 0, 0.252, 0.21]],
];

/** A low name wall screens the gate pocket and leaves the camera and keypad unobstructed. */
export function addEntrySign(trim: HouseTrim) {
  const x = gate.openingEnd[0] + 2.453;
  const z = gate.openingEnd[2];
  trim.block('stone', '#726554', [x, 0.341, z], [3.73, 1.382, 0.29]);
  for (let row = 0; row < 4; row++) {
    const y = -0.169 + row * 0.343;
    const split = row % 2 ? 0.656 : 0.382;
    for (const [a, b] of [[0, split], [split, 1]]) {
      trim.block('stone', row % 2 ? '#cdbca7' : '#d4c3b0', [x + (a + b - 1) * 1.865, y, z],
        [3.73 * (b - a) - 0.011, 0.334, 0.327]);
    }
  }
  trim.block('metal', SHADOW, [x, 1.043, z], [3.758, 0.056, 0.365]);
  trim.block('stone', '#988d7b', [x, 1.094, z], [3.804, 0.052, 0.391]);
  trim.block('metal', '#3b3939', [x, 0.424, z - 0.171], [2.96, 0.626, 0.048]);
  trim.block('metal', BRASS, [x, 0.101, z - 0.19], [2.96, 0.023, 0.02]);
  trim.block('lamp', '#dfa968', [x, 0.721, z - 0.205], [2.91, 0.016, 0.025]);
  inscription.forEach((letter, index) => {
    for (const line of letter) inlay(trim, x + 1.108 - index * 0.332, 0.312, z - 0.203, line, 0.02, '#efd09a', true);
  });
  trim.gradient('road', [x, 0.417, z - 0.197], 2.96, 0.543, 'pool', 0.19);
}

/** Pair stone piers with slim warm recesses; the original video doorbell stays proud of its face. */
export function addGatePiers(trim: HouseTrim) {
  // The six original keys were baked into the discarded wall coping. Keep the existing reader.
  for (const column of [-1, 0, 1]) {
    for (const y of [0.885, 0.925]) {
      trim.block('stone', '#dad7c6', [gate.openingEnd[0] + 0.15 + column * 0.03, y, gate.openingEnd[2] - 0.26],
        [0.016, 0.016, 0.006]);
    }
  }
  const start = walk.centerX - walk.openingWidth / 2;
  const end = walk.centerX + walk.openingWidth / 2;
  const centre = (end + gate.openingStart[0]) / 2;
  addEntryPier(trim, start - 0.297, 0.594, -1);
  addEntryPier(trim, centre, gate.openingStart[0] - end, 0);
  addEntryPier(trim, gate.openingEnd[0] + 0.297, 0.594, 1);
}

/** Repeat the dressed limestone and recessed light at each jamb, including the shared central pier. */
function addEntryPier(trim: HouseTrim, x: number, width: number, side: number) {
  const z = gate.openingStart[2];
  trim.block('stone', '#786858', [x, 0.74, z], [width - 0.004, 2.18, 0.446]);
  for (let i = 0; i < 6; i++) {
    trim.block('stone', ['#c7b7a1', '#c6b49e', '#d2c0a9'][i % 3],
      [x, -0.156 + i * 0.359, z], [width, 0.351, 0.484]);
  }
  trim.block('metal', SHADOW, [x, -0.222, z], [width + 0.002, 0.25, 0.498]);
  trim.block('metal', GRAPHITE, [x, 1.852, z], [width + 0.004, 0.085, 0.51]);
  trim.block('metal', BRASS, [x, 1.906, z], [width + 0.008, 0.024, 0.518]);
  trim.block('stone', '#918678', [x, 1.952, z], [width + 0.017, 0.073, 0.523]);
  const reveal = x + side * 0.154;
  for (const face of [-1, 1]) {
    trim.block('metal', SHADOW, [reveal, 0.852, z + face * 0.253], [0.132, 1.896, 0.032]);
    trim.block('metal', BRASS, [reveal, 0.852, z + face * 0.271], [0.076, 1.753, 0.013]);
    trim.block('lamp', '#e8c88e', [reveal, 0.852, z + face * 0.281], [0.042, 1.697, 0.015]);
  }
  trim.gradient('road', [x, 0.722, z - 0.244], width + 0.012, 1.92, 'pool', 0.3);
  trim.gradient('floor', [x, -0.271, z - 0.4], 1.68, 0.74, 'pool', 0.38);
}
