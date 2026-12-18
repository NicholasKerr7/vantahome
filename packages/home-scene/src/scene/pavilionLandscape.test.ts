import { Box3, Matrix4, Mesh, Raycaster, Triangle, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { PAVILION_ROTATION, PAVILION_SITE, pavilionPlanPoint } from './pavilionLayout';
import { landscapeMesh, loadLandscape } from './testing/loadLandscape';

const toLocal = new Matrix4().makeRotationY(PAVILION_ROTATION)
  .scale(new Vector3().setScalar(PAVILION_SITE.scale)).setPosition(...PAVILION_SITE.position).invert();
const footprint = new Box3(new Vector3(...pavilionPlanPoint(0, 4100, 1)), new Vector3(...pavilionPlanPoint(9700, 0, 3290)));

/** Check complete triangles, including long faces spanning the footprint with all three corners outside. */
function intrudesOnPavilion(mesh: Mesh): boolean {
  const matrix = toLocal.clone().multiply(mesh.matrixWorld);
  const position = mesh.geometry.getAttribute('position');
  const indices = mesh.geometry.index;
  const triangle = new Triangle();
  const corners = [triangle.a, triangle.b, triangle.c];
  for (let i = 0; i < (indices?.count ?? position.count); i += 3) {
    for (let corner = 0; corner < 3; corner++) {
      corners[corner].fromBufferAttribute(position, indices?.getX(i + corner) ?? i + corner).applyMatrix4(matrix);
    }
    if (footprint.intersectsTriangle(triangle)) return true;
  }
  return false;
}

describe('P06 footprint on the authored landscape', () => {
  it('leaves the full installed pavilion and standby bay clear of static geometry', async () => {
    const scene = await loadLandscape();
    const obstructions: string[] = [];
    scene.traverseVisible(node => {
      if (node instanceof Mesh && intrudesOnPavilion(node)) obstructions.push(node.name);
    });
    expect(obstructions).toEqual([]);
  });

  it('connects the garden to the terrace across all eight slabs without overlapping the floor finish', async () => {
    const scene = await loadLandscape();
    const walk = landscapeMesh(scene, 'estate-pavilion-walk');
    const floor = PAVILION_SITE.position[1] + pavilionPlanPoint(0, 0, 0)[1] * PAVILION_SITE.scale;
    const down = new Raycaster(new Vector3(), new Vector3(0, -1, 0));
    for (const x of [1.25, 1.75, 2.25]) {
      let previous = -0.30;
      for (let i = 0; i < 8; i++) {
        down.ray.origin.set(x, 1, -2.5 + 0.825 * i);
        const height = down.intersectObject(walk)[0].point.y;
        expect(height).toBeGreaterThan(previous);
        expect(height).toBeLessThan(floor - 0.001);
        previous = height;
      }
      expect(floor - previous).toBeLessThan(0.02);
    }
  });
});
