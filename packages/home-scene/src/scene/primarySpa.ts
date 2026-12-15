import { PlaneGeometry, Shape, ShapeGeometry } from 'three';
import type { Finish, InteriorBuilder, Point } from './interiorBuilder';
import { brass, linenConsole, soakingBath, toiletry, walnut, waterCloset } from './primarySpaFixtures';

const tubZ = -13.873;
const lightStone = '#d3c2a9';
const darkBronze = '#745338';
const jade = ['#315f59', '#38635b', '#365951', '#40695d', '#29504d'];

/** Fit the four edges of the bath feature between the original pair of west windows. */
function arch(b: InteriorBuilder, x: number, radius: number, finish: Finish, tint: string) {
  const shape = new Shape();
  shape.moveTo(-radius, 0.29);
  shape.lineTo(radius, 0.29);
  shape.lineTo(radius, 1.61);
  shape.absarc(0, 1.61, radius, 0, Math.PI, false);
  shape.closePath();
  const panel = new ShapeGeometry(shape, 24);
  panel.rotateY(Math.PI / 2).translate(x, 0, tubZ);
  b.mesh(finish, tint, panel);
}

/** A bronze fan palm crosses a small sun disc, an inlaid motif designed for the arched jade panel. */
function palmRelief(b: InteriorBuilder) {
  b.drum('metal', '#dbac66', [3.117, 1.789, tubZ - 0.174], [0.418, 0.012, 0.418], 1, [0, 0, Math.PI / 2], 48);
  const base: Point = [3.134, 1.236, tubZ + 0.121];
  b.tube('metal', brass, [[3.136, 0.649, tubZ - 0.134], [3.136, 0.863, tubZ + 0.018],
    [3.134, 1.043, tubZ + 0.106], base], 0.008);
  // A raised midrib catches the light. Taper the crown into the radius of the arch.
  for (let i = -13; i <= 13; i++) {
    const angle = i * 0.099;
    const side = Math.sin(angle), up = Math.cos(angle);
    const reach = (0.739 - side * side * 0.254 + side * 0.107) * (i % 3 ? 1 : 0.89);
    const leaf = new Shape();
    leaf.moveTo(0, 0);
    leaf.quadraticCurveTo(-0.036, reach * 0.62, 0.013, reach);
    leaf.quadraticCurveTo(0.031, reach * 0.43, 0, 0);
    const geometry = new ShapeGeometry(leaf, 5);
    geometry.rotateZ(-angle).rotateY(Math.PI / 2).translate(...base);
    b.mesh('metal', i % 2 ? '#b6955c' : '#cfac67', geometry);
    b.rod('metal', '#e0bd76', base, [base[0] + 0.006, base[1] + reach * up * 0.87,
      base[2] - reach * side * 0.87], 0.0023, 5);
  }
}

/** Set the niche and its slim sconces in a vein-cut surround, below the original ceiling trim. */
function bathWall(b: InteriorBuilder) {
  b.box('stone', lightStone, [3.075, 1.283, tubZ], [0.031, 2.542, 1.92]);
  arch(b, 3.095, 0.714, 'lamp', '#fde3b7');
  arch(b, 3.098, 0.695, 'metal', brass);
  arch(b, 3.101, 0.676, 'matte', '#214a46');
  palmRelief(b);
  for (const side of [-1, 1]) {
    const z = tubZ + side * 0.829;
    b.box('metal', darkBronze, [3.117, 1.51, z], [0.058, 0.32, 0.079], 0.012);
    b.drum('lamp', '#edd8af', [3.155, 1.51, z], [0.051, 0.706, 0.051], 1, 0, 12);
    for (const sign of [-1, 1]) {
      b.drum('metal', brass, [3.155, 1.51 + sign * 0.37, z], [0.058, 0.047, 0.058], 1, 0, 12);
    }
  }
}

/** Return the pale stone below the three sills and leave the original glazing and bronze mullions visible. */
function windowSurrounds(b: InteriorBuilder) {
  for (const z of [-15.23, -12.488]) {
    b.box('stone', lightStone, [3.075, 0.586, z], [0.031, 1.148, 0.780]);
    b.box('stone', lightStone, [3.075, 2.337, z], [0.031, 0.428, 0.780]);
    b.box('stone', lightStone, [3.108, 1.179, z], [0.096, 0.04, 0.799], 0.005);
    for (const edge of [-1, 1]) {
      b.box('metal', brass, [3.08, 1.656, z + edge * 0.395], [0.04, 0.924, 0.018]);
    }
  }
  b.box('stone', lightStone, [4.033, 1.179, -15.901], [0.954, 0.04, 0.114], 0.005);
  for (const side of [-1, 1]) {
    b.box('metal', brass, [4.033 + side * 0.472, 1.655, -15.939], [0.018, 0.912, 0.04]);
  }
}

/** A woven runner lines the dry side of the bath and ends before both wet-room thresholds. */
function bathRunner(b: InteriorBuilder) {
  const x = 4.497;
  b.box('rug', '#cebfa7', [x, 0.016, tubZ], [0.571, 0.008, 1.419]);
  b.box('rug', '#e1d8c5', [x, 0.021, tubZ], [0.547, 0.003, 1.395]);
  for (const edge of [-1, 1]) {
    for (const offset of [0.579, 0.613, 0.647]) {
      b.box('rug', '#839385', [x, 0.023, tubZ + edge * offset], [0.542, 0.002, 0.012]);
    }
  }
}

/** Set matte slip-resistant slabs flush with the entry and run a single linear drain under the rain head. */
function showerFloor(b: InteriorBuilder) {
  b.box('stone', '#736958', [4.015, 0.016, -12.271], [1.91, 0.008, 1.048]);
  for (let column = 0; column < 8; column++) {
    const x = 3.181 + 0.238 * column;
    for (let row = 0; row < 4; row++) {
      b.box('stone', (row + column) % 3 ? '#c5b497' : '#ccbda7',
        [x, 0.022, -12.662 + row * 0.26], [0.235, 0.01, 0.257]);
    }
  }
  b.box('metal', darkBronze, [3.685, 0.028, -11.962], [0.84, 0.004, 0.051]);
  b.box('metal', '#302b24', [3.685, 0.031, -11.962], [0.816, 0.003, 0.024]);
  b.box('metal', brass, [4.015, 0.021, -12.796], [1.91, 0.018, 0.015]);
  for (let i = 0; i < 7; i++) {
    b.box('wood', i % 2 ? walnut : '#936242', [4.642 + i * 0.049, 0.485, -12.209], [0.044, 0.04, 0.701], 0.004);
  }
  for (const z of [-11.982, -12.437]) {
    b.box('metal', darkBronze, [4.801, 0.446, z], [0.331, 0.038, 0.045]);
    b.rod('metal', brass, [4.668, 0.44, z], [4.946, 0.242, z], 0.013);
  }
}

/** A single clear panel guards the bath edge. Leave the right 0.84 m open for walk-in access. */
function showerScreen(b: InteriorBuilder) {
  const top = b.cutaway ? 0.433 : 2.169;
  const z = -12.783;
  const panel = new PlaneGeometry(1.063, top - 0.028).translate(3.596, (top + 0.028) / 2, z);
  b.mesh('pane', '#9dbfbc', panel);
  for (const x of [3.071, 4.126]) {
    b.box('metal', brass, [x, (top + 0.028) / 2, z], [0.013, top - 0.028, 0.017]);
  }
  b.box('metal', brass, [3.598, top, z], [1.069, 0.013, 0.017]);
  for (const x of [3.199, 4.041]) {
    b.box('metal', brass, [x, 0.055, z], [0.072, 0.067, 0.036], 0.004);
  }
  if (b.cutaway) return;
  b.rod('metal', brass, [4.12, 2.113, z], [4.12, 2.113, -11.765], 0.008);
  b.box('metal', brass, [4.12, 2.113, z], [0.039, 0.05, 0.035], 0.004);
  b.box('metal', brass, [3.096, 2.157, z], [0.063, 0.043, 0.038], 0.004);
}

/** Give the shower an individually shaded wall of jade finger tiles, with a lit niche and stone bench return. */
function showerWall(b: InteriorBuilder) {
  const height = b.cutaway ? 0.746 : 2.548;
  b.box('matte', '#142f2b', [4.015, height / 2 + 0.012, -11.756], [1.911, height, 0.021]);
  const rows = b.cutaway ? 2 : 7;
  const pitch = height / rows;
  for (let col = 0; col < 25; col++) {
    const x = 3.0982 + 0.0764 * col;
    for (let row = 0; row < rows; row++) {
      const tint = jade[Math.abs(Math.floor(Math.sin(col * 74 + row * 39) * 147)) % jade.length];
      b.box('matte', tint, [x, 0.012 + pitch * (row + 0.5), -11.773], [0.0738, pitch - 0.003, 0.017]);
    }
  }
  b.box('stone', lightStone, [4.955, height / 2 + 0.012, -12.34], [0.03, height, 1.111]);
  if (b.cutaway) return;
  for (const y of [1.096, 1.509]) {
    b.box('stone', '#e5d9c6', [4.477, y, -11.853], [0.657, 0.026, 0.149], 0.005);
  }
  for (const side of [-1, 1]) {
    b.box('stone', lightStone, [4.477 + side * 0.318, 1.302, -11.853], [0.022, 0.389, 0.149]);
  }
  b.box('lamp', '#ffe3b5', [4.477, 1.49, -11.902], [0.619, 0.013, 0.013]);
  for (const [i, tint] of ['#313e34', '#ad6231', '#482a19'].entries()) {
    toiletry(b, [4.344 + i * 0.106, 1.109, -11.858], tint, 0.171 - 0.021 * i);
  }
}

/** Fit a thin bronze rain disc, twin valves and a handheld wand with a curved hose. */
function showerFittings(b: InteriorBuilder) {
  const x = 3.704;
  b.tube('metal', brass, [[x, 2.297, -11.779], [x, 2.297, -12.081],
    [x, 2.28, -12.244], [x, 2.239, -12.29], [x, 2.188, -12.29]], 0.016);
  b.drum('metal', brass, [x, 2.188, -12.29], [0.374, 0.036, 0.374], 0.95, 0, 36);
  b.drum('metal', '#4d4740', [x, 2.167, -12.29], [0.345, 0.008, 0.345], 1, 0, 36);
  for (let row = -3; row <= 3; row++) for (let col = -3; col <= 3; col++) {
    if (row * row + col * col > 11) continue;
    b.drum('metal', '#bfa375', [x + row * 0.047, 2.161, -12.29 + col * 0.047], [0.009, 0.006, 0.009], 1, 0, 5);
  }
  const outward: Point = [-Math.PI / 2, 0, 0];
  for (const side of [-1, 1]) {
    b.drum('metal', brass, [x + side * 0.089, 1.079, -11.805], [0.117, 0.055, 0.117], 0.85, outward);
    b.box('metal', darkBronze, [x + side * 0.089, 1.106, -11.834], [0.01, 0.085, 0.018]);
  }
  b.rod('metal', brass, [3.388, 1.208, -11.857], [3.388, 1.889, -11.857], 0.011);
  for (const y of [1.218, 1.879]) b.rod('metal', brass, [3.388, y, -11.777], [3.388, y, -11.857], 0.018);
  b.drum('metal', brass, [3.388, 1.544, -11.876], [0.061, 0.071, 0.061], 1, outward, 12);
  b.rod('metal', brass, [3.388, 1.439, -11.863], [3.388, 1.721, -11.958], 0.024, 14);
  b.drum('metal', brass, [3.388, 1.718, -11.967], [0.091, 0.023, 0.091], 1, [-1.92, 0, 0], 20);
  b.drum('metal', '#544436', [3.388, 1.713, -11.98], [0.074, 0.007, 0.074], 1, [-1.92, 0, 0], 20);
  b.drum('metal', brass, [3.816, 0.971, -11.822], [0.059, 0.088, 0.059], 1, outward, 12);
  b.tube('metal', '#907451', [[3.388, 1.44, -11.863], [3.41, 0.856, -11.92],
    [3.486, 0.657, -11.945], [3.585, 0.592, -11.955], [3.683, 0.612, -11.952],
    [3.777, 0.734, -11.924], [3.816, 0.971, -11.849]], 0.009);
}

/** Fit the original upper-floor bathroom in local metres, keeping the central dressing-room portal clear. */
export function addPrimarySpa(b: InteriorBuilder) {
  bathRunner(b);
  soakingBath(b);
  waterCloset(b);
  linenConsole(b);
  showerFloor(b);
  showerWall(b);
  showerScreen(b);
  if (!b.cutaway) {
    windowSurrounds(b);
    bathWall(b);
    showerFittings(b);
  }
}
