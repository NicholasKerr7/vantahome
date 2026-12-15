import { BufferGeometry, CylinderGeometry, Float32BufferAttribute } from 'three';
import type { InteriorBuilder, Point } from './interiorBuilder';

const centreX = 12.4;
const centreZ = -8.775;
const floor = 0.012;
const tabletop = 0.787;
const bronze = '#ba8b55';
const walnut = '#69422e';
const espresso = '#422b22';
const boucle = '#a5a47e';
const ivory = '#e4d8c2';
type Section = [radius: number, height: number][];
type Station = (across: number, height: number, out: number) => Point;

/** Each place faces the centre. Local +Z runs away from the table, towards the chair back. */
function station(x: number, z: number, yaw: number): Station {
  const sin = Math.sin(yaw), cos = Math.cos(yaw);
  return (u, y, v) => [centreX + x + u * cos + v * sin, y, centreZ + z + v * cos - u * sin];
}

/** Sweep a closed upholstery section around the occupant. Lower the sides into curved armrests. */
function curvedBack(at: Station, profile: Section): BufferGeometry {
  const positions: number[] = [], indices: number[] = [];
  const steps = 16, rows = profile.length;
  for (let i = 0; i <= steps; i++) {
    const angle = (2 * i / steps - 1) * 1.69;
    const side = Math.sin(angle), back = Math.cos(angle);
    const rise = 0.207 + 0.234 * Math.max(0, back) ** 1.28;
    for (const [offset, t] of profile) {
      const radius = 0.243 + t * 0.012 + offset;
      positions.push(...at(side * radius, 0.405 + rise * t, back * radius * 0.87 + 0.043 * t));
    }
    if (!i) continue;
    for (let j = 0; j < rows; j++) {
      const a = (i - 1) * rows + j, d = (i - 1) * rows + (j + 1) % rows;
      indices.push(a, a + rows, d + rows, a, d + rows, d);
    }
  }
  // Duplicate end rings so the two cut faces have crisp edges against the soft upholstery.
  for (const end of [0, steps]) {
    const start = positions.length / 3;
    positions.push(...positions.slice(end * rows * 3, (end + 1) * rows * 3));
    for (let i = 1; i < rows - 1; i++) {
      if (end) indices.push(start, start + i + 1, start + i);
      else indices.push(start, start + i, start + i + 1);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setIndex(indices);
  geometry.computeVertexNormals();
  return geometry;
}

/** A bent walnut shell cradles the padded liner above a turned seat and splayed, brass-tipped legs. */
function chair(b: InteriorBuilder, at: Station, yaw: number) {
  for (const side of [-1, 1]) {
    for (const depth of [-1, 1]) {
      const foot = at(side * 0.176, floor, depth * 0.17 - 0.034);
      const ferrule = at(side * 0.173, 0.058, depth * 0.165 - 0.034);
      b.rod('metal', bronze, foot, ferrule, 0.016, 7);
      b.rod('wood', espresso, ferrule, at(side * 0.14, 0.397, depth * 0.12 - 0.034), 0.018, 7);
    }
  }
  const seat = at(0, 0.37, -0.036);
  b.lathe('wood', walnut, seat, [[0, 0], [0.2, 0], [0.231, 0.025], [0.231, 0.05], [0, 0.05]], 20, [1, 1, 0.96], yaw);
  b.lathe('fabric', boucle, seat, [
    [0, 0.046], [0.206, 0.046], [0.226, 0.057], [0.232, 0.082], [0.222, 0.104], [0.19, 0.12], [0, 0.126],
  ], 20, [1, 1, 0.97], yaw);
  b.mesh('wood', walnut, curvedBack(at, [
    [-0.021, 0], [0.002, 0], [0.008, 0.042], [0.01, 0.921], [0.004, 0.959], [-0.016, 0.959],
  ]));
  b.mesh('fabric', boucle, curvedBack(at, [
    [-0.013, 0.104], [-0.006, 0.925], [-0.012, 0.983], [-0.028, 1], [-0.047, 0.977],
    [-0.057, 0.903], [-0.065, 0.521], [-0.056, 0.143], [-0.042, 0.104],
  ]));
}

/** Hand-thrown porcelain and folded linen set on a thin dark charger at each seat. */
function placeSetting(b: InteriorBuilder, at: Station, yaw: number) {
  const base = at(0, tabletop, 0);
  b.drum('wood', espresso, at(0, tabletop + 0.004, 0), [0.308, 0.008, 0.308], 1, 0, 24);
  b.lathe('matte', '#f4e9d4', base, [
    [0, 0.008], [0.088, 0.008], [0.14, 0.024], [0.14, 0.03], [0.122, 0.03], [0.09, 0.016], [0, 0.016],
  ], 24);
  b.box('fabric', '#7d795c', at(0, tabletop + 0.028, 0.007), [0.08, 0.016, 0.178], 0, yaw);
  b.box('metal', bronze, at(0, tabletop + 0.038, 0.002), [0.084, 0.005, 0.026], 0, yaw);
  for (const side of [-1, 1]) {
    b.box('metal', bronze, at(side * 0.173, tabletop + 0.003, 0.03), [0.011, 0.006, 0.129], 0, yaw);
    b.box('metal', bronze, at(side * 0.173, tabletop + 0.003, -0.064), [0.023, 0.006, 0.065], 0, yaw);
  }
}

/** A chamfered limestone ellipse floats over two fluted walnut pedestals with bronze shoes. */
function diningTable(b: InteriorBuilder) {
  for (const side of [-1, 1]) {
    const x = centreX + 0.433 * side;
    b.drum('metal', bronze, [x, floor + 0.024, centreZ], [0.356, 0.048, 0.356]);
    b.drum('wood', espresso, [x, 0.387, centreZ], [0.35, 0.658, 0.35], 0.75);
    for (let i = 0; i < 24; i++) {
      const a = i * Math.PI / 12;
      const u = Math.cos(a), v = Math.sin(a);
      b.rod('wood', walnut, [x + u * 0.17, 0.061, centreZ + v * 0.17],
        [x + u * 0.126, 0.715, centreZ + v * 0.126], 0.0165, 6);
    }
    b.drum('metal', bronze, [x, 0.711, centreZ], [0.329, 0.024, 0.329]);
  }
  b.drum('wood', espresso, [centreX, 0.728, centreZ], [1.842, 0.016, 0.901], 1, 0, 48);
  b.lathe('stone', '#d8c6ac', [centreX, tabletop, centreZ], [
    [0, -0.053], [0.915, -0.053], [0.987, -0.034], [0.992, -0.027], [0.992, -0.007], [0.983, 0], [0, 0],
  ], 52, [1, 1, 0.51]);

  // The low ceramic centrepiece leaves a clear view between diners and up to the pendant.
  b.lathe('matte', '#4a4137', [centreX, tabletop, centreZ], [
    [0, 0], [0.071, 0], [0.097, 0.035], [0.105, 0.095], [0.093, 0.142], [0.041, 0.177],
    [0.038, 0.208], [0.031, 0.208], [0.03, 0.169], [0, 0.165],
  ], 18);
  b.plant([centreX, tabletop + 0.173, centreZ], 0.27, 0.435);
}

/** Turned pottery with a slim cast foot, tucked behind the outward-opening terrace doors. */
function cornerPlanter(b: InteriorBuilder) {
  const x = 14.133, z = -10.063;
  b.drum('metal', bronze, [x, 0.032, z], [0.255, 0.04, 0.255]);
  b.lathe('stone', ivory, [x, 0.05, z], [
    [0, 0], [0.119, 0], [0.151, 0.061], [0.165, 0.253], [0.154, 0.307], [0.14, 0.308], [0.134, 0.275],
  ], 24);
  b.drum('matte', '#352a23', [x, 0.33, z], [0.279, 0.016, 0.279]);
  b.plant([x, 0.336, z], 0.939, 0.549);
}

/** The ridged brass horizon is cast in relief over a dark patinated roundel. */
function horizonRelief(b: InteriorBuilder, centre: number) {
  const midpoint = 1.518;
  for (const [radius, depth, tint] of [[0.584, -10.336, bronze], [0.563, -10.319, '#37322e'], [0.546, -10.301, '#766957']] as const) {
    const disc = new CylinderGeometry(radius, radius, 0.028, 48);
    disc.rotateX(Math.PI / 2).translate(centre, midpoint, depth);
    b.mesh('metal', tint, disc);
  }
  const sun = new CylinderGeometry(0.109, 0.122, 0.031, 40);
  sun.rotateX(Math.PI / 2).translate(centre + 0.178, midpoint + 0.211, -10.275);
  b.mesh('metal', '#e1af65', sun);
  for (let i = -17; i <= 17; i++) {
    const u = i * 0.029;
    const lower = -Math.sqrt(0.515 ** 2 - u * u);
    const upper = 0.125 * Math.cos(7 * u + 1.7) - 0.044;
    const tint = i % 3 === 0 ? '#c6995e' : '#a97846';
    b.box('metal', tint, [centre + u, midpoint + (lower + upper) / 2, -10.274],
      [0.018, upper - lower, 0.029], 0, 0.22);
  }
}

/** Suspended picture lighting and a bronze-edged stone panel frame the dining gallery. */
function diningWalls(b: InteriorBuilder) {
  const x = 12.84;
  b.box('wood', espresso, [x, 1.443, -7.117], [2.686, 2.58, 0.031]);
  b.box('stone', '#c9b69d', [x, 1.443, -7.128], [2.052, 2.551, 0.026]);
  for (const side of [-1, 1]) {
    for (let i = 0; i < 6; i++) {
      b.box('wood', walnut, [x + side * (1.058 + i * 0.049), 1.441, -7.145], [0.034, 2.54, 0.055]);
    }
    b.box('metal', bronze, [x + side * 1.015, 1.442, -7.145], [0.011, 2.536, 0.014]);
  }
  b.art([x, 1.54, -7.143], 1.619, 1.073, Math.PI, 1);
  b.box('wood', walnut, [x, 0.877, -7.19], [1.927, 0.063, 0.113], 0.009);
  b.box('metal', bronze, [x, 2.181, -7.191], [1.298, 0.034, 0.115]);
  b.box('lamp', '#ffd496', [x, 2.162, -7.227], [1.242, 0.007, 0.032]);

  const centre = 11.55;
  b.box('wood', espresso, [centre, 1.435, -10.403], [1.79, 2.546, 0.042]);
  for (let i = -21; i <= 21; i++) {
    b.box('wood', i % 3 ? walnut : '#76513b', [centre + i * 0.041, 1.435, -10.37], [0.029, 2.538, 0.035]);
  }
  horizonRelief(b, centre);
}

/** Centre six places under the existing pendant, retaining the storage swing and terrace passage. */
export function addDiningRoom(b: InteriorBuilder) {
  diningTable(b);
  for (const side of [-1, 1]) {
    const along = side > 0 ? 0 : Math.PI;
    for (const seat of [-1, 1]) {
      chair(b, station(0.42 * seat, side * 0.642, along), along);
      placeSetting(b, station(0.398 * seat, side * 0.259, along), along);
    }
    const end = side * Math.PI / 2;
    chair(b, station(side * 1.145, 0, end), end);
    placeSetting(b, station(side * 0.731, 0, end), end);
  }
  cornerPlanter(b);
  if (!b.cutaway) diningWalls(b);
}
