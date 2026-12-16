import type { InteriorBuilder } from './interiorBuilder';
import { interiorBounds } from './interiorBounds';
import type { FittedRoom } from './roomViews';

const brass = '#bc915c';
const oak = '#744730';
const linen = '#e7dcc9';

/** Run a thin illuminated bronze reveal around the ceiling, clear of the existing fan canopies. */
function ceilingTray(b: InteriorBuilder, room: FittedRoom) {
  const [left, right, back, front] = interiorBounds[room];
  const height = room === 'laundry' ? 2.7964 : 2.5932;
  const border = room === 'laundry' ? 0.163 : 0.295;
  const width = right - left - 2 * border, depth = front - back - 2 * border;
  const x = (left + right) / 2, z = (front + back) / 2;
  const veneer = room === 'gym' ? '#ad8055' : oak;
  for (const sign of [-1, 1]) {
    const edge = z + sign * depth / 2, end = x + sign * width / 2;
    b.box('wood', veneer, [x, height - 0.021, edge], [width + 0.086, 0.042, 0.086]);
    b.box('wood', veneer, [end, height - 0.021, z], [0.086, 0.042, depth - 0.086]);
    b.box('metal', brass, [x, height - 0.046, edge], [width + 0.034, 0.008, 0.034]);
    b.box('metal', brass, [end, height - 0.046, z], [0.034, 0.008, depth - 0.034]);
    b.box('lamp', linen, [x, height - 0.052, edge], [width + 0.012, 0.004, 0.012]);
    b.box('lamp', linen, [end, height - 0.052, z], [0.012, 0.004, depth - 0.012]);
  }
}

/** Frame the existing moving panels from outside their swing, including the terrace double doors. */
function portal(b: InteriorBuilder, x: number, z: number, yaw: number, width: number) {
  b.local(x, z, yaw, () => {
    for (const side of [-1, 1]) {
      b.box('wood', oak, [side * (width / 2 + 0.061), 1.033, 0.016], [0.076, 2.04, 0.032]);
    }
    b.box('wood', oak, [0, 2.096, 0.016], [width + 0.198, 0.086, 0.032]);
    b.box('metal', brass, [0, 2.056, 0.036], [width + 0.198, 0.012, 0.009]);
  });
}

/** Gather a folded linen shade at the head of each east window, leaving the glass unobstructed below. */
function romanShade(b: InteriorBuilder, wall: number, centre: number, width: number) {
  b.box('wood', oak, [wall - 0.043, 2.206, centre], [0.086, 0.091, width + 0.056]);
  for (let i = 0; i < 4; i++) {
    b.box('fabric', linen, [wall - 0.064 + i * 0.009, 2.127 - i * 0.062, centre],
      [0.042, 0.078, width], 0.014);
  }
  b.box('metal', brass, [wall - 0.04, 1.898, centre], [0.028, 0.014, width]);
}

/** Keep trim floor-local so the same shell works in full and room-limited presentations. */
export function finishRoomEnvelope(b: InteriorBuilder, room: FittedRoom) {
  if (b.cutaway) return;
  ceilingTray(b, room);
  if (room === 'family') {
    portal(b, 4.984, -9.344, Math.PI / 2, 1.749);
    portal(b, 12.476, -9.356, -Math.PI / 2, 1.749);
    portal(b, 8.09, -11.55, 0, 0.771);
  } else if (room === 'gym') {
    portal(b, 13.451, -6.969, 0, 1.444);
    portal(b, 12.634, -2.315, Math.PI, 0.682);
    romanShade(b, 14.377, -4.313, 1.61);
  } else {
    portal(b, 14.23, -16.064, 0, 0.834);
    // The second pane ends at the partition. Keep the heading inside the assigned room.
    romanShade(b, 16.506, -15.11, 1.064);
  }
}
