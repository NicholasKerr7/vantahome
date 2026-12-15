import { BufferGeometry, Float32BufferAttribute } from 'three';
import { getDevice } from '../data';
import { guestFinish, type GuestBedroomId, type GuestRoomId } from './guestFinishes';
import { interiorBounds } from './interiorBounds';
import type { InteriorBuilder, Point } from './interiorBuilder';

type WindowRun = [x: number, z: number, yaw: number, width: number, highSill?: boolean];
const windows: Record<GuestBedroomId, WindowRun[]> = {
  'bedroom-1': [[3.1, -16.064, 0, 0.854], [0.076, -13.748, Math.PI / 2, 2.074]],
  'bedroom-2': [[10.6, -16.064, 0, 1.464]],
  'bedroom-3': [[6.883, -0.076, Math.PI, 0.854], [3.159, -2.2, Math.PI / 2, 1.464]],
  'bedroom-4': [[14.477, -4.723, -Math.PI / 2, 1.464, true]],
  'bedroom-5': [[6.835, -0.183, Math.PI, 0.854], [3.254, -2.315, Math.PI / 2, 1.464]],
};

/** A continuous folded textile keeps its fullness near the hem and tapers gently at its brass holdback. */
function drop(b: InteriorBuilder, start: number, width: number, height: number, bottom: number, colour: string, sheer: boolean) {
  const vertices: number[] = [], indices: number[] = [];
  const columns = sheer ? 48 : 24;
  const side = Math.sign(start);
  const hem: Point[] = [];
  for (let row = 0; row <= 8; row++) {
    const down = row / 8;
    const tie = sheer ? 0 : Math.exp(-34 * (down - 0.625) ** 2);
    for (let col = 0; col <= columns; col++) {
      const u = col / columns;
      const phase = u * Math.PI * (sheer ? 23 : 8) + down * 0.47;
      const x = start + (u - 0.5) * width * (1 - tie * 0.47) + side * tie * 0.029;
      const y = height - down * (height - bottom) + 0.008 * down ** 3 * Math.cos(phase);
      const z = (sheer ? 0.071 : 0.165) + (sheer ? 0.015 : 0.037) * Math.sin(phase) * (1 - tie * 0.5);
      vertices.push(x, y, z);
      if (row === 5 && !sheer) hem.push([x, y, z + 0.006]);
      if (row && col) {
        const a = row * (columns + 1) + col;
        indices.push(a, a - 1, a - columns - 1, a - 1, a - columns - 2, a - columns - 1);
      }
    }
  }
  const cloth = new BufferGeometry();
  cloth.setAttribute('position', new Float32BufferAttribute(vertices, 3));
  cloth.setIndex(indices);
  b.mesh(sheer ? 'voile' : 'fabric', colour, cloth);
  if (hem.length) b.tube('metal', '#c39b5f', hem, 0.012);
}

/** Fit the tracks inside the reveals. The southeast window has a writing ledge and an AC unit overhead. */
export function addGuestCurtains(b: InteriorBuilder, id: GuestBedroomId) {
  if (b.cutaway) return;
  const p = guestFinish[id];
  for (const [x, z, yaw, width, highSill] of windows[id]) {
    b.local(x, z, yaw, () => {
      const top = highSill ? 2.027 : id === 'bedroom-5' ? 2.45 : 2.525;
      const edge = width < 1 ? 0.179 : 0.284;
      const bottom = highSill ? 0.933 : 0.036;
      b.box('wood', p.wood, [0, top, 0.096], [width + edge * 1.38, 0.055, 0.191]);
      b.box('metal', p.bronze, [0, top - 0.019, 0.195], [width + edge * 1.38, 0.01, 0.01]);
      drop(b, 0, width + 0.033, top, bottom, p.ivory, true);
      for (const sign of [-1, 1]) drop(b, sign * width * 0.485, edge, top, bottom, p.soft, false);
    });
  }
}

/** Follow each local soffit, avoiding the extractor corner and preserving the original device anchors. */
export function guestCeiling(b: InteriorBuilder, id: GuestRoomId) {
  if (b.cutaway) return;
  const light = getDevice(id + '-light');
  if (!light) return;
  const [left, right, back, front] = interiorBounds[id];
  const x = (left + right) / 2, z = (back + front) / 2;
  const y = light.position[1] + light.dimensions[1] - 0.029;
  const bath = id.startsWith('bath-');
  const inset = bath ? 0.087 : 0.268;
  const p = guestFinish[id];
  const w = right - left - 2 * inset, d = front - back - 2 * inset;
  for (const sign of [-1, 1]) {
    const sx = x + sign * w / 2, sz = z + sign * d / 2;
    b.box('wood', p.wood, [sx, y, z], [0.061, 0.037, d - 0.061]);
    b.box('wood', p.wood, [x, y, sz], [w + 0.061, 0.037, 0.061]);
    b.box('lamp', '#ffdfab', [sx, y - 0.02, z], [0.013, 0.004, d - 0.013]);
    b.box('lamp', '#ffdfab', [x, y - 0.02, sz], [w + 0.013, 0.004, 0.013]);
  }
}
