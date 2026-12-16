import { Box3, Group, Mesh, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { houseWorldPoint } from '../housePose';
import site from '../site-layout.json';
import { addHousePlanting } from './housePlanting';

describe('foundation planting', () => {
  it('keeps the driveway, porch and sills clear within three draws and 7k triangles', () => {
    const detail = new Group();
    addHousePlanting(detail);
    expect(detail.children).toHaveLength(3);
    // Invert the house pose to compare the fixed driveway with the foundation's local vertices.
    const court = site.driveway.polygon.map(([x, north]) => new Vector3(...houseWorldPoint([x, 0, -north])));
    const driveway = new Box3().setFromPoints(court).expandByVector(new Vector3(0, 2, 0));
    const entrance = new Box3(new Vector3(-5, -1, -10.316), new Vector3(4.25, 2.1, -8.25));
    const point = new Vector3();
    let triangles = 0, intrusions = 0;
    for (const node of detail.children) {
      if (!(node instanceof Mesh)) throw new Error('Expected a batched planting mesh');
      triangles += node.geometry.getIndex().count / 3;
      const positions = node.geometry.getAttribute('position');
      for (let i = 0; i < positions.count; i++) {
        point.fromBufferAttribute(positions, i);
        const atEntry = point.x > 2.7 && point.x < 3.67 && point.z > -11.26 && point.z < -7.26;
        if (!Number.isFinite(point.lengthSq()) || point.y > (atEntry ? 1.82 : 0.8) || driveway.containsPoint(point)
          || entrance.containsPoint(point)) intrusions++;
      }
      node.geometry.dispose();
      node.material.dispose();
    }
    expect(intrusions).toBe(0);
    expect(triangles).toBeLessThan(7000);
  });
});
