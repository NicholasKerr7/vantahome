import { Box3, InstancedMesh, Matrix4, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { getDevice } from '../data';
import { PEDESTRIAN_GATE_ID } from '../pedestrianGate';
import site from '../site-layout.json';
import { disposeHouseDetail } from './houseExterior';
import { createPedestrianLeaf, pedestrianAngle } from './pedestrianEntrance';
import { getGatePosition } from './siteGeometry';

const { gate, pedestrianGate: side } = site.runtime;

/** Measure every real fin and pull separately to avoid a false collision from the entire bounding box. */
function leafBounds(level: number, leaf: ReturnType<typeof createPedestrianLeaf>, withinPortal?: Box3) {
  leaf.rotation.y = pedestrianAngle(level);
  leaf.updateMatrixWorld(true);
  const bounds = new Box3();
  const part = new Matrix4();
  for (const batch of leaf.children) {
    if (!(batch instanceof InstancedMesh)) throw new Error('Expected a batched gate leaf');
    batch.geometry.computeBoundingBox();
    for (let index = 0; index < batch.count; index++) {
      batch.getMatrixAt(index, part);
      const solid = batch.geometry.boundingBox!.clone().applyMatrix4(part.premultiply(batch.matrixWorld));
      bounds.union(solid);
      // Past the back face of the stone pier, the inside pull is free to pass behind it.
      if (solid.min.z <= gate.openingStart[2] + 0.29) withinPortal?.union(solid);
    }
  }
  return bounds;
}

describe('Pedestrian entrance', () => {
  it('keeps a separate street-right hinge inside the original driveway frontage', () => {
    const device = getDevice(PEDESTRIAN_GATE_ID)!;
    expect(device.position).toEqual(side.pivot);
    expect(device.dimensions).toEqual([side.leafWidth, side.leafHeight, side.leafDepth]);
    expect(device.hotspot[0]).toEqual(side.centerX);
    expect(side.centerX - side.openingWidth / 2).toBeGreaterThan(site.driveway.polygon[0][0]);
    expect(gate.openingStart[0] - (side.centerX + side.openingWidth / 2)).toBeCloseTo(0.4);
    expect(gate.width).toBeCloseTo(4.5);
    expect(getDevice('entry-gate')!.hotspot[0]).toBe(gate.position[0]);
    expect(getDevice('entry-gate')!.dimensions[0]).toBe(gate.width);
  });

  it('clears both jambs, the entire slider travel, driveway and canopy for the whole swing', () => {
    const leaf = createPedestrianLeaf();
    const vehicleLimit = Math.min(getGatePosition(0)[0], getGatePosition(100)[0]) - gate.width / 2;
    const limits = new Box3();
    const withinPortal = new Box3();
    for (let percent = 0; percent <= 100; percent++) limits.union(leafBounds(percent, leaf, withinPortal));
    expect(limits.min.x).toBeGreaterThan(side.centerX - side.openingWidth / 2 + 0.016);
    expect(withinPortal.max.x).toBeLessThan(side.centerX + side.openingWidth / 2 - 0.016);
    expect(limits.max.x).toBeLessThan(vehicleLimit);
    expect(limits.min.y).toBeGreaterThan(site.driveway.elevation + 0.02);
    expect(limits.max.y).toBeLessThan(1.77);
    const open = leafBounds(100, leaf);
    expect(open.max.z).toBeGreaterThan(side.pivot[2] + 1.1);
    expect(open.min.x - (side.centerX - side.openingWidth / 2)).toBeGreaterThan(1);
    const closed = leafBounds(0, leaf);
    expect(closed.getSize(new Vector3()).x).toBeCloseTo(side.leafWidth);
    disposeHouseDetail(leaf);
  });

  it('restores a saved pose immediately and reverses from the visible angle without jumping', () => {
    expect(pedestrianAngle(50)).toBeCloseTo(Math.PI / 4);
    expect(pedestrianAngle(NaN)).toBe(0);
    expect(pedestrianAngle(101)).toBe(Math.PI / 2);
    const mid = pedestrianAngle(100, 0, 1 / 30);
    expect(mid).toBeGreaterThan(0);
    const reversed = pedestrianAngle(0, mid, 1 / 30);
    expect(reversed).toBeLessThan(mid);
    expect(reversed).toBeGreaterThan(0);
    let angle = reversed;
    for (let frame = 0; frame < 120; frame++) angle = pedestrianAngle(0, angle, 1 / 60);
    expect(angle).toBe(0);
  });
});
