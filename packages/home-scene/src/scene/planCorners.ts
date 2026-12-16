import type { BufferGeometry } from 'three';
import { PLAN_WALL_HEIGHT } from './planSection';

interface Cap { left: number; right: number; back: number; front: number }

export const bevel = 0.005;
const tolerance = bevel + 0.001;
export const halfWidth = 0.076; // 152 mm masonry in both exports.

/** Read the horizontal faces of the exported walls, ignoring their bevels and vertical faces. */
export function sectionCaps(geometry: BufferGeometry) {
  const positions = geometry.getAttribute('position');
  const indices = geometry.index;
  const caps = new Map<string, Cap>();
  if (!indices) return [];
  for (let i = 0; i < indices.count; i += 3) {
    const a = indices.getX(i), b = indices.getX(i + 1), c = indices.getX(i + 2);
    if (Math.min(positions.getY(a), positions.getY(b), positions.getY(c)) < PLAN_WALL_HEIGHT - 0.0001) continue;
    const xs = [positions.getX(a), positions.getX(b), positions.getX(c)];
    const zs = [positions.getZ(a), positions.getZ(b), positions.getZ(c)];
    const left = Math.min(...xs), right = Math.max(...xs), back = Math.min(...zs), front = Math.max(...zs);
    // Both triangles of the same rectangular cap have the same extents.
    // Round the key only. GLB vertices along the same seam can differ by a few microns.
    const key = [left, right, back, front].map(metres => Math.round(metres * 10000)).join(',');
    caps.set(key, { left, right, back, front });
  }
  return [...caps.values()];
}

/** The two wall runs stop at their shared centre line. Fill only the exposed outer quarter of an L. */
export function planCorners(geometry: BufferGeometry) {
  const caps = sectionCaps(geometry);
  const corners: { x: number; z: number; width: number; depth: number }[] = [];
  for (const horizontal of caps) {
    const depth = (horizontal.front - horizontal.back) / 2 + bevel;
    if (Math.abs(depth - halfWidth) > tolerance) continue;
    const centreZ = (horizontal.front + horizontal.back) / 2;
    for (const vertical of caps) {
      const width = (vertical.right - vertical.left) / 2 + bevel;
      if (Math.abs(width - halfWidth) > tolerance) continue;
      const centreX = (vertical.left + vertical.right) / 2;
      const dx = Math.abs(horizontal.left - centreX) < tolerance ? -1 : 1;
      const dz = Math.abs(vertical.back - centreZ) < tolerance ? -1 : 1;
      if (dx === 1 && Math.abs(horizontal.right - centreX) >= tolerance) continue;
      if (dz === 1 && Math.abs(vertical.front - centreZ) >= tolerance) continue;
      const x = centreX + dx * width / 2, z = centreZ + dz * depth / 2;
      if (!caps.some(cap => x > cap.left && x < cap.right && z > cap.back && z < cap.front)) {
        corners.push({ x, z, width, depth });
      }
    }
  }
  return corners;
}
