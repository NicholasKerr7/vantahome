import { guestBedAxes } from './guestBed';
import { getDevice } from '../data';
import type { InteriorBuilder, Point } from './interiorBuilder';
import { addSwivelChair } from './interiorDecor';
import { guestFinish, type GuestBedroomId, type GuestFinish } from './guestFinishes';

// The anchor is the joinery centre, on the finished wall. Local +Z always points into the room.
export const writingWalls: Record<GuestBedroomId, [number, number, number, number]> = {
  'bedroom-1': [2.013, -11.644, Math.PI, 1.68],
  'bedroom-2': [8.766, -14.966, Math.PI / 2, 1.57],
  'bedroom-3': [5.445, -4.496, 0, 1.82],
  'bedroom-4': [14.477, -4.5, -Math.PI / 2, 2.01],
  'bedroom-5': [5.438, -4.398, 0, 1.834],
};

const loungeSeats: Partial<Record<GuestBedroomId, [number, number, number]>> = {
  'bedroom-1': [0.704, -12.27, -0.73],
  'bedroom-3': [3.87, -3.831, -2.32],
  'bedroom-5': [3.93, -3.728, -2.27],
};

/** A double-walled carafe, capped tumblers and a dark inset tray welcome guests. */
function waterService(b: InteriorBuilder, palette: GuestFinish, x: number) {
  b.box('wood', '#472f24', [x, 0.799, 0.246], [0.376, 0.023, 0.217], 0.01);
  b.box('metal', palette.bronze, [x, 0.811, 0.246], [0.352, 0.003, 0.195]);
  b.lathe('glass', palette.mid, [x - 0.092, 0.813, 0.24], [
    [0, 0], [0.061, 0], [0.065, 0.036], [0.063, 0.163], [0.034, 0.191], [0.032, 0.229], [0.036, 0.231], [0.033, 0.234],
  ], 16);
  b.drum('metal', palette.bronze, [x - 0.092, 1.054, 0.24], [0.072, 0.018, 0.072], 1, 0, 16);
  for (const offset of [0.026, 0.121]) {
    b.drum('glass', '#879b95', [x + offset, 0.86, 0.25], [0.072, 0.094, 0.072], 1.1, 0, 12);
    b.drum('wood', palette.wood, [x + offset, 0.91, 0.25], [0.082, 0.006, 0.082], 1, 0, 12);
  }
}

/** Build a small still life of linen-bound books and a sculptural glazed vase. */
function stillLife(b: InteriorBuilder, p: GuestFinish, x: number) {
  b.lathe('matte', p.accent, [-x, 0.787, 0.223], [
    [0, 0], [0.051, 0], [0.091, 0.072], [0.087, 0.161], [0.031, 0.198], [0.035, 0.258],
    [0.029, 0.26], [0.026, 0.23],
  ], 16);
  b.plant([-x, 1.023, 0.223], 0.431, 0.487);
  for (let i = 0; i < 2; i++) {
    const y = 0.806 + i * 0.038;
    const yaw = i === 0 ? -0.07 : 0.19;
    b.box('fabric', i ? p.clay : p.accent, [x, y, 0.248], [0.216, 0.038, 0.258], 0, yaw);
    b.box('matte', p.ivory, [x, y, 0.256], [0.208, 0.027, 0.252], 0, yaw);
  }
}

/** Wood tambour doors frame a recessed writing bay or a full-width hospitality sideboard. */
function consoleWall(b: InteriorBuilder, id: GuestBedroomId, width: number) {
  const p = guestFinish[id];
  const desk = id === 'bedroom-2' || id === 'bedroom-4';
  const half = width / 2;
  const wing = desk ? (width - 0.765) / 2 : width / 2;
  const center = half - wing / 2;
  for (const side of [-1, 1]) {
    b.box('wood', p.wood, [side * center, 0.487, 0.226], [wing - 0.004, 0.542, 0.396], 0.019);
    b.box('wood', '#392a21', [side * center, 0.487, 0.428], [wing - 0.023, 0.51, 0.012]);
    const count = Math.ceil(wing / 0.035);
    for (let i = 0; i < count; i++) {
      const x = side * (half - 0.012 - (i + 0.5) * (wing - 0.024) / count);
      b.box('wood', p.wood, [x, 0.487, 0.439], [(wing - 0.024) / count - 0.005, 0.509, 0.017]);
    }
    b.box('metal', p.bronze, [side * (half - wing + 0.055), 0.538, 0.467], [0.014, 0.212, 0.033]);
    b.box('metal', p.bronze, [side * center, 0.21, 0.22], [wing - 0.036, 0.012, 0.388]);
  }
  b.box('stone', p.ivory, [0, 0.768, 0.241], [width + 0.025, 0.038, 0.482], 0.012);
  if (desk) {
    b.drum('metal', p.bronze, [0, 0.043, 0.57], [0.39, 0.062, 0.39]);
    b.lathe('fabric', p.mid, [0, 0.074, 0.57], [
      [0, 0], [0.222, 0], [0.241, 0.023], [0.234, 0.274], [0.225, 0.305], [0.241, 0.33],
      [0.236, 0.375], [0.21, 0.396], [0, 0.401],
    ]);
    b.drum('metal', p.bronze, [0, 0.381, 0.57], [0.461, 0.008, 0.461]);
  }
  // Keep the tall stems at the window end of the northeast desk, clear of the portrait camera.
  stillLife(b, p, (half - 0.212) * (id === 'bedroom-2' ? -1 : 1));
  if (!desk) waterService(b, p, 0.092);
  if (b.cutaway) return;
  b.box('lamp', '#fed797', [0, 0.732, 0.452], [width - 0.05, 0.008, 0.008]);
  if (id === 'bedroom-4') return; // The writing shelf sits under the real window and AC.
  // Wrap the northwest wall pier in the same timber, including the returns above and below the console.
  if (id === 'bedroom-1') {
    b.box('wood', p.wood, [0, 1.34, 0.013], [width + 0.044, 2.654, 0.024]);
    for (const y of [0.113, 2.591]) {
      b.box('wood', p.wood, [0, y, 0.062], [width + 0.044, 0.151, 0.12]);
      b.box('metal', p.bronze, [0, y, 0.124], [width, 0.011, 0.006]);
    }
  }
  b.box('wood', p.wood, [0, 1.602, 0.02], [width + 0.044, 1.923, 0.04]);
  b.box('fabric', p.soft, [0, 1.625, 0.044], [width - 0.031, 1.774, 0.012]);
  for (const side of [-1, 1]) {
    b.box('lamp', '#ffe1ae', [side * (half - 0.03), 1.627, 0.054], [0.01, 1.74, 0.009]);
  }
  if (id === 'bedroom-5') listeningCorner(b, p);
  else if (id === 'bedroom-3') {
    // Botanical triptych, each leaf individually pressed into the panel.
    for (const index of [-1, 0, 1]) pressedLeaf(b, p, index);
  } else {
    b.art([0, 1.683, 0.055], width * 0.69, 1.189, 0, id === 'bedroom-1' ? 0 : 1);
  }
}

/** Bronze botanical relief on three alternating oak and olive-green panels. */
function pressedLeaf(b: InteriorBuilder, p: GuestFinish, index: number) {
  const x = index * 0.474;
  b.box('metal', p.bronze, [x, 1.688, 0.07], [0.442, 1.14, 0.035]);
  b.box('fabric', index ? p.accent : p.ivory, [x, 1.688, 0.089], [0.418, 1.113, 0.007]);
  const stem = index * 0.19;
  b.rod('metal', p.bronze, [x - stem / 2, 1.244, 0.101], [x + stem / 2, 2.092, 0.101], 0.005);
  for (let i = 0; i < 8; i++) {
    const u = i / 10, side = i % 2 ? 1 : -1;
    b.oval('matte', index ? p.soft : p.mid, [x + (u - 0.5) * stem + side * 0.061, 1.44 + u * 0.794, 0.1],
      [0.061, 0.209 - u * 0.056, 0.015], [0, 0, -side * 0.64]);
  }
}

/** A pearl-sun wall sculpture with overlapping bands suggesting ripples in a lagoon. */
function listeningCorner(b: InteriorBuilder, p: GuestFinish) {
  const axis: Point = [Math.PI / 2, 0, 0];
  b.drum('metal', p.bronze, [0, 1.711, 0.065], [1.295, 0.022, 1.295], 1, axis, 56);
  b.drum('matte', p.accent, [0, 1.711, 0.078], [1.27, 0.014, 1.27], 1, axis, 56);
  b.drum('metal', '#f4d9a5', [0.13, 1.922, 0.091], [0.356, 0.012, 0.356], 1, axis, 36);
  for (let i = 0; i < 12; i++) {
    const y = 1.234 + i * 0.037;
    const r = Math.sqrt(0.59 ** 2 - (y - 1.71) ** 2) - 0.02;
    b.tube('metal', i % 3 ? '#b2d0c6' : p.bronze, [[-r, y, 0.105], [-r * 0.47, y + 0.052, 0.105],
      [r * 0.36, y - 0.024, 0.105], [r, y + 0.043, 0.105]], 0.006);
  }
}

/** Provide a reading chair where the plan allows one, or a fitted desk stool in the two shallower rooms. */
export function addGuestLounge(b: InteriorBuilder, id: GuestBedroomId) {
  const [x, z, yaw, width] = writingWalls[id];
  const p = guestFinish[id];
  b.local(x, z, yaw, () => consoleWall(b, id, width));
  const seat = loungeSeats[id];
  if (seat) addSwivelChair(b, ...seat, [p.accent, p.mid, p.accent, p.soft]);
  if (id === 'bedroom-4') {
    // The compact luggage rack is south of the entry sweep and stops short of the bathroom.
    b.local(11.187, -2.199, Math.PI, () => {
      b.box('wood', p.wood, [0, 0.234, 0.188], [1.038, 0.447, 0.365], 0.018);
      for (let i = -4; i <= 4; i++) {
        b.box('fabric', p.mid, [i * 0.11, 0.494, 0.19], [0.11, 0.094, 0.366], 0.04);
      }
      if (!b.cutaway) b.art([0, 1.493, 0.002], 0.926, 1.307, 0, 1);
    });
  }
}

/** Project furnishings onto the floor without adding real-time shadow lights. */
export function bedroomShadows(id: GuestBedroomId): [number, number, number, number, number, number][] {
  const [x, z, yaw, width] = writingWalls[id];
  const [headX, headZ, angle] = guestBedAxes[id];
  const turn = Math.abs(Math.sin(angle)) > 0.5;
  const bx = headX + 1.26 * Math.sin(angle), bz = headZ + 1.26 * Math.cos(angle);
  const seat = loungeSeats[id];
  const patches: [number, number, number, number, number, number][] = [
    [bx, bz, turn ? 1.034 : 0.801, turn ? 0.801 : 1.034, 0.31, 0.74],
    [x + 0.224 * Math.sin(yaw), z + 0.224 * Math.cos(yaw), turn ? 0.18 : width / 2 - 0.025, turn ? width / 2 - 0.025 : 0.18, 0.245, 0.42],
  ];
  for (const side of ['left', 'right']) {
    const lamp = getDevice(id + '-bedside-' + side);
    if (lamp && lamp.position[1] < 0.9) patches.push([lamp.position[0], lamp.position[2], 0.19, 0.18, 0.16, 0.62]);
  }
  if (seat) patches.push([seat[0], seat[1], 0.235, 0.235, 0.242, 0.68]);
  else patches.push([x + 0.57 * Math.sin(yaw), z, 0.162, 0.162, 0.169, 0.72]);
  if (id === 'bedroom-4') patches.push([11.187, -2.387, 0.5, 0.153, 0.188, 0.61]);
  return patches;
}
