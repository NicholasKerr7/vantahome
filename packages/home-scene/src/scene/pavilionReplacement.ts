import { Box3, BufferGeometry, Matrix3, Mesh, Vector3, type Object3D } from 'three';
import { PAVILION_ORIGIN, PAVILION_ROTATION } from './pavilionLayout';

const PAVILION_BOUNDS = new Box3(new Vector3(-3.05, -0.4, -1.72), new Vector3(3.05, 2.85, 2.35));
// The landscape GLB batches seven palms by material. Only the last crown reaches the P06 screen.
// This box includes its disconnected leaflets, trunk bands and circular soil bed.
const PALM_BOUNDS = new Box3(new Vector3(6.25, -0.4, -1.05), new Vector3(8.78, 2.55, 1.45));
const PALM_MATERIALS = new Set(['Site Leaf dark', 'Site Leaf light', 'Site Leaf middle', 'Site Trunk', 'Site Bark', 'Site Soil']);
// The two limestone runs and two dark joints continue beneath the expanded terrace.
const PATH_BOUNDS = new Box3(new Vector3(2.45, -0.31, 1.50), new Vector3(10.55, -0.19, 5.45));
const PATH_MATERIALS = new Set(['Luxury device limestone', 'Luxury device graphite']);
const PATH_RECESS = 0.008;
const WELD_PRECISION = 100_000;

interface LandscapeParts {
  parents: Uint32Array;
  removed: Set<number>;
  recessed: Set<number>;
}

/** Express a property-space vertex in the pavilion's measured construction coordinates. */
function pavilionLocalPoint(point: Vector3): Vector3 {
  const dx = point.x - PAVILION_ORIGIN[0], dz = point.z - PAVILION_ORIGIN[2];
  const x = dx * Math.cos(PAVILION_ROTATION) - dz * Math.sin(PAVILION_ROTATION);
  const z = dx * Math.sin(PAVILION_ROTATION) + dz * Math.cos(PAVILION_ROTATION);
  return point.set(x, point.y, z);
}

/** Cover the complete original roof, foundation and terrace, before testing whole connected parts. */
export function insideOriginalPavilion(point: Vector3): boolean {
  return PAVILION_BOUNDS.containsPoint(pavilionLocalPoint(point.clone()));
}

/** Find and compress a welded vertex's component without recursive traversal. */
function componentRoot(parents: Uint32Array, vertex: number): number {
  let root = vertex;
  while (parents[root] !== root) root = parents[root];
  while (parents[vertex] !== vertex) {
    const next = parents[vertex];
    parents[vertex] = root;
    vertex = next;
  }
  return root;
}

/** Identify complete parts; a path that crosses the envelope must keep every one of its triangles. */
function pavilionComponents(mesh: Mesh, geometry: BufferGeometry): LandscapeParts | null {
  const material = Array.isArray(mesh.material) ? '' : mesh.material.name;
  const palm = PALM_MATERIALS.has(material);
  const path = PATH_MATERIALS.has(material);
  const positions = geometry.getAttribute('position');
  const indices = geometry.getIndex();
  const count = indices?.count ?? positions.count;
  const parents = new Uint32Array(positions.count);
  const points: Vector3[] = [];
  const welded = new Map<string, number>();
  let intersectsEnvelope = false;
  for (let vertex = 0; vertex < positions.count; vertex += 1) {
    const point = pavilionLocalPoint(new Vector3().fromBufferAttribute(positions, vertex).applyMatrix4(mesh.matrixWorld));
    points.push(point);
    intersectsEnvelope ||= PAVILION_BOUNDS.containsPoint(point)
      || (palm && PALM_BOUNDS.containsPoint(point))
      || (path && PATH_BOUNDS.containsPoint(point));
  }
  if (!intersectsEnvelope) return null;
  for (const [vertex, point] of points.entries()) {
    // Authored hard normals duplicate vertices; weld by position so one box cannot be clipped face by face.
    const key = `${Math.round(point.x * WELD_PRECISION)},${Math.round(point.y * WELD_PRECISION)},${Math.round(point.z * WELD_PRECISION)}`;
    const shared = welded.get(key);
    parents[vertex] = shared ?? vertex;
    if (shared === undefined) welded.set(key, vertex);
  }
  for (let offset = 0; offset + 2 < count; offset += 3) {
    const a = componentRoot(parents, indices?.getX(offset) ?? offset);
    const b = componentRoot(parents, indices?.getX(offset + 1) ?? offset + 1);
    const c = componentRoot(parents, indices?.getX(offset + 2) ?? offset + 2);
    parents[b] = a;
    parents[c] = a;
  }
  const bounds = new Map<number, Box3>();
  for (let offset = 0; offset < count; offset += 1) {
    const vertex = indices?.getX(offset) ?? offset;
    const root = componentRoot(parents, vertex);
    const box = bounds.get(root) ?? new Box3();
    box.expandByPoint(points[vertex]);
    bounds.set(root, box);
  }
  const removed = new Set<number>();
  const recessed = new Set<number>();
  for (const [root, box] of bounds) {
    if (PAVILION_BOUNDS.containsBox(box) || (palm && PALM_BOUNDS.containsBox(box))) removed.add(root);
    else if (path && PATH_BOUNDS.containsBox(box)) recessed.add(root);
  }
  return removed.size || recessed.size ? { parents, removed, recessed } : null;
}

/** Drop entire approach components together in world metres, preserving their joints and normals. */
function recessApproach(mesh: Mesh, geometry: BufferGeometry, { parents, recessed }: LandscapeParts): void {
  const positions = geometry.getAttribute('position');
  const delta = new Vector3(0, -PATH_RECESS, 0).applyMatrix3(new Matrix3().setFromMatrix4(mesh.matrixWorld).invert());
  const point = new Vector3();
  for (let i = 0; i < positions.count; i += 1) {
    if (!recessed.has(componentRoot(parents, i))) continue;
    point.fromBufferAttribute(positions, i).add(delta);
    positions.setXYZ(i, point.x, point.y, point.z);
  }
  geometry.computeBoundingBox();
  geometry.computeBoundingSphere();
}

/** Remove only whole pavilion parts from material-batched clones, never from the cached GLB. */
export function replaceBakedPavilion(scene: Object3D): void {
  scene.updateMatrixWorld(true);
  scene.traverse((node) => {
    if (!(node instanceof Mesh) || node.userData.pavilionReplacementGeometry || !node.geometry.getAttribute('position')) return;
    const original = node.geometry as BufferGeometry;
    const positions = original.getAttribute('position');
    const components = pavilionComponents(node, original);
    if (!components) return;
    const indices = original.getIndex();
    const count = indices?.count ?? positions.count;
    const groups = original.groups.length ? original.groups : [{ start: 0, count, materialIndex: 0 }];
    const retained: number[] = [];
    const nextGroups: { start: number; count: number; materialIndex: number }[] = [];
    for (const group of groups) {
      const start = retained.length;
      for (let offset = group.start; offset + 2 < Math.min(count, group.start + group.count); offset += 3) {
        const a = indices?.getX(offset) ?? offset, b = indices?.getX(offset + 1) ?? offset + 1, c = indices?.getX(offset + 2) ?? offset + 2;
        if (!components.removed.has(componentRoot(components.parents, a))) retained.push(a, b, c);
      }
      if (retained.length > start) nextGroups.push({ start, count: retained.length - start, materialIndex: group.materialIndex ?? 0 });
    }
    if (retained.length === 0) { node.visible = false; return; }
    const geometry = original.clone();
    if (retained.length !== count) {
      geometry.setIndex(retained);
      geometry.clearGroups();
      for (const group of nextGroups) geometry.addGroup(group.start, group.count, group.materialIndex);
    }
    if (components.recessed.size) recessApproach(node, geometry, components);
    node.geometry = geometry;
    node.userData.pavilionReplacementGeometry = true;
  });
}

/** Release the owned terrain and device batches together; original cached terrain remains reusable. */
export function disposePavilionReplacement(scene: Object3D): void {
  scene.traverse((node) => {
    if (node instanceof Mesh && (node.userData.pavilionReplacementGeometry || node.userData.estateDeviceGeometry)) {
      node.geometry.dispose();
    }
  });
}
