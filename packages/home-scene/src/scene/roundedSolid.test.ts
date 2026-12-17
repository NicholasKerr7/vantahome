import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { describe, expect, it } from 'vitest';
import { roundedSolid } from './roundedSolid';

describe('indexed solid bevels', () => {
  it.each([
    { size: [0.86, 0.62, 0.26], radius: 0.042, segments: 2 },
    { size: [0.752, 0.016, 2.093], radius: 0.004, segments: 1 },
    { size: [0.32, 0.095, 0.25], radius: 0.095, segments: 2 },
  ] as const)('preserves the rendered surface of a $segments-segment solid with radius $radius', ({ size, radius, segments }) => {
    const solid = roundedSolid(size, segments, radius);
    const reference = new RoundedBoxGeometry(...size, segments, radius);
    const faces = solid.toNonIndexed();
    expect(solid.getAttribute('uv')).toBeUndefined();
    expect(solid.getAttribute('position').count).toBeLessThan(reference.getAttribute('position').count / 3);
    // Expand only in tests. Exact arrays include winding, vertex order, clamp and smooth edge normals.
    for (const attribute of ['position', 'normal']) {
      expect(faces.getAttribute(attribute).array).toEqual(reference.getAttribute(attribute).array);
    }
    reference.dispose();
    faces.dispose();
    solid.dispose();
  });

  it('isolates each room’s transforms and indices from other pieces and later visits', () => {
    const first = roundedSolid([2, 1, 1], 1, 0.02);
    const sibling = roundedSolid([2, 1, 1], 1, 0.02);
    const before = sibling.getAttribute('position').array.slice();
    first.rotateY(0.47).translate(1, 2, 3);
    first.getIndex()!.setX(0, 90);
    first.dispose();
    const next = roundedSolid([2, 1, 1], 1, 0.02);
    expect(sibling.getAttribute('position').array).toEqual(before);
    expect(next.getAttribute('position').array).toEqual(before);
    expect(sibling.getIndex()!.getX(0)).toBe(0);
    expect(next.getIndex()!.getX(0)).toBe(0);
    expect(next.getAttribute('normal').array).toEqual(sibling.getAttribute('normal').array);
    sibling.dispose();
    next.dispose();
  });
});
