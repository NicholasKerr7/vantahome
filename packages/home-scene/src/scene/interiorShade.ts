import { loggiaShadows } from './gardenLoggia';
import { terraceShadows } from './terraceLiving';
import { familyShadows } from './familyLounge';
import { fitnessShadows } from './fitnessStudio';
import { laundryShadows } from './laundryAtelier';
import { bathShadowFootprints } from './guestBath';
import { bedroomShadows } from './guestLounge';
import { guestBedrooms, guestBaths, type GuestRoomId } from './guestFinishes';
import {
  DataTexture, Float32BufferAttribute, LinearFilter, LinearMipmapLinearFilter, Mesh,
  MeshStandardMaterial, type Group,
} from 'three';

// Soft footprints use the actual plinths and chair feet. No screen-space pass or battery cost per frame.
type Footprint = [x: number, z: number, halfWidth: number, halfDepth: number, penumbra: number, strength: number];
const living: Footprint[] = [
  [7.33, -10.04, 0.94, 0.48, 0.27, 0.71], [8.81, -9.71, 0.47, 0.786, 0.26, 0.69],
  [6.41, -7.835, 0.234, 0.234, 0.32, 0.77], [8.87, -7.836, 0.214, 0.214, 0.255, 0.75],
  [7.398, -8.961, 0.28, 0.174, 0.27, 0.71], [8.02, -8.571, 0.139, 0.139, 0.184, 0.73],
  [5.362, -7.698, 0.128, 0.128, 0.228, 0.78], [5.516, -11.34, 0.514, 0.185, 0.424, 0.47],
];
const kitchen: Footprint[] = [
  [15.368, -14.047, 1.143, 0.302, 0.24, 0.68], [16.18, -12.592, 0.323, 1.794, 0.24, 0.73],
  [13.19, -12.215, 0.422, 0.386, 0.221, 0.77], [12.946, -13.524, 0.192, 0.875, 0.19, 0.68],
];

/** Footprints of the two pedestal bases and six settings, including the outward splay of each foot. */
function diningShadows(): Footprint[] {
  const patches: Footprint[] = [[12.4, -8.775, 0.825, 0.34, 0.716, 0.32], [14.06, -10, 0.112, 0.112, 0.18, 0.71]];
  for (const side of [-1, 1]) {
    patches.push([12.4 + side * 0.433, -8.775, 0.141, 0.141, 0.206, 0.68]);
    for (const seat of [-1, 0, 1]) {
      const x = 12.4 + (seat ? seat * 0.42 : side * 1.145);
      const z = -8.775 + (seat ? side * 0.642 : 0);
      patches.push([x, z, 0.132, 0.132, 0.321, 0.26]);
      for (const u of [-1, 1]) for (const v of [-1, 1]) {
        const offset = side * (0.17 * u - 0.034);
        patches.push([x + (seat ? v * 0.176 : offset), z + (seat ? offset : v * 0.176), 0.017, 0.017, 0.094, 0.61]);
      }
    }
  }
  return patches;
}

// Keep contact shadows on the same local floor as the millwork, including the two bench feet.
const master: Footprint[] = [
  [10, -15.19, 0.94, 1.03, 0.31, 0.78],
  [8.655, -15.9, 0.223, 0.202, 0.17, 0.72], [11.345, -15.9, 0.223, 0.202, 0.17, 0.72],
  [9.48, -13.635, 0.116, 0.19, 0.18, 0.64], [10.52, -13.635, 0.116, 0.19, 0.18, 0.64],
  [10, -13.635, 0.669, 0.133, 0.226, 0.27], [11.77, -12.36, 0.214, 0.214, 0.26, 0.74],
  [11.06, -12.43, 0.127, 0.127, 0.135, 0.62], [9.72, -11.92, 0.85, 0.136, 0.272, 0.48],
  [7.86, -15.36, 0.135, 0.135, 0.14, 0.69],
];
const dressing: Footprint[] = [
  [6.215, -15.668, 0.972, 0.25, 0.18, 0.72], [7.056, -14.784, 0.167, 0.49, 0.13, 0.67],
  [6.215, -12.054, 0.924, 0.24, 0.275, 0.58],
];
const spa: Footprint[] = [
  [3.60, -13.873, 0.305, 0.665, 0.18, 0.62], [3.58, -15.64, 0.16, 0.215, 0.24, 0.52],
  [4.04, -14.42, 0.069, 0.069, 0.06, 0.65], [4.775, -15.455, 0.15, 0.328, 0.185, 0.4],
];
const guestShadows = Object.fromEntries([
  ...guestBedrooms.map((id) => [id, bedroomShadows(id)]),
  ...guestBaths.map((id) => [id, bathShadowFootprints(id)]),
]) as Record<GuestRoomId, Footprint[]>;
const footprints = {
  ...guestShadows, living, dining: diningShadows(), kitchen, master, dressing, spa,
  loggia: loggiaShadows, terrace: terraceShadows,
  family: familyShadows, gym: fitnessShadows, laundry: laundryShadows,
};
type Bounds = readonly [number, number, number, number];
const resolution = 192;

/** Bake at room scale once. Limit each falloff calculation to its small rectangle of affected texels. */
function shadowField(room: keyof typeof footprints, [x0, x1, z0, z1]: Bounds) {
  const data = new Uint8Array(resolution * resolution * 4).fill(255);
  const dx = (x1 - x0) / resolution, dz = (z1 - z0) / resolution;
  for (const [x, z, w, h, blur, strength] of footprints[room]) {
    const i0 = Math.max(0, Math.floor((x - w - blur - x0) / dx));
    const i1 = Math.min(resolution, Math.ceil((x + w + blur - x0) / dx));
    const j0 = Math.max(0, Math.floor((z - h - blur - z0) / dz));
    const j1 = Math.min(resolution, Math.ceil((z + h + blur - z0) / dz));
    for (let j = j0; j < j1; j++) {
      const dv = Math.max(0, Math.abs(z0 + (j + 0.5) * dz - z) - h);
      for (let i = i0; i < i1; i++) {
        const du = Math.max(0, Math.abs(x0 + (i + 0.5) * dx - x) - w);
        const t = Math.min(1, (du * du + dv * dv) / (blur * blur));
        const k = 4 * (i + j * resolution);
        const value = data[k] * (1 - strength * (1 - t) ** 3);
        data[k] = data[k + 1] = data[k + 2] = value;
      }
    }
  }
  return data;
}

/** Project one receiving field across both the rug and stone so contact never breaks at a rug edge. */
export function groundFurniture(group: Group, zone: keyof typeof footprints, bounds: Bounds) {
  const [x0, x1, z0, z1] = bounds;
  const data = shadowField(zone, bounds);
  for (const finish of ['floor', 'parquet', 'rug']) {
    const mesh = group.getObjectByName(zone + '-' + finish);
    if (!(mesh instanceof Mesh && mesh.material instanceof MeshStandardMaterial)) continue;
    const points = mesh.geometry.getAttribute('position');
    const uv = new Float32Array(points.count * 2);
    for (let i = 0; i < points.count; i++) {
      uv[i * 2] = (points.getX(i) - x0) / (x1 - x0);
      uv[i * 2 + 1] = (points.getZ(i) - z0) / (z1 - z0);
    }
    mesh.geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
    const texture = new DataTexture(data, resolution, resolution);
    texture.magFilter = LinearFilter;
    texture.minFilter = LinearMipmapLinearFilter;
    texture.generateMipmaps = true;
    texture.needsUpdate = true;
    mesh.material.map = texture;
  }
}
