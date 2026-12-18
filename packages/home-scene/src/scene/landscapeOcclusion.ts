import type { Vector3 } from 'three';

const BIAS = 1e-6;
const MAX_QUERY_CELLS = 1024;

/** Never cull clipped queries or accept occluders that may cross the camera plane. */
function projectable(point: Vector3, extent: number): boolean {
  return Math.abs(point.x) <= extent && Math.abs(point.y) <= extent && Math.abs(point.z) <= 1;
}

/** Conservative depth grid for one projected view, with near at -1 and far at +1. */
export class LandscapeOcclusion {
  private readonly depth: Float32Array;

  /** Allocate once and reuse across camera or shadow projections. */
  constructor(private readonly width: number, private readonly height: number) {
    if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) || width < 1 || height < 1) {
      throw new RangeError('Occlusion grid dimensions must be positive integers.');
    }
    this.depth = new Float32Array(width * height);
    this.clear();
  }

  /** Discard the previous view before any new projection or visibility scope. */
  clear(): void {
    this.depth.fill(Infinity);
  }

  /** Only a single triangle covering all four corners can contribute a cell. */
  cover(a: Vector3, b: Vector3, c: Vector3): void {
    this.scan(a, b, c, false);
  }

  /** A single uncovered cell or inconclusive depth keeps the entire triangle visible. */
  hidden(a: Vector3, b: Vector3, c: Vector3): boolean {
    return this.scan(a, b, c, true);
  }

  /** Fast path for small projected bounds. An inconclusive box can be tested per triangle. */
  hiddenBox(min: Vector3, max: Vector3): boolean {
    if (!projectable(min, 1) || !projectable(max, 1) || min.x > max.x || min.y > max.y || min.z > max.z) return false;
    const x0 = Math.max(0, Math.floor((min.x + 1 - BIAS) * this.width / 2));
    const y0 = Math.max(0, Math.floor((min.y + 1 - BIAS) * this.height / 2));
    const x1 = Math.min(this.width - 1, Math.floor((max.x + 1 + BIAS) * this.width / 2));
    const y1 = Math.min(this.height - 1, Math.floor((max.y + 1 + BIAS) * this.height / 2));
    // A swept rotor spans more cells than a single triangle. Bound this one-time test separately.
    if ((x1 - x0 + 1) * (y1 - y0 + 1) > 4096) return false;
    for (let y = y0; y <= y1; y++) {
      const row = y * this.width;
      for (let x = x0; x <= x1; x++) if (this.depth[row + x] + BIAS >= min.z) return false;
    }
    return true;
  }

  /** Test edge half-planes at the worst corner for coverage and the best corner for possible contact. */
  private scan(a: Vector3, b: Vector3, c: Vector3, query: boolean): boolean {
    // Allow partially offscreen roofs, but discard extreme projections before doing plane arithmetic.
    const extent = query ? 1 : 16;
    if (!projectable(a, extent) || !projectable(b, extent) || !projectable(c, extent)) return false;
    const { width, height, depth } = this;
    const x0 = Math.max(0, Math.floor((Math.min(a.x, b.x, c.x) + 1 - BIAS) * width / 2));
    const y0 = Math.max(0, Math.floor((Math.min(a.y, b.y, c.y) + 1 - BIAS) * height / 2));
    const x1 = Math.min(width - 1, Math.floor((Math.max(a.x, b.x, c.x) + 1 + BIAS) * width / 2));
    const y1 = Math.min(height - 1, Math.floor((Math.max(a.y, b.y, c.y) + 1 + BIAS) * height / 2));
    if (x0 > x1 || y0 > y1 || (query && (x1 - x0 + 1) * (y1 - y0 + 1) > MAX_QUERY_CELLS)) return false;
    const nearest = Math.min(a.z, b.z, c.z);
    if (query && x0 === x1 && y0 === y1) return depth[y0 * width + x0] + BIAS < nearest;

    const area = (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
    const thin = Math.abs(area) < BIAS * BIAS;
    if (thin && !query) return false;
    const sign = area < 0 ? -1 : 1;
    const ax = (b.y - c.y) * sign, ay = (c.x - b.x) * sign;
    const bx = (c.y - a.y) * sign, by = (a.x - c.x) * sign;
    const cx = (a.y - b.y) * sign, cy = (b.x - a.x) * sign;
    const radiusX = (1 / width + BIAS) * (query ? -1 : 1);
    const radiusY = (1 / height + BIAS) * (query ? -1 : 1);
    const edgeA = Math.abs(ax) * radiusX + Math.abs(ay) * radiusY;
    const edgeB = Math.abs(bx) * radiusX + Math.abs(by) * radiusY;
    const edgeC = Math.abs(cx) * radiusX + Math.abs(cy) * radiusY;

    // NDC depth is affine in screen space. Bound the entire cell, including the edge margin.
    // For an edge-on query the nearest vertex is a safe bound even without a plane.
    const dzB = thin ? 0 : (b.z - a.z) / Math.abs(area);
    const dzC = thin ? 0 : (c.z - a.z) / Math.abs(area);
    const dx = bx * dzB + cx * dzC, dy = by * dzB + cy * dzC;
    const base = (thin ? nearest : a.z) + Math.abs(dx) * radiusX + Math.abs(dy) * radiusY;
    let touched = false;
    for (let y = y0; y <= y1; y++) {
      const py = (2 * y + 1) / height - 1;
      const row = y * width;
      for (let x = x0; x <= x1; x++) {
        const px = (2 * x + 1) / width - 1;
        if (ax * (px - b.x) + ay * (py - b.y) < edgeA
          || bx * (px - a.x) + by * (py - a.y) < edgeB
          || cx * (px - a.x) + cy * (py - a.y) < edgeC) continue;
        touched = true;
        const z = base + dx * (px - a.x) + dy * (py - a.y);
        if (query) {
          if (depth[row + x] + BIAS >= Math.max(nearest, z)) return false;
        } else if (z < depth[row + x]) depth[row + x] = z;
      }
    }
    return touched;
  }
}
