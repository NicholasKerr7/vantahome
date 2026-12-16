// Each panel occupies half the 260-unit illustration. The glass starts 26 units inside each jamb.
export const CURTAIN_STACK = 26 / 130;

/** Retain the gathered stack outside the glass at full opening. */
export function curtainScale(position: number): number {
  const progress = Number.isFinite(position) ? Math.max(0, Math.min(100, position)) / 100 : 0;
  return 1 - (1 - CURTAIN_STACK) * progress;
}

// The same vector artwork drives the native and embedded previews without external image assets.
export const curtainSky = [
  ['0%', '#302344'], ['32%', '#886493'], ['58%', '#F4A586'], ['77%', '#F7C39D'], ['100%', '#5D506F'],
] as const;
export const curtainSilk = [
  ['0%', '#3E2C45'], ['16%', '#765569'], ['33%', '#B78E8A'], ['48%', '#F0CBB2'],
  ['60%', '#CCAAA2'], ['79%', '#946E79'], ['94%', '#5A4059'], ['100%', '#3F3048'],
] as const;
export const curtainBrass = [
  ['0%', '#4C3544'], ['22%', '#C99976'], ['43%', '#FBE0AD'], ['62%', '#AB745C'], ['100%', '#3F2941'],
] as const;

export const curtainLandscape = [
  { d: 'M26 99L42 90L52 93L82 80L100 90L117 85L150 100L184 85L200 89L234 74V120H26Z', fill: '#AC7283' },
  { d: 'M26 105Q57 79 98 101T175 102Q201 95 234 92V128H26Z', fill: '#735471' },
  { d: 'M26 117Q65 98 103 113Q123 120 148 118L204 109L234 97V144H26Z', fill: '#493956' },
  { d: 'M26 124H234V180H26Z', fill: '#726484' },
  { d: 'M124 125H191L160 127ZM157 130H180L143 132ZM168 136H147L163 138Z', fill: '#FBC699' },
  { d: 'M26 127Q76 128 127 158L174 152Q193 140 234 137V183H26Z', fill: '#3C304F' },
  { d: 'M26 148L80 156L112 165L166 157L234 149V181H26Z', fill: '#281F39' },
  { d: 'M26 137H234V140H26ZM70 139H73V180H70ZM187 139H190V180H187ZM128 16H132V182H128Z', fill: '#211932' },
  { d: 'M26 136H234V137H26ZM26 178H234V180H26Z', fill: '#D6A27F' },
] as const;

// Shallow curved hems and a contrasting woven seam keep individual pleats legible as they gather.
export const curtainPleats = Array.from({ length: 5 }, (_, index) => ({
  x: index * 26,
  path: 'M0 15H26V181Q13 189 0 181Z',
  seam: 'M0 176Q13 184 26 176V177Q13 185 0 177Z',
}));
