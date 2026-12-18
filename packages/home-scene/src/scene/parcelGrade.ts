import site from '../site-layout.json';

// Measured from the edited Blender lawn in site metres. The lower landing
// interrupts the main slope before the final, shallower run to the boundary.
const mainSlope = 0.22;
const mainDrop = 2.82;
const outerSlope = 0.085;
const lowerLanding = 20.65;
const outerRun = 22.25;
const upperLanding = lowerLanding - mainDrop / mainSlope;
export const PARCEL_GRADE_BREAKS = [upperLanding, lowerLanding, outerRun] as const;

/** Absolute world Y of the open lawn at site X, excluding the house cut and raised paving. */
export function parcelGrade(x: number): number {
  const descent = Math.min(mainDrop, Math.max(0, (x - upperLanding) * mainSlope));
  return site.parcel.lawnElevation - descent - Math.max(0, x - outerRun) * outerSlope;
}

// Blender's arrival bridge and cantilevered terraces sit above the lower lawn.
// Outdoor tap placement uses the exposed top surface just as incoming rain does.
export const PARCEL_WALKS = [
  { minX: 7, maxX: 20.16, minZ: -19.91, maxZ: -17.55, height: -0.223 },
  { minX: 20.16, maxX: 21.84, minZ: -17.55, maxZ: -1.3, height: -0.223 },
  { minX: 18.55, maxX: 21.84, minZ: -1.3, maxZ: 0.3, height: -0.223 },
] as const;

// The bridge's street-facing bank rises to the upper level at the abutment.
// Its two sloped triangles taper back to the regular lawn at the foot of the bank.
const abutmentX = 10.97;
const bankRise = site.parcel.lawnElevation - parcelGrade(abutmentX);

/** Interpolate the authored lawn facets beneath the walking surfaces. */
export function lawnHeight(x: number, z: number): number {
  const grade = parcelGrade(x);
  if (z < -21.55 || z > -17.55 || x < upperLanding || x > lowerLanding) return grade;
  const span = x < abutmentX ? abutmentX - upperLanding : lowerLanding - abutmentX;
  const across = Math.abs(x - abutmentX) / span;
  const towardRoad = (-z - 19.89) / (21.55 - 19.89);
  return grade + bankRise * (1 - Math.max(across, towardRoad));
}

/** Keep path lights on the walking surface when a deck crosses the descending terrain. */
export function parcelSurfaceHeight(x: number, z: number): number {
  const walk = PARCEL_WALKS.find(({ minX, maxX, minZ, maxZ }) => x >= minX && x <= maxX && z >= minZ && z <= maxZ);
  return walk?.height ?? lawnHeight(x, z);
}

/** Mirror the same terrain profile in the plant and ground shaders without sampling a texture. */
export const PARCEL_GRADE_GLSL = `
  float parcelGrade(float x) {
    float descent = clamp((x - ${upperLanding.toFixed(7)}) * ${mainSlope}, 0., ${mainDrop});
    return ${site.parcel.lawnElevation} - descent - max(0., x - ${outerRun}) * ${outerSlope};
  }
`;
