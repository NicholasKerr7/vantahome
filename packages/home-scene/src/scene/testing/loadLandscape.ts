import { readFileSync } from 'node:fs';
import { Mesh, Texture, type Object3D } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';

/** Read the shipped estate and its named batches without requiring a browser image decoder. */
export async function loadLandscape(name: 'landscape' | 'gate' | 'exterior' | 'lower' = 'landscape') {
  const bytes = readFileSync(new URL(`../../../public/models/${name}.glb`, import.meta.url));
  const loader = new GLTFLoader().register(() => ({ name: 'GeometryOnly', loadTexture: async () => new Texture() }));
  const { scene } = await loader.parseAsync(Uint8Array.from(bytes).buffer, '');
  scene.updateMatrixWorld(true);
  return scene;
}

/** Fail at the missing batch name instead of silently testing an empty set of vertices. */
export function landscapeMesh(scene: Object3D, name: string): Mesh {
  const mesh = scene.getObjectByName(name);
  if (!(mesh instanceof Mesh) || !mesh.visible) throw new Error(`Expected visible landscape mesh ${name}`);
  return mesh;
}
