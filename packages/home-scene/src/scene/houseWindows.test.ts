import { readFileSync } from 'node:fs';
import { Group, Mesh, Raycaster, Texture, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { describe, expect, it } from 'vitest';
import { addHouseWindows } from './houseWindows';
import { disposeExteriorOverview, prepareExteriorOverview } from './roomPrivacy';

/** The actual shell is the contract for the two batched pane sets and separate awning. */
async function loadExterior() {
  const bytes = readFileSync(new URL('../../public/models/exterior.glb', import.meta.url));
  const loader = new GLTFLoader().register(() => ({ name: 'GeometryOnly', loadTexture: async () => new Texture() }));
  const { scene } = await loader.parseAsync(Uint8Array.from(bytes).buffer, '');
  return scene;
}

describe('exterior window detailing', () => {
  it('fits both floors, keeps the kitchen sash clear and preserves the original privacy glass', async () => {
    const model = await loadExterior();
    const original = (model.getObjectByName('ground--glass') as Mesh).material;
    const privateModel = prepareExteriorOverview(model);
    for (const source of [model, privateModel]) {
      const glass = source.getObjectByName('ground--glass') as Mesh;
      const material = glass.material;
      const detail = new Group();
      addHouseWindows(source, detail);
      expect(detail.children).toHaveLength(4);
      expect(glass.material).toBe(material);
      expect(material === original).toBe(source === model);
      if (source === privateModel) expect(material).toMatchObject({ transparent: false, opacity: 1 });
      const film = detail.getObjectByName('house-window-reflection') as Mesh;
      expect(film.geometry.index?.count).toBe(23 * 2 * 3);
      expect(film.material).toMatchObject({ transparent: true, depthWrite: false });
      // Look straight through the kitchen aperture, then at the next opening on the same wall.
      const kitchen = new Raycaster(new Vector3(18, 1.595, -11.71), new Vector3(-1, 0, 0), 0, 2);
      expect(kitchen.intersectObject(detail)).toHaveLength(0);
      const nextWindow = new Raycaster(new Vector3(18, 1.53, -14.9), new Vector3(-1, 0, 0), 0, 2);
      expect(nextWindow.intersectObject(detail)[0]?.object).toBe(film);
      const master = new Raycaster(new Vector3(8, 4.4, -18), new Vector3(0, 0, 1), 0, 2);
      expect(master.intersectObject(detail)[0]?.object).toBe(film);
      detail.traverse((node) => {
        if (node instanceof Mesh) {
          node.geometry.dispose();
          node.material.dispose();
        }
      });
    }
    disposeExteriorOverview(privateModel);
  });
});
