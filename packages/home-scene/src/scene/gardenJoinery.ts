import type { InteriorBuilder } from './interiorBuilder';

const champagne = '#bd9661';
const oak = '#945f42';

/** Match the stepped bedroom and galley outlines without extending any finish into the next room. */
export function gardenFloor(b: InteriorBuilder, assignedRoom: string) {
  /** Keep the original 1 mm finish level under pocket doors, appliances and rugs. */
  function lay(room: string, x1: number, x2: number, z1: number, z2: number, timber = false) {
    if (assignedRoom && assignedRoom !== room) return;
    b.box(timber ? 'parquet' : 'floor', timber ? '#be976e' : '#d0c5b4',
      [(x1 + x2) / 2, -0.003, (z1 + z2) / 2], [x2 - x1, 0.008, z2 - z1]);
  }
  lay('lower-bedroom', 0.072, 2.099, -4.679, -0.122, true);
  lay('lower-bedroom', 2.099, 4.158, -4.679, -2.601, true);
  lay('lower-guest', 1.911, 4.158, -13.929, -9.761, true);
  lay('lower-lounge', 0.072, 4.158, -9.609, -4.831);
  lay('lower-kitchen', 0.072, 1.759, -16.068, -9.609);
}

/** Recessed tracks at the two facade bays. Keep the centre clear for both moving panels. */
export function gardenTracks(b: InteriorBuilder, bedroom: boolean) {
  const z = bedroom ? -2.585 : -6.985;
  const width = bedroom ? 4.17 : 4.31;
  for (const x of bedroom ? [-0.045, 0.059] : [-0.052, 0.108]) {
    b.box('metal', champagne, [x, 0.061, z], [0.014, 0.008, width]);
  }
  if (b.cutaway || bedroom) return;
  for (const post of [-9.111, -8.048, -5.922, -4.859]) {
    b.box('metal', champagne, [0.077, 1.35, post], [0.006, 2.58, 0.016]);
  }
  b.box('wood', '#72442b', [0.132, 2.648, z], [0.058, 0.102, width], 0.003);
  b.box('metal', champagne, [0.162, 2.612, z], [0.005, 0.01, width]);
}

/** Break the long sofa into a suite of soft feather cushions, with a brass waterfall table edge. */
export function loungeDetails(b: InteriorBuilder) {
  for (const [x, tint, tilt] of [[1.994, '#185350', -0.14], [3.538, '#23655f', 0.12]] as const) {
    b.box('fabric', tint, [x, 0.72, -5.365], [0.43, 0.446, 0.175], 0.082, [0.23, tilt, tilt]);
  }
  b.box('fabric', '#c17a50', [2.29, 0.651, -5.443], [0.426, 0.29, 0.154], 0.073, [0.25, -0.28, -0.1]);
  b.box('metal', champagne, [3.225, 0.345, -6.785], [0.677, 0.028, 1.23], 0.01);
  if (b.cutaway) return;
  // Frame the print with a bookmatched pair of oak fins and two narrow metal reveals.
  for (const side of [-1, 1]) {
    for (let i = 0; i < 9; i++) {
      b.box('wood', i % 3 === 0 ? '#815238' : oak, [2.774 + side * (0.949 + i * 0.046), 1.304, -4.855],
        [0.037, 2.608, 0.046], 0.002);
    }
    b.box('metal', champagne, [2.774 + side * 0.91, 1.305, -4.854], [0.013, 2.61, 0.037]);
  }
  b.box('stone', '#e2d6bf', [2.774, 1.306, -4.84], [1.807, 2.612, 0.016]);
}

/** Dress both beds without obstructing the sliding doors or the curtain rail. */
export function gardenTextiles(b: InteriorBuilder, guest: boolean) {
  const x = guest ? 3.385 : 1.355;
  const z = guest ? -9.761 : -0.122;
  const accent = guest ? '#a25937' : '#2a635d';
  const width = guest ? 1.09 : 1.45;
  for (const side of [-1, 1]) {
    b.box('fabric', '#f0e7d8', [x + side * width * 0.223, 0.771, z - 0.377],
      [width * 0.46, 0.396, 0.175], 0.083, [0.29, 0.035 * side, -0.035 * side]);
    b.box('fabric', '#e6cfaa', [x, 0.651, z - 1.732 + side * 0.127], [width, 0.005, 0.016]);
  }
  b.box('fabric', accent, [x, 0.741, z - 0.561], [width * 0.54, 0.306, 0.175], 0.078, [0.17, 0, 0]);
  b.box('fabric', guest ? '#bb8e6e' : '#5f9189', [x, 0.623, z - 0.784], [width - 0.02, 0.056, 0.19], 0.026);
  if (b.cutaway) return;
  // Inlay the dressing-room fronts without crossing the moving leaves.
  const count = guest ? 2 : 4;
  b.local(guest ? 2.507 : 3.528, guest ? -13.314 : -3.625, guest ? 0 : -Math.PI / 2, () => {
    for (let i = 0; i < count; i++) {
      const center = (i - (count - 1) / 2) * (guest ? 0.565 : 0.506);
      for (const edge of [-1, 1]) {
        b.box('metal', champagne, [center + edge * (guest ? 0.268 : 0.239), 1.275, 0.003], [0.009, 2.39, 0.007]);
      }
    }
  });
}

/** A honed splashback, warm work light housing and small herb pot beside the opening sash. */
export function galleyDetails(b: InteriorBuilder) {
  b.box('stone', '#ded7c8', [0.083, 1.28, -11.359], [0.019, 0.737, 1.201]);
  b.box('metal', champagne, [0.253, 1.647, -11.54], [0.249, 0.012, 0.637], 0.004);
  b.box('metal', champagne, [0.083, 1.044, -12.81], [0.052, 0.015, 1.66]);
  b.drum('matte', '#e5dac4', [0.271, 1.006, -13.684], [0.135, 0.192, 0.135], 1.26);
  b.plant([0.271, 1.091, -13.684], 0.286, 0.256);
  b.art([1.752, 1.544, -12.142], 0.75, 0.92, -Math.PI / 2, 1);
}
