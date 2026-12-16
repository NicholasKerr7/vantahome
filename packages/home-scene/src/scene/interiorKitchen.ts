import type { InteriorBuilder } from './interiorBuilder';
import { PLAN_APPLIANCE_TOP, PLAN_FRIDGE_DISPLAY } from './planSection';

const walnut = '#714633';
const oak = '#986344';
const espresso = '#412923';
const brass = '#c39a62';
const shadow = '#282323';
const graphite = '#585450';
const porcelain = '#e5d9c6';
const quartz = '#e5d8c3';
const worktop = 0.9475; // The two appliances on the north counter are baked at this exact height.

/** Fit the lacquered drawer fronts between the laundry passage and the corner sink. */
function coffeeStation(b: InteriorBuilder) {
  b.box('metal', shadow, [15.078, 0.071, -14.09], [1.528, 0.118, 0.49]);
  b.box('wood', espresso, [15.063, 0.511, -14.066], [1.565, 0.772, 0.584]);
  for (const x of [14.661, 15.422]) {
    for (const [y, h] of [[0.278, 0.296], [0.588, 0.274], [0.813, 0.132]]) {
      b.box('wood', x < 15 ? walnut : '#794c35', [x, y, -13.758], [0.752, h, 0.042]);
      b.box('metal', brass, [x, y + h / 2 - 0.004, -13.733], [0.745, 0.008, 0.012]);
    }
  }
  // Return the stone right to the floor at the open end of the coffee niche.
  b.box('stone', quartz, [14.253, 0.454, -14.037], [0.049, 0.884, 0.674]);
  b.box('stone', quartz, [15.014, worktop - 0.026, -14.037], [1.571, 0.052, 0.674], 0.004);
  if (b.cutaway) return;
  b.box('stone', '#d2c2af', [15.355, 1.29, -14.353], [2.25, 0.685, 0.047]);
  b.box('wood', espresso, [14.874, 2.028, -14.163], [1.278, 1.002, 0.405]);
  // Three reeded panels float above the coffee and microwave displays.
  for (let panel = 0; panel < 3; panel++) {
    const x = 14.452 + panel * 0.422;
    b.box('wood', walnut, [x, 2.045, -13.949], [0.414, 0.96, 0.032]);
    for (let rib = -5; rib <= 5; rib++) {
      b.box('wood', rib % 3 === 0 ? '#956548' : '#89583c', [x + rib * 0.037, 2.045, -13.929],
        [0.028, 0.957, 0.014]);
    }
    b.box('metal', brass, [x, 1.562, -13.936], [0.412, 0.012, 0.035]);
  }
  b.box('wood', walnut, [14.255, 1.238, -14.156], [0.038, 0.58, 0.381]);
  b.box('lamp', '#ffe3a9', [14.884, 1.519, -14.003], [1.249, 0.016, 0.024]);
}

/** Cut the counter into four pieces around an actual recessed gunmetal basin and drain. */
function sinkRun(b: InteriorBuilder) {
  // The rear of the cabinet stops below the basin. The dishwasher retains its original separate front.
  b.box('metal', shadow, [16.187, 0.07, -12.609], [0.543, 0.116, 3.399]);
  b.box('wood', espresso, [16.185, 0.393, -12.611], [0.636, 0.552, 3.484]);
  b.box('wood', espresso, [15.876, 0.779, -12.614], [0.042, 0.235, 3.488]);
  b.box('wood', espresso, [16.167, 0.777, -11.607], [0.603, 0.246, 1.499]);
  for (const z of [-13.551, -13.14]) {
    b.box('wood', walnut, [15.839, 0.506, z], [0.042, 0.763, 0.401]);
    b.box('metal', brass, [15.814, 0.852, z], [0.013, 0.012, 0.396]);
  }
  b.box('wood', walnut, [15.839, 0.867, -12.64], [0.04, 0.045, 0.57]);
  for (const [z0, z1, x0, x1] of [
    [-14.374, -13.639, 15.8, 16.486], [-13.059, -10.812, 15.8, 16.486],
    [-13.639, -13.059, 15.8, 15.955], [-13.639, -13.059, 16.329, 16.486],
  ]) {
    b.box('stone', quartz, [(x0 + x1) / 2, worktop - 0.026, (z0 + z1) / 2], [x1 - x0, 0.052, z1 - z0]);
  }
  b.box('stone', quartz, [16.143, 0.454, -10.837], [0.686, 0.884, 0.05]);
  b.box('metal', '#756e65', [16.142, 0.745, -13.349], [0.382, 0.018, 0.594]);
  for (const side of [-1, 1]) {
    b.box('metal', graphite, [16.142 + side * 0.19, 0.837, -13.349], [0.013, 0.183, 0.588]);
    b.box('metal', graphite, [16.142, 0.837, -13.349 + side * 0.291], [0.374, 0.183, 0.013]);
    // A slim brushed rim catches side light and keeps the dark basin distinct from the hob.
    b.box('metal', '#aa9271', [16.142 + side * 0.193, 0.949, -13.349], [0.019, 0.005, 0.609]);
    b.box('metal', '#aa9271', [16.142, 0.949, -13.349 + side * 0.296], [0.367, 0.005, 0.017]);
  }
  b.drum('metal', '#9e9485', [16.217, 0.755, -13.349], [0.082, 0.005, 0.082]);
  b.drum('metal', shadow, [16.217, 0.758, -13.349], [0.066, 0.002, 0.066]);
  // The gooseneck and lever sit fully behind the cutout and to the side of the awning.
  b.drum('metal', brass, [16.398, 1.014, -13.35], [0.052, 0.133, 0.052]);
  b.tube('metal', brass, [[16.398, 1.075, -13.35], [16.398, 1.237, -13.35],
    [16.363, 1.31, -13.35], [16.286, 1.338, -13.35], [16.209, 1.309, -13.35],
    [16.181, 1.245, -13.35], [16.181, 1.192, -13.35]], 0.014);
  b.drum('metal', '#a27a46', [16.181, 1.188, -13.35], [0.039, 0.051, 0.039]);
  b.rod('metal', brass, [16.398, 1.018, -13.35], [16.398, 1.018, -13.286], 0.016);
  b.rod('metal', brass, [16.398, 1.018, -13.286], [16.374, 1.108, -13.286], 0.007);
}

/** Register the four inset outlines to the live heating discs without faking an active burner. */
function cookingRun(b: InteriorBuilder) {
  b.box('metal', '#524f4b', [16.14, 0.953, -11.9], [0.476, 0.011, 0.527], 0.004);
  b.box('matte', '#18191c', [16.14, 0.966, -11.9], [0.47, 0.016, 0.52], 0.006);
  for (const x of [16.02, 16.26]) {
    for (const z of [-12.03, -11.77]) {
      b.drum('metal', '#afa795', [x, 0.976, z], [0.165, 0.004, 0.165], 1, 0, 28);
      b.drum('matte', '#202023', [x, 0.979, z], [0.154, 0.002, 0.154], 1, 0, 28);
    }
  }
  for (const [z, width] of [[-11.967, 0.754], [-11.232, 0.697]]) {
    for (const [y, h] of [[0.279, 0.303], [0.59, 0.276], [0.82, 0.141]]) {
      b.box('wood', walnut, [15.836, y, z], [0.037, h, width]);
      b.box('metal', brass, [15.815, y + h / 2 - 0.006, z], [0.012, 0.012, width - 0.008]);
    }
  }
  // A low continuous sill leaves the full moving window unobstructed.
  b.box('stone', '#d6c6b1', [16.496, 1.06, -12.594], [0.044, 0.225, 3.564]);
  if (b.cutaway) return;
  b.box('stone', '#d6c6b1', [16.496, 1.585, -13.404], [0.044, 0.825, 1.846]);
  b.box('metal', brass, [16.471, 1.168, -11.65], [0.011, 0.009, 1.649]);
  // Wrap the fixed reveals, leaving the sash and its moving handle to the device renderer.
  for (const z of [-12.504, -10.92]) {
    b.box('wood', walnut, [16.474, 1.601, z], [0.081, 0.855, 0.055]);
    b.box('metal', brass, [16.431, 1.601, z], [0.008, 0.854, 0.009]);
  }
  b.box('stone', quartz, [16.443, 1.186, -11.71], [0.146, 0.027, 1.521]);
  b.box('wood', espresso, [16.388, 2.267, -12.374], [0.231, 0.496, 2.952]);
  for (let panel = 0; panel < 4; panel++) {
    const z = -13.481 + panel * 0.738;
    b.box('matte', '#b4a693', [16.255, 2.281, z], [0.041, 0.475, 0.731]);
    b.box('metal', brass, [16.247, 2.032, z], [0.042, 0.014, 0.731]);
  }
  b.box('lamp', '#ffe0aa', [16.302, 2.012, -12.374], [0.022, 0.014, 2.917]);
}

// Preserve the original French doors and freezer drawer, with a shorter face in the floor plan.
const fullFridge = {
  bodyY: 0.967, bodyHeight: 1.899, doorY: 1.265, doorHeight: 1.277, handleY: 1.16, handleHeight: 0.698,
  drawerY: 0.34, drawerHeight: 0.529, pullY: 0.554, displayY: 1.46, bezelHeight: 0.178,
};
const planFridge = {
  bodyY: PLAN_APPLIANCE_TOP / 2, bodyHeight: PLAN_APPLIANCE_TOP - 0.04,
  doorY: 0.506, doorHeight: 0.496, handleY: 0.485, handleHeight: 0.286,
  drawerY: 0.14, drawerHeight: 0.206, pullY: 0.209, displayY: PLAN_FRIDGE_DISPLAY, bezelHeight: 0.112,
};

/** Contrast the pale shelves with satin doors and locate the display just proud of the brass bezel. */
function coldStore(b: InteriorBuilder) {
  const height = b.cutaway ? PLAN_APPLIANCE_TOP : 2.532;
  b.box('wood', espresso, [13.19, height / 2 + 0.006, -12.581], [0.854, height - 0.012, 0.053]);
  for (const x of [12.777, 13.603]) {
    b.box('wood', walnut, [x, height / 2 + 0.006, -12.223], [0.042, height - 0.012, 0.752]);
  }
  const face = b.cutaway ? planFridge : fullFridge;
  b.box('metal', shadow, [13.19, face.bodyY, -12.209], [0.757, face.bodyHeight, 0.689], 0.013);
  for (const x of [13.001, 13.379]) {
    b.box('metal', '#676561', [x, face.doorY, -11.825], [0.369, face.doorHeight, 0.086], 0.013);
    b.box('metal', brass, [x < 13.19 ? 13.147 : 13.233, face.handleY, -11.764], [0.017, face.handleHeight, 0.038], 0.004);
  }
  b.box('metal', '#686661', [13.19, face.drawerY, -11.825], [0.746, face.drawerHeight, 0.086], 0.012);
  b.box('metal', brass, [13.19, face.pullY, -11.761], [0.55, 0.012, 0.045]);
  b.box('metal', shadow, [13.33, face.displayY, -11.776], [0.163, face.bezelHeight, 0.018]);
  for (let i = 0; i < 17; i++) {
    b.box('wood', i % 3 ? '#87573a' : oak, [13.632, height / 2 + 0.01, -12.555 + i * 0.042],
      [0.022, height - 0.027, 0.03]);
  }
  if (b.cutaway) {
    b.box('metal', graphite, [13.19, height - 0.012, -12.209], [0.751, 0.016, 0.681], 0.005);
    return;
  }
  b.box('wood', espresso, [13.19, 2.225, -12.214], [0.795, 0.607, 0.688]);
  for (const x of [12.994, 13.386]) {
    b.box('wood', oak, [x, 2.225, -11.853], [0.385, 0.589, 0.035]);
  }
}

/** A shallow sideboard and floating shelves use the space behind the refrigerator, clear of both openings. */
function pantry(b: InteriorBuilder) {
  b.box('metal', shadow, [12.955, 0.076, -13.22], [0.379, 0.128, 1.178]);
  b.box('wood', espresso, [12.969, 0.516, -13.222], [0.433, 0.759, 1.223]);
  for (const z of [-13.527, -12.917]) {
    b.box('wood', walnut, [13.2, 0.507, z], [0.037, 0.738, 0.603]);
    b.box('metal', brass, [13.222, 0.862, z], [0.01, 0.012, 0.599]);
  }
  b.box('stone', quartz, [12.997, worktop - 0.026, -13.223], [0.492, 0.052, 1.23], 0.004);
  b.drum('matte', porcelain, [13.036, 1.04, -13.492], [0.19, 0.185, 0.19], 1.22);
  b.plant([13.036, 1.13, -13.492], 0.328, 0.32);
  if (b.cutaway) return;
  b.box('wood', espresso, [12.761, 1.74, -13.222], [0.056, 1.584, 1.223]);
  b.box('wood', walnut, [12.966, 1.74, -13.816], [0.39, 1.584, 0.04]);
  for (const y of [1.52, 1.984, 2.512]) {
    b.box('wood', oak, [12.976, y, -13.222], [0.385, 0.04, 1.221]);
    b.box('metal', brass, [13.171, y, -13.222], [0.007, 0.009, 1.215]);
    b.box('lamp', '#ffde9a', [13.123, y - 0.025, -13.222], [0.018, 0.011, 1.154]);
  }
  for (const [z, h] of [[-13.572, 0.252], [-13.327, 0.206], [-13.083, 0.163]]) {
    b.drum('matte', porcelain, [12.987, 1.54 + h / 2, z], [0.17, h, 0.17], 1, 0, 16);
    b.drum('wood', oak, [12.987, 1.548 + h, z], [0.18, 0.016, 0.18], 1, 0, 16);
  }
  for (const [index, tone] of ['#d0b592', '#916641', '#7e8976', '#ddd3c1'].entries()) {
    const h = 0.226 + (index % 3) * 0.027;
    const z = -12.771 - index * 0.059;
    b.box('matte', tone, [13.003, 2.004 + h / 2, z], [0.19, h, 0.057]);
    b.box('metal', brass, [13.099, 2.062, z], [0.004, 0.009, 0.052]);
  }
}

/** Recess an open niche into the corner, with a pair of hand-thrown clay vessels and shallow crockery. */
function displayNiche(b: InteriorBuilder) {
  b.box('wood', espresso, [15.999, 2.029, -14.303], [0.978, 1.003, 0.061]);
  b.box('wood', walnut, [16.465, 2.029, -14.139], [0.044, 1.003, 0.373]);
  for (const y of [1.549, 2.014, 2.51]) {
    b.box('wood', oak, [15.983, y, -14.137], [0.938, 0.043, 0.352]);
    b.box('metal', brass, [15.983, y, -13.956], [0.935, 0.009, 0.011]);
    b.box('lamp', '#ffe0a2', [15.978, y - 0.027, -13.985], [0.883, 0.011, 0.022]);
  }
  for (let i = 0; i < 4; i++) {
    b.lathe('matte', porcelain, [15.785, 1.571 + i * 0.031, -14.107],
      [[0, 0], [0.069, 0], [0.11, 0.022], [0.135, 0.042], [0.134, 0.049], [0.066, 0.018], [0, 0.018]], 16);
  }
  b.lathe('matte', '#758174', [16.202, 1.571, -14.117],
    [[0, 0], [0.075, 0], [0.137, 0.066], [0.144, 0.115], [0.137, 0.115], [0.122, 0.067], [0.067, 0.016], [0, 0.016]]);
  for (const [index, x] of [15.995, 16.245].entries()) {
    b.lathe('matte', index ? '#747967' : '#c7a083', [x, 2.036, -14.106],
      [[0, 0], [0.073, 0], [0.105, 0.088], [0.093, 0.195], [0.046, 0.246],
        [0.039, 0.345], [0.03, 0.345], [0.028, 0.241], [0, 0.21]], 20, [1, index ? 1 : 0.73, 1]);
  }
}

/** Keep the citrus bowl, chopping board and cruet on the two free worktop ends. */
function counterStyling(b: InteriorBuilder) {
  // The prep board leans into the corner while the herb planter stays behind the basin.
  b.drum('matte', '#c28563', [16.287, worktop + 0.076, -13.896], [0.144, 0.152, 0.144], 1.24, 0, 16);
  b.drum('matte', '#382820', [16.287, worktop + 0.153, -13.896], [0.155, 0.004, 0.155], 1, 0, 16);
  b.plant([16.287, worktop + 0.155, -13.896], 0.294, 0.316);
  b.box('wood', oak, [16.285, worktop + 0.172, -14.278], [0.313, 0.347, 0.026], 0.012, [-0.12, 0, 0]);
  b.drum('matte', '#777b5c', [16.07, worktop + 0.105, -14.09], [0.087, 0.21, 0.087], 0.83, 0, 14);
  b.drum('metal', brass, [16.07, worktop + 0.238, -14.09], [0.034, 0.056, 0.034], 0.74, 0, 12);
  b.lathe('stone', '#b99577', [16.146, worktop, -11.215],
    [[0, 0], [0.081, 0], [0.09, 0.018], [0.164, 0.067], [0.176, 0.093], [0.165, 0.093], [0.103, 0.055], [0, 0.04]]);
  for (let i = 0; i < 5; i++) {
    const angle = Math.PI * i * 0.4;
    b.oval('matte', i % 2 ? '#97a33d' : '#d7a635', [16.146 + 0.08 * Math.cos(angle), 1.04, -11.215 + 0.08 * Math.sin(angle)],
      [0.083, 0.086, 0.09], angle);
  }
}

/** Fit an L-shaped work triangle to the five existing appliance anchors. Keep the route to laundry open. */
export function addKitchen(b: InteriorBuilder) {
  coffeeStation(b);
  sinkRun(b);
  cookingRun(b);
  coldStore(b);
  pantry(b);
  counterStyling(b);
  if (!b.cutaway) displayNiche(b);
}
