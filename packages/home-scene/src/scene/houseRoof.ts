import {
  BoxGeometry, BufferGeometry, CylinderGeometry, DataTexture, Float32BufferAttribute, Group,
  LinearFilter, LinearMipmapLinearFilter, Mesh, MeshStandardMaterial, Quaternion, RepeatWrapping,
  SRGBColorSpace, Vector3, type Object3D,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const CELLS = 8;
const TEXELS = 32;
const UP = new Vector3(0, 1, 0);
const RIGHT = new Vector3(1, 0, 0);

/** Mipmaps let individual pan tiles resolve into a warm, quiet mass at dashboard scale. */
function repeatingMap(data: Uint8Array, size: number): DataTexture {
  const map = new DataTexture(data, size, size);
  map.wrapS = map.wrapT = RepeatWrapping;
  map.generateMipmaps = true;
  map.minFilter = LinearMipmapLinearFilter;
  map.magFilter = LinearFilter;
  map.anisotropy = 4;
  map.needsUpdate = true;
  return map;
}

/** Compute each tile's colour and each repeated column's profile once, even on the first load. */
function bakeClayTiles() {
  const size = CELLS * TEXELS;
  const paint = new Uint8Array(size * size * 4);
  const normals = new Uint8Array(paint.length);
  const firing = Array.from({ length: CELLS * CELLS }, (_, tile) =>
    0.065 * Math.sin(tile * 13.17) + 0.035 * Math.cos(tile * 4.31));
  const columns = Array.from({ length: TEXELS }, (_, column) => {
    const u = (column + 0.5) / TEXELS;
    const roll = Math.max(0, 1 - Math.abs(u - 0.23) * 4.35);
    const bend = Math.sin(roll * Math.PI) * Math.sign(u - 0.23);
    return { roll, bend, edge: 0.24 * Math.pow(1 - u, 12) };
  });
  for (let y = 0; y < size; y++) {
    const v = (y % TEXELS + 0.5) / TEXELS;
    const overlap = Math.pow(v, 11);
    const lip = Math.pow(1 - v, 18);
    const row = Math.floor(y / TEXELS) * CELLS;
    for (let x = 0; x < size; x++) {
      const offset = (y * size + x) * 4;
      const { roll, bend, edge } = columns[x % TEXELS];
      const tile = row + Math.floor(x / TEXELS);
      const fleck = ((x * 73 + y * 41 + x * y * 3) % 23 - 11) * 0.002;
      const tone = 0.98 + firing[tile] + fleck + 0.09 * roll - 0.18 * bend
        - 0.47 * overlap + 0.12 * lip - edge;
      paint[offset] = 145 * tone;
      paint[offset + 1] = 69 * tone;
      paint[offset + 2] = 49 * tone;
      paint[offset + 3] = 255;
      normals[offset] = 128 + 63 * bend;
      normals[offset + 1] = 128 + 34 * overlap - 51 * lip;
      normals[offset + 2] = 247;
      normals[offset + 3] = 255;
    }
  }
  return { paint, normals, size };
}

let clayTiles: ReturnType<typeof bakeClayTiles> | undefined;

/** Share only the baked pixels. Each presentation owns and disposes its own GPU textures. */
function firedClay(): MeshStandardMaterial {
  clayTiles ??= bakeClayTiles();
  const { paint, normals, size } = clayTiles;
  const map = repeatingMap(paint, size);
  map.colorSpace = SRGBColorSpace;
  return new MeshStandardMaterial({ map, normalMap: repeatingMap(normals, size), roughness: 0.78, envMapIntensity: 0.47 });
}

interface RoofEdge {
  start: Vector3;
  end: Vector3;
  normal: Vector3;
  kind: 'eave' | 'hip' | 'seam';
}

/** Shared edges between different pitches receive caps. Coplanar triangle seams disappear. */
function trackEdge(edges: Map<string, RoofEdge>, start: Vector3, end: Vector3, normal: Vector3): void {
  const key = [start.toArray().join(','), end.toArray().join(',')].sort().join('/');
  const existing = edges.get(key);
  if (existing) {
    existing.kind = existing.normal.dot(normal) < 0.999 ? 'hip' : 'seam';
  } else {
    edges.set(key, { start, end, normal, kind: 'eave' });
  }
}

/** Reuse the actual five pitched sections, orienting every course parallel to its own eave. */
function measurePitches(source: Mesh) {
  const edges = new Map<string, RoofEdge>();
  const positions: number[] = [], uvs: number[] = [];
  const geometry = source.geometry;
  const position = geometry.getAttribute('position');
  const indices = geometry.index;
  const normals = geometry.getAttribute('normal');
  source.updateWorldMatrix(true, false);
  for (let index = 0; index < (indices?.count ?? position.count); index += 3) {
    const points = [index, index + 1, index + 2].map((i) => new Vector3()
      .fromBufferAttribute(position, indices?.getX(i) ?? i).applyMatrix4(source.matrixWorld));
    const [a, b, c] = points;
    // Two very narrow underside triangles have reversed winding in the source GLB.
    const normal = normals
      ? new Vector3().fromBufferAttribute(normals, indices?.getX(index) ?? index).transformDirection(source.matrixWorld)
      : b.clone().sub(a).cross(c.clone().sub(a)).normalize();
    if (normal.y < 0.7 || normal.y > 0.99) continue;
    const width = UP.clone().cross(normal);
    const sine = width.length();
    width.normalize();
    const eave = Math.min(a.y, b.y, c.y);
    for (const [i, point] of points.entries()) {
      positions.push(point.x, point.y, point.z);
      uvs.push(point.dot(width) / (0.234 * CELLS), (point.y - eave) / (sine * 0.345 * CELLS));
      trackEdge(edges, point, points[(i + 1) % 3], normal);
    }
  }
  const slopes = new BufferGeometry();
  slopes.setAttribute('position', new Float32BufferAttribute(positions, 3));
  slopes.setAttribute('uv', new Float32BufferAttribute(uvs, 2));
  slopes.computeVertexNormals();
  return { edges, slopes };
}

/** Lap short tapered ridge tiles uphill, retaining each original junction and ridge line. */
function capHip({ start, end }: RoofEdge, pieces: BufferGeometry[]): void {
  const low = start.y <= end.y ? start : end;
  const high = low === start ? end : start;
  const length = low.distanceTo(high);
  if (length < 0.05) return;
  const count = Math.ceil(length / 0.365);
  const orientation = new Quaternion().setFromUnitVectors(UP, high.clone().sub(low).normalize());
  for (let i = 0; i < count; i++) {
    const centre = low.clone().lerp(high, (i + 0.5) / count);
    pieces.push(new CylinderGeometry(0.069, 0.084, length / count + 0.012, 8)
      .applyQuaternion(orientation).translate(centre.x, centre.y + 0.009, centre.z));
  }
}

/** Fold a dark fascia around the existing white slab, with a narrow bronze drip edge. */
function edgeBand({ start, end, normal }: RoofEdge, drop: number, height: number, depth: number): BoxGeometry {
  const outward = new Vector3(normal.x, 0, normal.z).normalize();
  const centre = start.clone().lerp(end, 0.5).addScaledVector(outward, depth / 2 - 0.012);
  const orientation = new Quaternion().setFromUnitVectors(RIGHT, end.clone().sub(start).normalize());
  return new BoxGeometry(start.distanceTo(end) + 0.024, height, depth)
    .applyQuaternion(orientation).translate(centre.x, centre.y - drop, centre.z);
}

/** Each finish is one independently owned draw. Temporary primitives are released immediately. */
function addFinish(detail: Group, name: string, parts: BufferGeometry[], material: MeshStandardMaterial): void {
  const geometry = parts.length === 1 ? parts[0] : mergeGeometries(parts);
  if (parts.length !== 1) parts.forEach((part) => part.dispose());
  if (!geometry) throw new Error('Unable to assemble house roof finish: ' + name);
  const surface = new Mesh(geometry, material);
  surface.name = 'house-roof-' + name;
  surface.castShadow = surface.receiveShadow = true;
  detail.add(surface);
}

/** Replace only the detached exterior clone's simplified clay courses. Preserve all flat roofs and openings. */
export function addHouseRoof(source: Object3D, detail: Group): void {
  const roof = source.getObjectByName('roof--clay');
  if (!(roof instanceof Mesh) || !roof.visible) return;
  const { slopes, edges } = measurePitches(roof);
  const caps: BufferGeometry[] = [], graphite: BufferGeometry[] = [], bronze: BufferGeometry[] = [];
  for (const edge of edges.values()) {
    if (edge.kind === 'hip') capHip(edge, caps);
    if (edge.kind !== 'eave') continue;
    graphite.push(edgeBand(edge, 0.098, 0.194, 0.042));
    bronze.push(edgeBand(edge, 0.153, 0.019, 0.05));
  }
  if (!caps.length || !graphite.length) {
    [slopes, ...caps, ...graphite, ...bronze].forEach((part) => part.dispose());
    return;
  }
  addFinish(detail, 'terracotta', [slopes], firedClay());
  addFinish(detail, 'ridge', caps, new MeshStandardMaterial({ color: '#974832', roughness: 0.72 }));
  addFinish(detail, 'fascia', graphite, new MeshStandardMaterial({ color: '#39353a', roughness: 0.4, metalness: 0.46 }));
  addFinish(detail, 'drip', bronze, new MeshStandardMaterial({ color: '#b78456', roughness: 0.37, metalness: 0.55 }));
  for (const name of ['roof--clay', 'roof--claydark', 'roof--claylight']) {
    const original = source.getObjectByName(name);
    if (original) original.visible = false;
  }
}
