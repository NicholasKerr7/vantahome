import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import site from '../site-layout.json';
import { landscapeMesh, loadLandscape } from './testing/loadLandscape';
import { parcelGrade } from './parcelGrade';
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
  it('keeps the planted perimeter inside the sloping lot with room for services, the gate and palms', async () => {
    const detail = await loadLandscape();
    let triangles = 0, obstructions = 0, wall = Infinity, trunk = Infinity;
    const point = new Vector3();
    for (const part of ['edging', 'leaves']) {
      const node = landscapeMesh(detail, 'estate-border-' + part);
      const positions = node.geometry.getAttribute('position');
      triangles += (node.geometry.index?.count ?? positions.count) / 3;
      for (let i = 0; i < positions.count; i++) {
        point.fromBufferAttribute(positions, i).applyMatrix4(node.matrixWorld);
        const { x, y, z } = point;
        wall = Math.min(wall, wallDistance(x, z));
        for (const [px, py] of site.planting.palms) trunk = Math.min(trunk, Math.hypot(x - px, z + py));
        const height = y - parcelGrade(x);
        if (!Number.isFinite(height) || height < -0.001 || height > 1.25 || !keepClear(x, z)) obstructions++;
      }
    }
    expect(wall).toBeGreaterThan(0.39);
    expect(trunk).toBeGreaterThan(0.67);
    expect(obstructions).toBe(0);
    expect(triangles).toBeLessThan(16000);
  });

  it('attaches wind only to living plants and restores their materials when leaving the property', async () => {
    const detail = await loadLandscape();
    const leaves = landscapeMesh(detail, 'estate-border-leaves');
    const mulch = landscapeMesh(detail, 'estate-border-edging');
    const original = leaves.material;
    const rigid = mulch.material;
    const wind = prepareVegetationWind(detail);
    expect(leaves.material).not.toBe(original);
    expect(leaves.customDepthMaterial).toBeDefined();
    expect(mulch.material).toBe(rigid);
    wind.dispose();
    expect(leaves.material).toBe(original);
  });
});
