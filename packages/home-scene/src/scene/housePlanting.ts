import {
  Box3, BoxGeometry, BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Mesh,
  MeshBasicMaterial, MeshStandardMaterial, Vector3, type Group, type Object3D,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import site from '../site-layout.json';

interface Bed {
  x: number;
  z: number;
  length: number;
  width: number;
  count: number;
  alongZ?: boolean;
  soilHeight?: number;
}

// Leave the door swing, porch, laundry approach, meter and terrace completely clear.
const beds: readonly Bed[] = [
  { x: -0.475, z: -13.73, length: 3.38, width: 0.52, count: 6, alongZ: true },
  { x: 2.59, z: -1.55, length: 2.22, width: 0.48, count: 4, alongZ: true },
  { x: 3.10, z: -16.70, length: 2.86, width: 0.60, count: 5 },
  { x: 10.60, z: -16.70, length: 3.18, width: 0.60, count: 5 },
  { x: 5.61, z: 0.54, length: 3.14, width: 0.58, count: 5 },
  { x: 11.54, z: 0.54, length: 1.94, width: 0.58, count: 3 },
];
const grade = site.parcel.lawnElevation;
const mulch = grade + 0.315;
const shrubMaterials = new Set(['Site Leaf light', 'Site Leaf middle', 'Site Soil']);
// The first four authored beds are the house rows. Their soil projects 90 mm past the foliage radius.
const oldBeds = site.planting.shrubs.slice(0, 4).map(({ a, b, width }) => {
  const allowance = width / 2 + 0.10;
  return new Box3(
    new Vector3(a[0] - allowance, grade - 0.05, -b[1] - allowance),
    new Vector3(a[0] + allowance, grade + 0.55, -a[1] + allowance),
  );
});

/** Filter the four obsolete house rows from the cloned GLB, keeping the perimeter beds and palms. */
export function removeOldHouseShrubs(siteModel: Object3D): void {
  siteModel.updateMatrixWorld(true);
  siteModel.traverse((node) => {
    if (!(node instanceof Mesh) || !shrubMaterials.has(node.material.name)) return;
    const geometry: BufferGeometry = node.geometry;
    const index = geometry.getIndex();
    if (!index) return;
    const positions = geometry.getAttribute('position');
    const point = new Vector3();
    const inside = new Uint8Array(positions.count);
    for (let i = 0; i < positions.count; i++) {
      point.fromBufferAttribute(positions, i).applyMatrix4(node.matrixWorld);
      inside[i] = Number(oldBeds.some((box) => box.containsPoint(point)));
    }
    const keep: number[] = [];
    for (let i = 0; i < index.count; i += 3) {
      const a = index.getX(i), b = index.getX(i + 1), c = index.getX(i + 2);
      if (!inside[a] || !inside[b] || !inside[c]) keep.push(a, b, c);
    }
    if (keep.length === index.count) return;
    // The pavilion may already own a local copy of this batch. Reuse its geometry and disposal.
    if (!node.userData.pavilionReplacementGeometry) {
      node.geometry = geometry.clone();
      node.userData.houseShrubGeometry = true;
    }
    node.geometry.setIndex(keep);
    // The pavilion filter can add a full-length draw group to these single-material batches.
    node.geometry.clearGroups();
  });
}

/** Release only batches copied here, leaving the cached model and the pavilion's own copies alone. */
export function disposeOldHouseShrubs(siteModel: Object3D): void {
  siteModel.traverse((node) => {
    if (node instanceof Mesh && node.userData.houseShrubGeometry) node.geometry.dispose();
  });
}

interface Surface {
  positions: number[];
  colors: number[];
  indices: number[];
}

/** Share one indexed surface across every bed, with soft tonal transitions built into its vertices. */
function buildSurface(data: Surface, channels: 3 | 4): BufferGeometry {
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new Float32BufferAttribute(data.positions, 3));
  geometry.setAttribute('color', new Float32BufferAttribute(data.colors, channels));
  geometry.setIndex(data.indices);
  geometry.computeVertexNormals();
  return geometry;
}

/** Join two successive three-point folds of a leaf blade. */
function joinFold(surface: Surface, start: number): void {
  for (let i = start; i < start + 2; i++) surface.indices.push(i, i + 1, i + 3, i + 1, i + 4, i + 3);
}

/** Arch the outer blades outwards while the lighter inner whorl stays taller and tightly furled. */
function addRosette(surface: Surface, bed: Bed, plant: number, seed: number): void {
  const baseY = bed.soilHeight ?? mulch;
  const spacing = bed.length / bed.count;
  const station = (plant + 0.5) * spacing - bed.length / 2;
  const cross = 0.028 * Math.sin(seed * 3.7);
  const x = bed.x + (bed.alongZ ? cross : station);
  const z = bed.z + (bed.alongZ ? station : cross);
  const stature = (bed.soilHeight ? 1.04 : 0.64) + 0.085 * Math.sin(2.27 * seed);
  const root = new Color('#16392e');
  for (let leaf = 0; leaf < 14; leaf++) {
    const inner = leaf / 13;
    const angle = leaf * 2.39996 + seed * 0.97;
    const cosine = Math.cos(angle), sine = Math.sin(angle);
    const radial = (1 - inner * 0.76) * (0.98 + 0.1 * Math.sin(seed + leaf * 7));
    const lengthX = (bed.alongZ ? bed.width : spacing) * 0.56 * radial;
    const lengthZ = (bed.alongZ ? spacing : bed.width) * 0.56 * radial;
    const height = stature * (0.32 + 0.68 * inner);
    const color = new Color(leaf % 3 === 0 ? '#397763' : '#488461').lerp(new Color('#c7ce72'), inner * 0.74);
    for (let row = 0; row < 4; row++) {
      const t = row * 0.265;
      const reach = t ** 1.45;
      const halfWidth = (0.073 - inner * 0.025) * (0.10 + Math.sin(Math.PI * t));
      const rise = t * height + Math.sin(t * Math.PI) * (1 - inner) * 0.135;
      const base = surface.positions.length / 3;
      for (const side of [-1, 0, 1]) {
        surface.positions.push(x + lengthX * reach * cosine - side * halfWidth * sine,
          baseY - 0.012 + rise + Math.abs(side) * halfWidth * 0.38,
          z + lengthZ * reach * sine + side * halfWidth * cosine);
        const tone = root.clone().lerp(color, t).multiplyScalar(side === 0 ? 1.22 : 0.88);
        surface.colors.push(tone.r, tone.g, tone.b);
      }
      if (row) joinFold(surface, base - 3);
    }
    const tip = surface.positions.length / 3;
    surface.positions.push(x + lengthX * cosine, baseY + height, z + lengthZ * sine);
    surface.colors.push(color.r, color.g, color.b);
    surface.indices.push(tip - 3, tip - 2, tip, tip - 2, tip - 1, tip);
  }
}

/** A recessed plinth, narrow warm reveal and raised stone lip keep each trough visually grounded. */
function addTrough(parts: BoxGeometry[], shade: Surface, bed: Bed): void {
  const width = bed.alongZ ? bed.width : bed.length;
  const depth = bed.alongZ ? bed.length : bed.width;
  /** Tint each primitive before batching so the finish changes cost no extra render passes. */
  function layer(inset: number, bottom: number, top: number, tint: string) {
    const part = new BoxGeometry(width - 2 * inset, top - bottom, depth - 2 * inset);
    part.translate(bed.x, grade + (bottom + top) / 2, bed.z);
    const color = new Color(tint);
    const values = new Float32Array(part.getAttribute('position').count * 3);
    for (let i = 0; i < values.length; i += 3) color.toArray(values, i);
    part.setAttribute('color', new Float32BufferAttribute(values, 3));
    parts.push(part);
  }
  layer(0.024, -0.01, 0.059, '#262526');
  layer(0, 0.059, 0.279, '#49484a');
  layer(0.004, 0.279, 0.294, '#b99160');
  layer(0, 0.294, 0.308, '#6a665f');
  layer(0.035, 0.308, 0.315, '#302822');

  const start = shade.positions.length / 3;
  for (const pad of [0, 0.14]) {
    for (const [x, z] of [[-1, -1], [-1, 1], [1, 1], [1, -1]]) {
      shade.positions.push(bed.x + x * (width / 2 + pad), grade + 0.009, bed.z + z * (depth / 2 + pad));
      shade.colors.push(0.015, 0.013, 0.018, pad === 0 ? 0.46 : 0);
    }
  }
  for (let side = 0; side < 4; side++) {
    const a = start + side, b = start + (side + 1) % 4;
    shade.indices.push(a, a + 4, b, b, a + 4, b + 4);
  }
}

/** Build the six foundation planters in three draws, with no textures or per-frame updates. */
export function addHousePlanting(detail: Group): void {
  const parts: BoxGeometry[] = [];
  const leaves: Surface = { positions: [], colors: [], indices: [] };
  const shade: Surface = { positions: [], colors: [], indices: [] };
  beds.forEach((bed, index) => {
    addTrough(parts, shade, bed);
    for (let i = 0; i < bed.count; i++) addRosette(leaves, bed, i, index * 11 + i);
  });
  // Flank the clear opening. The near urn encloses the original small terracotta pot.
  for (const [index, z] of [-10.786, -7.752].entries()) {
    addRosette(leaves, { x: 3.18, z, length: 0.905, width: 0.865, count: 1, soilHeight: 0.68 }, 0, 30 + index);
  }
  const stone = new Mesh(mergeGeometries(parts), new MeshStandardMaterial({ vertexColors: true, roughness: 0.72 }));
  parts.forEach((part) => part.dispose());
  const foliage = new Mesh(buildSurface(leaves, 3), new MeshStandardMaterial({ vertexColors: true, side: DoubleSide, roughness: 0.68 }));
  const shadow = new Mesh(buildSurface(shade, 4), new MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false }));
  stone.name = 'house-foundation-stone';
  foliage.name = 'house-foundation-rosettes';
  shadow.name = 'house-foundation-shadows';
  stone.castShadow = stone.receiveShadow = foliage.castShadow = foliage.receiveShadow = true;
  detail.add(stone, foliage, shadow);
}
