import { Color } from 'three';
import { guestFinish, type GuestBathId, type GuestFinish } from './guestFinishes';
import type { InteriorBuilder, Point } from './interiorBuilder';
import { porcelain, toiletry } from './primarySpaFixtures';

export interface ShowerWall {
  width: number;
  depth: number;
  screen: 'left' | 'right' | 'return';
}

const darkTeak = '#442e21';

// The glaze runs in deep vertical fingers, square zellige, alternating strips or broad slabs.
const tileGrid: Record<GuestBathId, [number, number]> = {
  'bath-1': [18, 7], 'bath-2': [7, 17], 'bath-3': [13, 9],
  'bath-4': [7, 4], 'bath-6': [8, 16], 'bath-7': [4, 3],
};

/** Give each bay a distinct glaze and coursing, using a fixed sequence to avoid shimmering on rebuild. */
function wetWall(b: InteriorBuilder, id: GuestBathId, width: number) {
  const [columns, rows] = tileGrid[id];
  const f = guestFinish[id];
  const h = 2.507 / rows, w = (width - 0.008) / columns;
  const palette = [0.025, 0.09, 0.15, 0.25, 0.45].map((value) =>
    '#' + new Color(f.accent).lerp(new Color(f.mid), value).getHexString());
  const height = b.cutaway ? 0.705 : 2.507;
  b.box('matte', '#443e37', [0, height / 2 + 0.017, 0.006], [width - 0.008, height, 0.012]);
  for (let row = 0; row < rows && row * h < height; row++) {
    const tileHeight = Math.min(h, height - row * h);
    for (let col = 0; col < columns; col++) {
      const k = (col * 13 + row * 7 + col * row * 2) % 5;
      const x = (col - (columns - 1) / 2) * w;
      const y = 0.017 + row * h + tileHeight / 2;
      b.box(columns < 8 ? 'stone' : 'matte', palette[k], [x, y, 0.019], [w - 0.003, tileHeight - 0.003, 0.016]);
    }
  }
  for (const side of [-1, 1]) b.box('metal', f.bronze, [side * (width / 2 - 0.011), height / 2 + 0.017, 0.03], [0.012, height, 0.009]);
  if (b.cutaway) return;
  for (const y of [2.339, 2.36]) b.box('metal', f.bronze, [0, y, 0.03], [width - 0.018, 0.006, 0.006]);
}

/** Frame a lit amenity recess in front of the existing wall without cutting the adjacent room. */
function bathShelf(b: InteriorBuilder, f: GuestFinish, x: number) {
  b.box('stone', f.soft, [x, 1.301, 0.042], [0.384, 0.362, 0.028]);
  for (const sign of [-1, 1]) {
    b.box('metal', f.bronze, [x + sign * 0.184, 1.301, 0.101], [0.016, 0.362, 0.14]);
    b.box('stone', f.ivory, [x, 1.301 + sign * 0.172, 0.101], [0.35, 0.018, 0.14]);
  }
  b.box('lamp', '#ffe8ab', [x, 1.46, 0.148], [0.339, 0.008, 0.014]);
  for (const sign of [-1, 0, 1]) toiletry(b, [x + sign * 0.099, 1.138, 0.11],
    sign === 0 ? f.clay : f.accent, sign === 1 ? 0.115 : 0.156);
}

/** A suspended rainfall plate, dual thermostatic controls and a flexible hand shower. */
function rainHead(b: InteriorBuilder, f: GuestFinish, x: number, hand: number, bath: boolean) {
  const brass = f.bronze;
  b.rod('metal', brass, [x, 2.259, 0.025], [x, 2.259, 0.466], 0.016, 12);
  b.rod('metal', brass, [x, 2.259, 0.466], [x, 2.174, 0.466], 0.016, 12);
  b.drum('metal', brass, [x, 2.175, 0.466], [0.324, 0.032, 0.324], 0.91, 0, 32);
  b.drum('metal', '#464344', [x, 2.157, 0.466], [0.299, 0.007, 0.299], 1, 0, 28);
  for (const radius of [0.052, 0.113]) {
    const count = radius > 0.1 ? 16 : 8;
    for (let i = 0; i < count; i++) {
      const t = i * Math.PI * 2 / count;
      b.drum('metal', f.ivory, [x + Math.cos(t) * radius, 2.152, 0.466 + Math.sin(t) * radius], [0.009, 0.005, 0.009], 1, 0, 5);
    }
  }
  for (const offset of [-0.085, 0.085]) {
    b.rod('metal', brass, [x + offset, 1.064, 0.027], [x + offset, 1.064, 0.095], 0.046, 16);
    b.box('metal', f.wood, [x + offset, 1.084, 0.097], [0.008, 0.043, 0.007]);
  }
  if (bath) b.box('metal', brass, [x, 0.768, 0.142], [0.09, 0.03, 0.23]);
  b.rod('metal', brass, [hand, 1.082, 0.071], [hand, 1.935, 0.071], 0.01);
  for (const y of [1.102, 1.914]) b.rod('metal', brass, [hand, y, 0.027], [hand, y, 0.073], 0.014);
  b.rod('metal', brass, [hand, 1.566, 0.074], [hand, 1.566, 0.129], 0.03);
  b.rod('metal', brass, [hand, 1.465, 0.116], [hand, 1.72, 0.172], 0.02);
  b.drum('metal', brass, [hand, 1.758, 0.175], [0.091, 0.03, 0.091], 1, [1.844, 0, 0], 20);
  b.drum('metal', '#424344', [hand, 1.753, 0.192], [0.079, 0.006, 0.079], 1, [1.844, 0, 0], 16);
  const outlet = x + Math.sign(hand - x) * 0.118;
  const hose: Point[] = [[outlet, 1.001, 0.027], [outlet, 0.895, 0.116],
    [(hand + outlet) / 2, bath ? 0.706 : 0.545, 0.13], [hand, 0.915, 0.139], [hand, 1.465, 0.116]];
  b.tube('metal', brass, hose, 0.009);
}

/** The longer east bays take a hollow, rolled-rim soaking bath and a slatted teak caddy. */
function soakingTub(b: InteriorBuilder, f: GuestFinish, depth: number) {
  const z = depth / 2;
  b.drum('metal', f.bronze, [0, 0.043, z], [1.498, 0.062, 0.587], 1, 0, 36);
  b.lathe('matte', porcelain, [0, 0, z], [
    [0, 0.07], [0.269, 0.07], [0.293, 0.078], [0.313, 0.103], [0.356, 0.331],
    [0.372, 0.526], [0.371, 0.565], [0.366, 0.578], [0.342, 0.578],
    [0.337, 0.565], [0.327, 0.484], [0.297, 0.255], [0.248, 0.153], [0, 0.153],
  ], 38, [2.345, 1, 1]);
  b.drum('water', '#bfdfdb', [0, 0.439, z], [1.509, 0.006, 0.644], 1, 0, 36);
  const x = 0.383;
  for (const sign of [-1, 1]) b.box('wood', darkTeak, [x + sign * 0.106, 0.591, z], [0.018, 0.03, 0.742]);
  for (let i = -8; i <= 8; i++) b.box('wood', f.wood, [x, 0.594, z + i * 0.041], [0.199, 0.019, 0.035]);
  b.drum('matte', f.accent, [x, 0.643, z + 0.132], [0.107, 0.08, 0.107]);
  b.drum('metal', f.bronze, [x, 0.688, z + 0.132], [0.11, 0.011, 0.11]);
  for (const dz of [-0.168, -0.042]) b.drum('fabric', f.ivory, [x, 0.662, z + dz], [0.118, 0.234, 0.118], 1, [0, 0, Math.PI / 2], 16);
}

/** A fixed low-iron screen leaves a clear opening opposite the brass upright. */
function divider(b: InteriorBuilder, f: GuestFinish, wall: ShowerWall) {
  const side = wall.screen === 'right' ? 1 : -1;
  const width = wall.screen === 'return' ? 0.864 : wall.width * 0.51;
  const screenX = wall.screen === 'return' ? -wall.width / 2 : side * (wall.width - width) / 2;
  const screenZ = wall.screen === 'return' ? width / 2 : wall.depth - 0.008;
  const yaw = wall.screen === 'return' ? -Math.PI / 2 : 0;
  b.local(screenX, screenZ, yaw, () => {
    b.box('metal', f.bronze, [0, 0.041, 0], [width, 0.022, 0.023]);
    const top = b.cutaway ? 0.384 : 2.131;
    b.box('pane', '#acddd4', [0, (top + 0.052) / 2, 0], [width, top - 0.052, 0.011]);
    b.box('metal', f.bronze, [0, top, 0], [width, 0.012, 0.012]);
    for (const sign of [-1, 1]) b.box('metal', f.bronze, [sign * (width / 2 - 0.006), (top + 0.049) / 2, 0], [0.012, top - 0.049, 0.014]);
  });
}

/** A low shower deck replaces the former bath only where the clear bay is too short for a full tub. */
export function guestShower(b: InteriorBuilder, id: GuestBathId, wall: ShowerWall) {
  const f = guestFinish[id];
  const { width, depth, screen } = wall;
  const tub = screen === 'left';
  b.box('stone', f.ivory, [0, 0.022, depth / 2], [width - 0.008, 0.019, depth - 0.008]);
  if (tub) soakingTub(b, f, depth);
  else b.box('metal', '#49413e', [0, 0.034, 0.127], [width * 0.65, 0.005, 0.044]);
  wetWall(b, id, width);
  divider(b, f, wall);
  if (b.cutaway) return;
  const side = tub ? -1 : 1;
  const centre = side * width * 0.124;
  const hand = centre + side * Math.min(0.311, width * 0.26);
  rainHead(b, f, centre, hand, tub);
  bathShelf(b, f, -side * width * 0.232);
}
