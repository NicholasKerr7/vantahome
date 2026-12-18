/** A single vector master keeps the garden openings consistent in native and web controls. */
export interface GardenDoorPath {
  d: string;
  fill: string;
  opacity?: number;
  stroke?: string;
  strokeWidth?: number;
}

// The skyline sits behind the glazing, independent of each panel's travel.
export const GARDEN_VISTA: GardenDoorPath[] = [
  { d: 'M0 0H224V172H0Z', fill: '#35294F' },
  { d: 'M0 65Q100 48 224 69V140H0Z', fill: '#635078' },
  { d: 'M0 91Q152 67 224 91V129H0Z', fill: '#BF8593', opacity: .65 },
  { d: 'M146 72a10 10 0 1 1 20 0a10 10 0 1 1 -20 0', fill: '#FFE2BF' },
  { d: 'M0 92Q46 68 92 96T224 84V145H0Z', fill: '#42344F' },
  { d: 'M0 85Q60 121 124 106T224 96V172H0Z', fill: '#241D32' },
  { d: 'M0 137H224V172H0Z', fill: '#564456' },
  { d: 'M0 143H224M0 154H224M47 172L92 137M177 172L132 137', fill: 'none', stroke: '#AB859E', opacity: .42 },
];

// 224 × 172 track with two fixed sidelights and two central leaves.
export const GARDEN_SLIDE_TRAVEL = 54;
export const POCKET_SLIDE_TRAVEL = 109;

/** Draw a bronze-framed, translucent panel with a contrasting recessed pull where needed. */
function glassPanel(width: number, pull?: 'left' | 'right'): GardenDoorPath[] {
  const paths: GardenDoorPath[] = [
    { d: `M2 2H${width - 2}V170H2Z`, fill: '#C1AFEE', opacity: .2 },
    { d: 'M6 7H37L6 104ZM43 7H48L6 142V125Z', fill: '#FFF8FF', opacity: .16 },
    { d: `M2 2H${width - 2}V170H2Z M3 5H${width - 3}`, fill: 'none', stroke: '#2B202C', strokeWidth: 4 },
    { d: `M1 170V1H${width - 1}V171H1`, fill: 'none', stroke: '#BC9376' },
  ];
  if (pull) {
    const x = pull === 'right' ? width - 7 : 7;
    paths.push({ d: `M${x} 68v37`, fill: 'none', stroke: '#261B27', strokeWidth: 5 },
      { d: `M${x - .5} 69v34`, fill: 'none', stroke: '#FBD19C', strokeWidth: 2 });
  }
  return paths;
}

export const GARDEN_GLASS = {
  fixed: glassPanel(56),
  left: glassPanel(56, 'right'),
  right: glassPanel(56, 'left'),
  hinged: glassPanel(114, 'right'),
};

/** Flush walnut leaves slide into the wall, leaving only the leading edge visible. */
export const WALNUT_POCKET: GardenDoorPath[] = [
  { d: 'M1 1H113V171H1Z', fill: '#653E39', stroke: '#C99B75', strokeWidth: 2 },
  { d: 'M2 3H112L2 100Z', fill: '#EFB68D', opacity: .12 },
  ...Array.from({ length: 12 }, (_, i) => ({
    d: `M${6 + i * 7} 5V167`, fill: 'none', stroke: i % 3 ? '#452724' : '#BF8062', strokeWidth: 2, opacity: .65,
  })),
  { d: 'M89 1V171', fill: 'none', stroke: '#D4A879' },
  { d: 'M99 72H105V100H99Z', fill: '#241B24', stroke: '#EEBF90', strokeWidth: 1.5 },
];
