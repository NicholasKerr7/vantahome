import { BoxGeometry, BufferAttribute, BufferGeometry, Float32BufferAttribute, Vector3 } from 'three';

type Segments = 1 | 2;
type Size = readonly [number, number, number];

/**
 * A bevel has the same directions and triangle order at every size. Keep the indexed
 * face grids and compute their unit directions once, before any room-specific transforms.
 */
function bevelTemplate(segments: Segments) {
  const divisions = 2 * segments + 1;
  const box = new BoxGeometry(1, 1, 1, divisions, divisions, divisions);
  const points = box.getAttribute('position');
  const corners = new Int8Array(points.count * 3);
  // Keep full precision until the final shape is sized, matching Three's rounded positions.
  const directions = new Float64Array(corners.length);
  const direction = new Vector3();
  const halfCell = 0.5 / divisions;
  for (let i = 0; i < points.count; i++) {
    direction.fromBufferAttribute(points, i);
    for (let axis = 0; axis < 3; axis++) {
      const value = direction.getComponent(axis);
      const side = Math.sign(value);
      corners[i * 3 + axis] = side;
      direction.setComponent(axis, value - side * halfCell);
    }
    direction.normalize().toArray(directions, i * 3);
  }
  return { corners, directions, index: box.getIndex()! };
}

const templates: Partial<Record<Segments, ReturnType<typeof bevelTemplate>>> = {};

/** Size an independent, untextured rounded solid. Only two small CPU templates survive a view change. */
export function roundedSolid(size: Size, segments: Segments, radius: number): BufferGeometry {
  const { corners, directions, index } = templates[segments] ??= bevelTemplate(segments);
  const [width, height, depth] = size;
  const r = Math.min(radius, width / 2, height / 2, depth / 2);
  const inset = [width / 2 - r, height / 2 - r, depth / 2 - r];
  const positions = new Float32Array(directions.length);
  for (let i = 0; i < positions.length; i++) {
    positions[i] = corners[i] * inset[i % 3] + directions[i] * r;
  }
  const geometry = new BufferGeometry();
  geometry.setIndex(index.clone());
  geometry.setAttribute('position', new BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new Float32BufferAttribute(directions, 3));
  return geometry;
}
