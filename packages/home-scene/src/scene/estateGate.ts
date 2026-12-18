import { Group, Mesh, type Object3D } from 'three';
import site from '../site-layout.json';
import { BRASS, createHouseTrim, GRAPHITE, SHADOW, type HouseTrim } from './houseTrim';

export const GATE_DETAIL = 'estate-sliding-gate';
const gate = site.runtime.gate;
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
