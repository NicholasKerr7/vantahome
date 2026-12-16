import { galleryArt } from './hallArtwork';
import type { InteriorBuilder } from './interiorBuilder';

const oak = '#815034';
const dark = '#39291f';
const bronze = '#bc925a';
const stone = '#d4c5ae';
const opal = '#ffdfaa';
const pine = '#284540';

/** Work to the inside faces of the walls and the actual L-shaped cut in the upper slab. */
function paving(b: InteriorBuilder, left: number, right: number, back: number, front: number) {
  b.box('floor', stone, [(left + right) / 2, 0.006, (back + front) / 2], [right - left, 0.012, front - back]);
}

/** Brass-edged basalt borders mark changes of direction without stepping up at the thresholds. */
function floorInlay(b: InteriorBuilder, x: number, z: number, width: number, depth: number) {
  for (const side of [-1, 1]) {
    const edgeZ = z + side * depth / 2, edgeX = x + side * width / 2;
    b.box('stone', '#745e47', [x, 0.0127, edgeZ], [width + 0.038, 0.0014, 0.038]);
    b.box('stone', '#745e47', [edgeX, 0.0127, z], [0.038, 0.0014, depth - 0.038]);
    b.box('metal', bronze, [x, 0.0136, edgeZ], [width + 0.009, 0.001, 0.009]);
    b.box('metal', bronze, [edgeX, 0.0136, z], [0.009, 0.001, depth - 0.009]);
  }
}

/** Slim applied jambs sit beyond the original frame on the corridor side of each moving leaf. */
function casing(b: InteriorBuilder, x: number, z: number, yaw: number, width: number) {
  b.local(x, z, yaw, () => {
    for (const sign of [-1, 1]) {
      b.box('wood', oak, [sign * (width / 2 + 0.061), 1.025, 0.014], [0.042, 2.026, 0.028]);
    }
    b.box('wood', oak, [0, 2.067, 0.014], [width + 0.164, 0.058, 0.028]);
    b.box('metal', bronze, [0, 2.045, 0.031], [width + 0.164, 0.009, 0.006]);
  });
}

/** Inset strips sit in the ceiling, with a bronze reveal at each end of the illuminated slot. */
function ceilingSlot(b: InteriorBuilder, x: number, z: number, y: number, length: number, yaw = 0) {
  b.local(x, z, yaw, () => {
    b.box('metal', dark, [0, y - 0.013, 0], [length, 0.026, 0.094]);
    b.box('lamp', opal, [0, y - 0.028, 0], [length - 0.16, 0.005, 0.029]);
    for (const s of [-1, 1]) b.box('metal', bronze, [s * (length / 2 - 0.041), y - 0.029, 0], [0.074, 0.007, 0.086]);
  });
}

/** A book-matched stone field floats between raked oak battens and two vertical slits of light. */
function featureWall(b: InteriorBuilder, width: number, height: number, tint: string) {
  b.box('wood', dark, [0, height / 2, 0.015], [width, height, 0.03]);
  b.box('stone', tint, [0, height / 2, 0.042], [width - 0.421, height - 0.108, 0.024]);
  b.box('metal', bronze, [0, 0.054, 0.04], [width - 0.43, 0.009, 0.032]);
  for (const side of [-1, 1]) {
    const edge = side * width / 2;
    b.box('lamp', opal, [edge - side * 0.2, height / 2, 0.039], [0.013, height - 0.089, 0.012]);
    for (let i = 0; i < 5; i++) {
      b.box('wood', oak, [edge - side * (0.02 + i * 0.036), height / 2, 0.05], [0.022, height - 0.032, 0.04]);
    }
  }
}

/** Globe sconces use a brass spine, two collars and hand-blown opal shades. */
function sconce(b: InteriorBuilder, x: number, y: number) {
  b.box('metal', bronze, [x, y, 0.089], [0.042, 0.879, 0.051], 0.01);
  for (const sign of [-1, 1]) {
    b.drum('metal', dark, [x, y + sign * 0.164, 0.121], [0.092, 0.042, 0.092], 1, 0, 16);
    b.oval('lamp', opal, [x, y + sign * 0.282, 0.121], [0.128, 0.215, 0.128]);
  }
}

/** Place a group of objects on the shallow console without obstructing the route to storage. */
function consoleStillLife(b: InteriorBuilder) {
  b.lathe('matte', pine, [-0.458, 0.85, 0.22],
    [[0, 0], [0.074, 0], [0.113, 0.148], [0.108, 0.208], [0.039, 0.271], [0.039, 0.327], [0.03, 0.327], [0.03, 0.282]], 24);
  b.drum('metal', bronze, [-0.458, 1.164, 0.22], [0.082, 0.012, 0.082]);
  b.plant([-0.458, 1.171, 0.22], 0.51, 0.368);
  for (let i = 0; i < 2; i++) {
    b.box('fabric', i ? '#aa5536' : '#60553d', [0.329, 0.874 + 0.048 * i, 0.206], [0.3 - i * 0.046, 0.048, 0.165], 0.005, i * -0.092);
  }
  b.lathe('metal', bronze, [0.328, 0.946, 0.208],
    [[0, 0], [0.037, 0], [0.093, 0.056], [0.092, 0.066], [0.087, 0.066], [0.035, 0.01], [0, 0.01]]);
}

/** A slim fluted console sits entirely behind the leading edge of the turn into the guest corridor. */
function arrivalConsole(b: InteriorBuilder) {
  // The projecting shelf faces the living room. On the west wall it would pinch the corner.
  b.local(8.535, -4.648, Math.PI, () => {
    b.box('wood', dark, [0, 0.676, 0.189], [1.344, 0.266, 0.287], 0.024);
    for (let i = -21; i <= 21; i++) {
      b.box('wood', oak, [i * 0.03, 0.676, 0.338], [0.021, 0.25, 0.019]);
    }
    for (const side of [-1, 1]) {
      b.box('metal', bronze, [side * 0.292, 0.675, 0.36], [0.117, 0.014, 0.024]);
    }
    b.box('stone', '#d4bea1', [0, 0.829, 0.202], [1.401, 0.042, 0.338], 0.015);
    b.box('lamp', opal, [0, 0.538, 0.3], [1.26, 0.012, 0.022]);
    consoleStillLife(b);
    if (b.cutaway) return;
    featureWall(b, 1.562, 2.794, '#c5ad91');
    b.local(0, 0.056, 0, () => galleryArt(b, 'sunset'));
    for (const side of [-1, 1]) sconce(b, side * 0.686, 1.598);
  });
}

/** Continue the same paving and border through a suite's open door on a shared tour. */
export function passageFloor(b: InteriorBuilder, end: 'south' | 'north') {
  if (end === 'south') {
    paving(b, 3.956, 8.69, -12.704, -11.644);
    paving(b, 6.165, 7.715, -11.644, -11.492);
    floorInlay(b, 6.323, -12.174, 4.208, 0.742);
    return;
  }
  paving(b, 7.711, 10.2, -7.072, -4.648);
  paving(b, 9.35, 10.2, -4.648, -4.496);
  paving(b, 7.611, 10.2, -4.496, -3.226);
  floorInlay(b, 8.847, -5.989, 1.846, 1.656);
}

/** Finish both passages around the living room, keeping the full stairwell overhead open. */
function groundHalls(b: InteriorBuilder) {
  passageFloor(b, 'south');
  passageFloor(b, 'north');
  arrivalConsole(b);
  if (b.cutaway) return;
  casing(b, 9.635, -3.226, Math.PI, 0.72);
  casing(b, 7.611, -3.73, Math.PI / 2, 0.733);
  // Keep the west wall shallow right through the turn to the two guest bedrooms.
  b.local(10.2, -5.492, -Math.PI / 2, () => {
    featureWall(b, 1.526, 2.795, '#ac967c');
    b.local(0, 0.055, 0, () => b.art([0, 1.43, 0], 1.027, 1.527, 0, 1));
  });
  // Keep the triptych between the linen door and the southwest suite jamb.
  b.local(7.738, -12.704, 0, () => {
    featureWall(b, 1.746, 2.795, '#bda68f');
    b.local(0, 0.055, 0, () => galleryArt(b, 'arcade'));
    for (const side of [-1, 1]) {
      sconce(b, side * 0.759, 1.507);
      b.box('metal', bronze, [side * 0.466, 2.287, 0.105], [0.022, 0.024, 0.12]);
    }
    b.box('metal', dark, [0, 2.287, 0.163], [1.221, 0.042, 0.056], 0.009);
    b.box('lamp', opal, [0, 2.264, 0.169], [1.172, 0.008, 0.027]);
  });
  b.local(8.414, -3.226, Math.PI, () => {
    featureWall(b, 1.491, 2.795, '#9b795b');
    b.local(0, 0.055, 0, () => b.art([0, 1.527, 0], 0.883, 1.137, 0));
  });
  ceilingSlot(b, 9.704, -5.849, 2.796, 1.99, Math.PI / 2);
  ceilingSlot(b, 8.895, -3.864, 2.796, 1.977);
  ceilingSlot(b, 6.323, -12.168, 2.796, 4.15);
}

/** A floating leather perch between the two doors keeps a metre clear in front of the wall. */
function landingSeat(b: InteriorBuilder) {
  b.box('wood', dark, [0, 0.386, 0.136], [1.458, 0.129, 0.272], 0.019);
  b.box('metal', bronze, [0, 0.449, 0.157], [1.462, 0.012, 0.239], 0.005);
  for (const side of [-1, 1]) {
    b.box('fabric', '#a8673e', [side * 0.354, 0.499, 0.161], [0.702, 0.088, 0.217], 0.03);
    b.box('metal', dark, [side * 0.622, 0.311, 0.111], [0.045, 0.036, 0.211]);
  }
  b.box('lamp', opal, [0, 0.318, 0.22], [1.134, 0.009, 0.019]);
}

/** Echo the lower hall with a second limestone border and a raised palm relief at the upper turn. */
function upperHalls(b: InteriorBuilder) {
  paving(b, 9.228, 10.588, -6.969, -4.627);
  paving(b, 7.679, 10.588, -4.627, -3.353);
  floorInlay(b, 9.126, -4.076, 2.531, 0.748);
  b.local(8.636, -3.353, Math.PI, () => landingSeat(b));
  if (b.cutaway) return;
  casing(b, 9.979, -3.353, Math.PI, 0.682);
  b.local(8.636, -3.353, Math.PI, () => {
    featureWall(b, 1.826, 2.592, '#c4a988');
    b.local(0, 0.055, 0, () => galleryArt(b, 'palm'));
    for (const side of [-1, 1]) sconce(b, side * 0.652, 1.521);
  });
  b.local(9.942, -6.99, 0, () => {
    featureWall(b, 1.283, 2.592, '#a48261');
    b.local(0, 0.055, 0, () => b.art([0, 1.437, 0], 0.791, 1.446, 0, 1));
  });
  ceilingSlot(b, 9.847, -5.635, 2.593, 2.037, Math.PI / 2);
  ceilingSlot(b, 8.941, -3.959, 2.593, 2.041);
}

/** Add only to a shared floor layout, since neither landing is part of a single room's grant. */
export function addHallGalleries(b: InteriorBuilder, floor: 'ground' | 'upper') {
  if (floor === 'ground') groundHalls(b);
  else upperHalls(b);
}
