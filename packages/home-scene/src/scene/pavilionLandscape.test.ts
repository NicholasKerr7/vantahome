import { readFileSync } from 'node:fs';
import { Box3, Matrix4, Mesh, Texture, Vector3, type Object3D } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { describe, expect, it } from 'vitest';
import { PAVILION_ORIGIN, PAVILION_ROTATION } from './pavilionLayout';
import { disposePavilionReplacement, replaceBakedPavilion } from './pavilionReplacement';

const toLocal = new Matrix4().makeRotationY(PAVILION_ROTATION).setPosition(...PAVILION_ORIGIN).invert();
const standby = new Box3(new Vector3(3, -0.199, -1.65), new Vector3(6.75, 3.09, 2.45));
const approach = new Box3(new Vector3(3, -0.33, 1.5), new Vector3(10.6, -0.19, 5.5));

/** Read the shipped mesh and its named material batches without requiring a browser image decoder. */
async function loadLandscape() {
  const bytes = readFileSync(new URL('../../public/models/landscape.glb', import.meta.url));
  const loader = new GLTFLoader().register(() => ({ name: 'GeometryOnly', loadTexture: async () => new Texture() }));
  const { scene } = await loader.parseAsync(Uint8Array.from(bytes).buffer, '');
  scene.updateMatrixWorld(true);
  return scene;
}

/** Sample drawn indices only. Retired vertices may still be stored but must never be rendered. */
function survey(scene: Object3D) {
  const palm = new Map<string, number>();
  const unaffected = new Map<string, number>();
  const paths = new Map<string, number[]>();
  let intrusions = 0;
  const point = new Vector3();
  scene.traverseVisible((node) => {
    if (!(node instanceof Mesh)) return;
    const name = node.material.name;
    const matrix = toLocal.clone().multiply(node.matrixWorld);
    const position = node.geometry.getAttribute('position');
    const indices = node.geometry.getIndex();
    const plant = /^Site (Leaf |Trunk|Bark|Soil)/.test(name);
    const paving = name === 'Luxury device graphite' || name === 'Luxury device limestone';
    for (let i = 0; i < (indices?.count ?? position.count); i += 1) {
      point.fromBufferAttribute(position, indices?.getX(i) ?? i).applyMatrix4(matrix);
      if (standby.containsPoint(point)) intrusions += 1;
      if (plant) {
        const region = Math.hypot(point.x - 7.515, point.z - 0.2) < 1.5 ? palm : unaffected;
        region.set(name, (region.get(name) ?? 0) + 1);
      }
      if (paving && approach.containsPoint(point)) {
        const levels = paths.get(name) ?? [];
        levels.push(point.y);
        paths.set(name, levels);
      }
    }
  });
  return { intrusions, palm, unaffected, paths };
}

describe('P06 footprint on the authored landscape', () => {
  it('clears one complete palm and recesses intact approach pieces without changing the cached model', async () => {
    const original = await loadLandscape();
    const before = survey(original);
    const scene = original.clone(true);
    replaceBakedPavilion(scene);
    const after = survey(scene);

    expect(before.intrusions).toBeGreaterThan(0);
    expect(after.intrusions).toBe(0);
    expect(before.palm.size).toBe(6);
    expect(after.palm.size).toBe(0);
    expect(after.unaffected).toEqual(before.unaffected);
    expect(before.paths.size).toBe(2);
    for (const [name, levels] of before.paths) {
      const lowered = after.paths.get(name)!;
      expect(lowered).toHaveLength(levels.length);
      expect(Math.max(...lowered)).toBeLessThan(-0.207);
      expect(lowered.every((level, i) => Math.abs(level - levels[i] + 0.008) < 1e-6)).toBe(true);
    }
    replaceBakedPavilion(scene);
    expect(survey(scene)).toEqual(after);
    disposePavilionReplacement(scene);
    expect(survey(original)).toEqual(before);
  });
});
