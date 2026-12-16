import { Mesh, Vector3, type Object3D } from 'three';
import { UPPER_ELEVATION } from './types';

export type StairMode = 'ground' | 'upper' | 'full';

type Limits = [x0: number, x1: number, y0: number, y1: number, z0: number, z1: number];

/** Retire only complete triangles within a measured box. Keep adjacent parts of the same batch intact. */
export function retireParts(source: Object3D, name: string, [x0, x1, y0, y1, z0, z1]: Limits) {
  const mesh = source.getObjectByName(name);
  if (!(mesh instanceof Mesh) || !mesh.visible) return;
  const geometry = mesh.geometry;
  const positions = geometry.getAttribute('position');
  const indices = geometry.getIndex();
  const count = indices?.count ?? positions.count;
  const inside = new Uint8Array(positions.count);
  const point = new Vector3();
  mesh.updateWorldMatrix(true, false);
  for (let i = 0; i < positions.count; i++) {
    const { x, y, z } = point.fromBufferAttribute(positions, i).applyMatrix4(mesh.matrixWorld);
    if (x >= x0 && x <= x1 && y >= y0 && y <= y1 && z >= z0 && z <= z1) inside[i] = 1;
  }
  const keep: number[] = [];
  for (let i = 0; i < count; i += 3) {
    const a = indices?.getX(i) ?? i, b = indices?.getX(i + 1) ?? i + 1, c = indices?.getX(i + 2) ?? i + 2;
    if (!(inside[a] && inside[b] && inside[c])) keep.push(a, b, c);
  }
  if (keep.length === count) return;
  if (!keep.length) {
    mesh.visible = false;
    mesh.layers.disableAll();
    return;
  }
  // The living room may have already cut the old rug from this same batch.
  if (!mesh.userData.interiorCut) {
    mesh.geometry = geometry.clone();
    mesh.userData.interiorCut = true;
  }
  mesh.geometry.setIndex(keep);
  mesh.geometry.clearGroups();
}

/** Retire the superseded treads and horizontal bar guards on a furnished clone, never on the loader cache. */
export function clearOriginalStair(model: Object3D, mode: StairMode) {
  if (mode !== 'upper') {
    retireParts(model, 'ground--sand', [4.75, 7.71, -0.001, UPPER_ELEVATION + 0.001, -6.9, -4.5]);
    retireParts(model, 'ground--bronze', [4.82, 4.88, 1.47, 2.53, -6.88, -4.49]);
  }
  if (mode !== 'ground') {
    const y = mode === 'upper' ? 0 : UPPER_ELEVATION;
    retireParts(model, 'upper--bronze', [4.97, 9.08, y - 0.001, y + 1.06, -4.63, -4.57]);
  }
}
