import { Group, Mesh, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import site from '../site-layout.json';
import { addEstateBorders } from './estateBorders';
import { prepareVegetationWind } from './vegetationWind';

/** Signed distance to the nearest side of the verified convex parcel in the scene's X/Z axes. */
function wallDistance(x: number, z: number): number {
  const polygon = site.parcel.vertices;
  return Math.min(...polygon.map(([u, v], i) => {
    const [nextX, nextY] = polygon[(i + 1) % polygon.length];
    const dx = nextX - u, dz = v - nextY;
    return ((z + v) * dx - (x - u) * dz) / Math.hypot(dx, dz);
  }));
}

/** Include service access, both end stops and the full sliding gate travel, not just its center. */
function keepClear(x: number, z: number): boolean {
  const gate = site.runtime.gate;
  const inTrack = x < gate.openingEnd[0] + gate.travelDistance + 0.3 && Math.abs(z - gate.position[2]) < 0.4;
  const inServices = [site.services.tileField, site.services.septicTank].some(({ bounds: [x0, x1, y0, y1] }) =>
    x >= x0 && x <= x1 && -z >= y0 && -z <= y1);
  return !inTrack && !inServices;
}

describe('tropical perimeter planting', () => {
  it('keeps the perimeter inside the lot, with room for access, palm collars and wind', () => {
    const detail = new Group();
    addEstateBorders(detail);
    expect(detail.children).toHaveLength(3);
    let triangles = 0, obstructions = 0, wall = Infinity, trunk = Infinity;
    const point = new Vector3();
    for (const node of detail.children) {
      if (!(node instanceof Mesh)) throw new Error('Expected a shared geometry batch');
      const positions = node.geometry.getAttribute('position');
      triangles += node.geometry.index.count / 3;
      for (let i = 0; i < positions.count; i++) {
        point.fromBufferAttribute(positions, i);
        const { x, y, z } = point;
        wall = Math.min(wall, wallDistance(x, z));
        for (const [px, py] of site.planting.palms) trunk = Math.min(trunk, Math.hypot(x - px, z + py));
        if (!Number.isFinite(y) || y > 1 || !keepClear(x, z)) obstructions++;
      }
      node.geometry.dispose();
      node.material.dispose();
    }
    expect(wall).toBeGreaterThan(0.39);
    expect(trunk).toBeGreaterThan(0.67);
    expect(obstructions).toBe(0);
    expect(triangles).toBeLessThan(16000);
  });

  it('attaches wind only to living plants and restores their materials when leaving the property', () => {
    const detail = new Group();
    addEstateBorders(detail);
    const leaves = detail.getObjectByName('estate-border-leaves') as Mesh;
    const mulch = detail.getObjectByName('estate-border-edging') as Mesh;
    const original = leaves.material;
    const rigid = mulch.material;
    const wind = prepareVegetationWind(detail);
    expect(leaves.material).not.toBe(original);
    expect(leaves.customDepthMaterial).toBeDefined();
    expect(mulch.material).toBe(rigid);
    wind.dispose();
    expect(leaves.material).toBe(original);
    for (const node of detail.children) {
      if (node instanceof Mesh) { node.geometry.dispose(); node.material.dispose(); }
    }
  });
});
