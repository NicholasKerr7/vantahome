import { curtainTracks } from './bedroomCurtains';
import { getDevice } from '../data';
import { guestFinish, type GuestBedroomId, type GuestRoomId } from './guestFinishes';
import { interiorBounds } from './interiorBounds';
import type { InteriorBuilder } from './interiorBuilder';

/** Pair the stationary pelmet with the exact rail used by the moving fabric. */
export function addGuestCurtains(b: InteriorBuilder, id: GuestBedroomId) {
  if (b.cutaway) return;
  const p = guestFinish[id];
  for (const [x, z, yaw, length, top] of curtainTracks[id]) {
    b.local(x, z, yaw, () => {
      // The northwest pelmet sits below the AC. Return it against the reveal to cover the top of the glass.
      if (id === 'bedroom-4') b.box('wood', p.wood, [0, 2.065, -0.006], [1.468, 0.112, 0.016]);
      b.box('wood', p.wood, [0, top, 0.096], [length, 0.055, 0.191]);
      b.box('metal', p.bronze, [0, top - 0.019, 0.195], [length, 0.01, 0.01]);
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
