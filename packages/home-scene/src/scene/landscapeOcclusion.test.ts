import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { LandscapeOcclusion } from './landscapeOcclusion';

/** Project a simple sloped plane directly into normalized device coordinates. */
function slope(x: number, y: number, offset = 0) {
  return new Vector3(x, y, x * 0.5 - y * 0.25 + offset);
}

describe('Landscape depth coverage', () => {
  it('compares local depth on slopes, accepts both windings and rejects crossings', () => {
    const grid = new LandscapeOcclusion(64, 48);
    const a = slope(-1, -1), b = slope(1, -1), c = slope(-1, 1);
    const left = slope(-0.75, -0.75, 0.1), right = slope(0.25, -0.75, 0.1);
    const top = slope(-0.75, 0.25, 0.1);
    for (const reversed of [false, true]) {
      grid.cover(a, reversed ? c : b, reversed ? b : c);
      expect(grid.hidden(left, top, right)).toBe(true);
      expect(grid.hidden(left, right, top)).toBe(true);
      expect(grid.hidden(left, right, slope(-0.75, 0.25, -0.01))).toBe(false);
      expect(grid.hiddenBox(left, new Vector3(0.25, 0.25, 0.6))).toBe(false);
      grid.clear();
      expect(grid.hidden(left, right, top)).toBe(false);
    }
  });

  it('never joins partial coverage across adjacent triangles or a hairline seam', () => {
    const grid = new LandscapeOcclusion(32, 32);
    const a = new Vector3(-1, -1, 0), b = new Vector3(1, -1, 0), c = new Vector3(-1, 1, 0);
    grid.cover(a, b, c);
    grid.cover(b, new Vector3(1, 1, 0), c);
    const seam = new Vector3(0.031, -0.031, 0.5);
    expect(grid.hidden(seam, seam, seam)).toBe(false);
    expect(grid.hiddenBox(seam, seam)).toBe(false);
    expect(grid.hiddenBox(new Vector3(-0.6, -0.6, 0.5), new Vector3(-0.4, -0.4, 0.8))).toBe(true);
    expect(grid.hidden(new Vector3(-0.5, -0.5, 0.5), seam, new Vector3(-0.7, -0.2, 0.5))).toBe(false);
  });

  it('retains touching geometry and keeps the nearest complete occluder', () => {
    const grid = new LandscapeOcclusion(16, 16);
    for (const z of [0.2, -0.1, 0.3]) {
      grid.cover(new Vector3(-2, -2, z), new Vector3(2, -2, z), new Vector3(-2, 2, z));
    }
    const p = new Vector3(-0.55, -0.55, -0.1);
    expect(grid.hidden(p, p, p)).toBe(false);
    p.z += 1e-7;
    expect(grid.hidden(p, p, p)).toBe(false);
    p.z = 0;
    expect(grid.hidden(p, p, p)).toBe(true);
    expect(grid.hiddenBox(p, p)).toBe(true);
  });

  it('fails open for bad depth, empty triangles, nonfinite inputs, clipped or oversized queries', () => {
    const grid = new LandscapeOcclusion(128, 128);
    const a = new Vector3(-1, -1, 0), b = new Vector3(1, -1, 0);
    const p = new Vector3(-0.8, -0.8, 0.6);
    for (const z of [-1.01, Infinity, NaN]) grid.cover(a, b, new Vector3(-1, 1, z));
    grid.cover(a, b, new Vector3(0, -1 + 1e-14, 0));
    expect(grid.hidden(p, p, p)).toBe(false);
    grid.cover(a, b, new Vector3(-1, 1, 0));
    expect(grid.hidden(p, p, p)).toBe(true);
    expect(grid.hidden(p, p, new Vector3(-1.1, -0.8, 0.6))).toBe(false);
    expect(grid.hiddenBox(p, new Vector3(0, 0, NaN))).toBe(false);
    expect(grid.hiddenBox(p, new Vector3(-0.1, -0.1, 0.7))).toBe(true);
    grid.cover(new Vector3(-4, -4, 0), new Vector3(4, -4, 0), new Vector3(0, 4, 0));
    expect(grid.hiddenBox(p, new Vector3(0.8, 0.8, 0.7))).toBe(false);
    expect(grid.hidden(p, new Vector3(-0.1, -0.8, 0.7), new Vector3(-0.8, -0.1, 0.7))).toBe(false);
  });
});
