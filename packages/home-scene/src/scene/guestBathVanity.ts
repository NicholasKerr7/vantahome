import { Shape, ShapeGeometry } from 'three';
import { guestFinish, type GuestBathId, type GuestFinish } from './guestFinishes';
import type { InteriorBuilder } from './interiorBuilder';
import { porcelain, toiletry } from './primarySpaFixtures';

export type MirrorShape = 'porthole' | 'arch' | 'oval' | 'facet' | 'capsule' | 'chamfer';
const opal = '#ffebc5';
const dark = '#372925';

/** Cut a matching halo, bezel and silver face from the same profile with a constant inset. */
function mirrorProfile(shape: MirrorShape, half: number, inset: number) {
  const w = half - inset;
  const h = (shape === 'porthole' ? half : 0.493) - inset;
  const profile = new Shape();
  if (shape === 'arch' || shape === 'capsule') {
    profile.moveTo(w, h - w);
    profile.absarc(0, h - w, w, 0, Math.PI, false);
    if (shape === 'capsule') profile.absarc(0, w - h, w, Math.PI, Math.PI * 2, false);
    else {
      profile.lineTo(-w, -h);
      profile.lineTo(w, -h);
    }
  } else if (shape === 'facet' || shape === 'chamfer') {
    const corner = shape === 'facet' ? 0.177 - inset * 0.5 : 0.054 - inset * 0.5;
    profile.moveTo(-w + corner, -h);
    for (const [x, y] of [[w - corner, -h], [w, -h + corner], [w, h - corner], [w - corner, h],
      [-w + corner, h], [-w, h - corner], [-w, -h + corner]]) profile.lineTo(x, y);
  } else {
    profile.absellipse(0, 0, w, h, 0, 2 * Math.PI, false, 0);
  }
  profile.closePath();
  return new ShapeGeometry(profile, 28);
}

/** A wall-mounted opal tube and its two turned collars sit outside the mirror's halo. */
function wallLight(b: InteriorBuilder, f: GuestFinish, x: number, h: number) {
  b.box('metal', dark, [x, 1.57, 0.063], [0.044, h * 0.49, 0.059]);
  b.drum('lamp', opal, [x, 1.57, 0.107], [0.044, h, 0.044], 1, 0, 12);
  for (const side of [-1, 1]) b.drum('metal', f.bronze, [x, 1.57 + side * h * 0.5, 0.107], [0.047, 0.023, 0.047], 1, 0, 12);
}

/** Frame each hotel mirror with a stone or glazed panel, a fine border and paired sconces. */
function vanityWall(b: InteriorBuilder, f: GuestFinish, width: number, shape: MirrorShape) {
  const half = Math.min(width * 0.376, 0.384);
  const ribbed = shape === 'arch' || shape === 'oval' || shape === 'capsule';
  b.box(ribbed ? 'stone' : 'matte', ribbed ? f.soft : f.accent, [0, 1.272, 0.017], [width, 2.516, 0.034]);
  for (const side of [-1, 1]) {
    const edge = side * (width / 2 - 0.017);
    b.box('metal', f.bronze, [edge, 1.66, 0.036], [0.009, 1.73, 0.006]);
    if (ribbed) {
      for (let i = 0; i < 4; i++) b.box('wood', f.wood, [edge - side * (0.012 + i * 0.021), 1.66, 0.04], [0.014, 1.735, 0.011]);
    }
    wallLight(b, f, side * (width / 2 - 0.051), shape === 'facet' ? 0.687 : 0.471);
  }
  for (const [finish, colour, inset, z] of [
    ['lamp', opal, 0, 0.047], ['metal', f.bronze, 0.019, 0.056], ['mirror', '#99a4a2', 0.032, 0.064],
  ] as const) {
    b.mesh(finish, colour, mirrorProfile(shape, half, inset).translate(0, 1.57, z));
  }
  // The porthole and gem profiles have taller negative space, picked out by a pair of inlaid lines.
  if (!ribbed) for (const y of [2.254, 2.282]) b.box('metal', f.bronze, [0, y, 0.036], [width * 0.79, 0.006, 0.004]);
}

/** A shallow porcelain vessel with a hollow interior and a wall-mounted waterfall spout. */
function basin(b: InteriorBuilder, f: GuestFinish, broad: boolean) {
  b.lathe('matte', porcelain, [0, 0.773, 0.283], [
    [0, 0], [0.098, 0], [0.128, 0.011], [0.164, 0.057], [0.178, 0.111],
    [0.179, 0.133], [0.164, 0.133], [0.161, 0.111], [0.14, 0.067], [0.085, 0.022], [0, 0.019],
  ], 32, [broad ? 1.32 : 1.1, 1, 1]);
  b.drum('metal', f.bronze, [0, 0.794, 0.283], [0.057, 0.006, 0.057], 1, 0, 16);
  b.box('metal', f.bronze, [0, 1.012, 0.14], [0.057, 0.024, 0.217], 0.004);
  b.box('metal', f.bronze, [0, 1, 0.235], [0.055, 0.024, 0.028]);
  for (const sign of [-1, 1]) {
    b.rod('metal', f.bronze, [sign * 0.147, 1.012, 0.03], [sign * 0.147, 1.012, 0.086], 0.031, 12);
    b.box('metal', f.bronze, [sign * 0.147, 1.035, 0.089], [0.008, 0.068, 0.009]);
  }
}

/** Fit folded towels on a warm shelf beneath the floating drawer, leaving a visible toe recess. */
function bathLinen(b: InteriorBuilder, f: GuestFinish, width: number) {
  b.box('wood', f.wood, [0, 0.222, 0.211], [width - 0.036, 0.039, 0.42]);
  for (const sign of [-1, 1]) {
    const x = sign * width * 0.214;
    for (let i = 0; i < 3; i++) {
      const y = 0.278 + i * 0.068;
      b.box('fabric', i === 0 ? f.soft : f.ivory, [x, y, 0.24], [width * 0.34, 0.069, 0.303], 0.024);
      b.box('fabric', i === 0 ? f.accent : f.soft, [x, y + 0.004, 0.391], [width * 0.304, 0.007, 0.003]);
    }
    b.box('wood', f.wood, [sign * (width / 2 - 0.034), 0.373, 0.211], [0.032, 0.28, 0.42]);
  }
}

/** Keep the counter objects below the mirror line and clear of the moving door. */
export function guestVanity(b: InteriorBuilder, id: GuestBathId, width: number, shape: MirrorShape) {
  const f = guestFinish[id];
  bathLinen(b, f, width);
  b.box('wood', dark, [0, 0.617, 0.217], [width - 0.03, 0.224, 0.421]);
  const reeded = shape === 'oval' || shape === 'porthole' || shape === 'facet';
  const count = reeded ? 33 : 2;
  const step = (width - 0.03) / count;
  for (let i = 0; i < count; i++) {
    const x = step * (i - (count - 1) / 2);
    b.box('wood', f.wood, [x, 0.617, 0.439], [step - 0.004, 0.221, 0.029]);
  }
  b.box('metal', f.bronze, [0, 0.672, 0.469], [width * 0.37, 0.011, 0.034]);
  b.box('stone', f.ivory, [0, 0.751, 0.249], [width, 0.044, 0.494], 0.009);
  b.box('lamp', opal, [0, 0.502, 0.368], [width - 0.1, 0.007, 0.023]);
  const x = width / 2 - 0.094;
  b.box('stone', f.accent, [x, 0.784, 0.183], [0.127, 0.022, 0.228], 0.009);
  toiletry(b, [x, 0.795, 0.137], f.accent, 0.153);
  toiletry(b, [x, 0.795, 0.231], f.clay, 0.11);
  b.lathe('matte', f.mid, [-x, 0.773, 0.163], [
    [0, 0], [0.051, 0], [0.061, 0.065], [0.044, 0.112], [0.026, 0.14], [0.022, 0.14],
  ], 14);
  b.plant([-x, 0.891, 0.163], 0.318, 0.245);
  basin(b, f, width > 0.9);
  if (!b.cutaway) vanityWall(b, f, width, shape);
  else b.box('stone', f.soft, [0, 0.43, 0.017], [width, 0.836, 0.034]);
}

/** Keep the concealed cistern below the lowest existing sill and project the closed lid into the clear aisle. */
export function suspendedPan(b: InteriorBuilder, id: GuestBathId) {
  const f = guestFinish[id];
  b.box('stone', f.soft, [0, 0.433, 0.064], [0.672, 0.839, 0.126]);
  b.box('stone', f.ivory, [0, 0.863, 0.073], [0.688, 0.026, 0.144]);
  b.box('metal', f.bronze, [0, 0.695, 0.132], [0.19, 0.106, 0.013]);
  for (const side of [-1, 1]) b.rod('metal', f.wood, [side * 0.041, 0.695, 0.137], [side * 0.041, 0.695, 0.146], side < 0 ? 0.031 : 0.021, 14);
  b.box('matte', porcelain, [0, 0.288, 0.209], [0.327, 0.23, 0.173], 0.04);
  b.lathe('matte', porcelain, [0, 0, 0.357], [
    [0, 0.136], [0.092, 0.136], [0.128, 0.158], [0.164, 0.231], [0.18, 0.335], [0.18, 0.39], [0, 0.39],
  ], 24, [1, 1, 1.31]);
  b.drum('matte', '#b2a99b', [0, 0.393, 0.36], [0.35, 0.008, 0.464], 1, 0, 24);
  b.drum('matte', porcelain, [0, 0.413, 0.36], [0.369, 0.032, 0.486], 0.988, 0, 28);
}
