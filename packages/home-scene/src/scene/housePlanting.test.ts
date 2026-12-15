import { readFileSync } from 'node:fs';
import { Box3, Group, Mesh, Texture, Vector3, type Object3D } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { describe, expect, it } from 'vitest';
import { addHousePlanting, disposeOldHouseShrubs, removeOldHouseShrubs } from './housePlanting';
import { disposePavilionReplacement, replaceBakedPavilion } from './pavilionReplacement';

/** Count rendered faces, including any fragments left over from the old rows under the porch. */
function survey(scene: Object3D) {
  const foundation = new Box3(new Vector3(-1, -0.5, -16), new Vector3(3.8, 0.3, 0));
  const point = new Vector3();
  let foundationIndices = 0, otherIndices = 0;
  scene.updateMatrixWorld(true);
  scene.traverseVisible((node) => {
    if (!(node instanceof Mesh) || !/^Site (Leaf|Soil)/.test(node.material.name)) return;
    const positions = node.geometry.getAttribute('position');
    const index = node.geometry.getIndex();
    for (let i = 0; i < index.count; i++) {
      point.fromBufferAttribute(positions, index.getX(i)).applyMatrix4(node.matrixWorld);
      if (foundation.containsPoint(point)) foundationIndices++;
      else otherIndices++;
    }
  });
  return { foundationIndices, otherIndices };
}

describe('foundation planting', () => {
  it('removes only 18 ball shrubs and their four beds, preserving cached and pavilion geometry', async () => {
    const bytes = readFileSync(new URL('../../public/models/landscape.glb', import.meta.url));
    const loader = new GLTFLoader().register(() => ({ name: 'GeometryOnly', loadTexture: async () => new Texture() }));
    const { scene } = await loader.parseAsync(Uint8Array.from(bytes).buffer, '');
    const original = survey(scene);
    expect(original.foundationIndices).toBe(3 * (18 * 80 + 4 * 12));
    for (const withPavilion of [false, true]) {
      const site = scene.clone(true);
      if (withPavilion) replaceBakedPavilion(site);
      const before = survey(site);
      removeOldHouseShrubs(site);
      removeOldHouseShrubs(site);
      expect(survey(site)).toEqual({ foundationIndices: 0, otherIndices: before.otherIndices });
      disposeOldHouseShrubs(site);
      disposePavilionReplacement(site);
      expect(survey(scene)).toEqual(original);
    }
  });

  it('keeps the driveway, porch and sills clear within three draws and 7k triangles', () => {
    const detail = new Group();
    addHousePlanting(detail);
    expect(detail.children).toHaveLength(3);
    const driveway = new Box3(new Vector3(-5, -1, -15.94), new Vector3(-0.93, 1, -10.85));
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
