/** The hinged pedestrian entrance uses standard exterior door permissions, separate from the powered slider. */
export const PEDESTRIAN_GATE_ID = 'side-gate';

/** Ten cedar fins on the common 114 × 172 console leaf, matching the 3D entrance. */
export const PEDESTRIAN_GATE_FINS = [
  '#9C5C37', '#995833', '#885032', '#AE7147', '#915438',
  '#8B5031', '#9C5C37', '#995833', '#885032', '#AE7147',
].map((fill, index) => ({ fill, x: 5 + index * 8.5 }));
