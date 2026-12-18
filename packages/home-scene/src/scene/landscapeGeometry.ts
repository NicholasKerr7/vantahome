import { Box3, BufferAttribute, BufferGeometry, DoubleSide, Matrix4, Mesh, MeshStandardMaterial, Vector3, type Object3D } from 'three';
import { HOUSE_SCENE_BOUNDS } from '../houseBounds';
import { LandscapeOcclusion } from './landscapeOcclusion';

/** Restrict both the proof and the filtered geometry to the immutable baked house. */
export function staticHouseMeshes(house: Object3D): Mesh[] {
  const meshes: Mesh[] = [];
  house.traverseVisible(mesh => {
    if (!(mesh instanceof Mesh) || !/^floor-(ground|upper|roof)$/.test(mesh.parent?.name ?? '')) return;
    const material = mesh.material;
    if (mesh.morphTargetInfluences || mesh.customDepthMaterial || !mesh.castShadow
      || mesh.onBeforeShadow !== Mesh.prototype.onBeforeShadow || mesh.onAfterShadow !== Mesh.prototype.onAfterShadow
      || !(material instanceof MeshStandardMaterial) || material.transparent || !material.visible
      || material.alphaTest || material.alphaMap || material.displacementMap || material.side !== DoubleSide
      || !material.depthWrite || !material.depthTest || material.shadowSide !== null || material.polygonOffset
      || ('transmission' in material && material.transmission) || !mesh.geometry.index
      || mesh.geometry.drawRange.start !== 0 || mesh.geometry.drawRange.count !== Infinity) return;
    meshes.push(mesh);
  });
  return meshes;
}

/** Fit a fixed-size visibility grid around the building, independent of display resolution. */
function houseProjection(projection: Matrix4) {
  const extent = new Box3(new Vector3(...HOUSE_SCENE_BOUNDS.min), new Vector3(...HOUSE_SCENE_BOUNDS.max))
    .applyMatrix4(projection);
  const size = extent.getSize(new Vector3());
  const center = extent.getCenter(new Vector3());
  return new Matrix4().makeScale(1.9 / size.x, 1.9 / size.y, 1)
    .multiply(new Matrix4().makeTranslation(-center.x, -center.y, 0)).multiply(projection);
}

/** Each projection owns its own depth proof. A camera-hidden object can still cast a visible shadow. */
export class LandscapeProjection {
  private readonly grid = new LandscapeOcclusion(512, 512);
  private readonly projection: Matrix4;
  private readonly transform = new Matrix4();
  private readonly a = new Vector3();
  private readonly b = new Vector3();
  private readonly c = new Vector3();

  /** Never crop or otherwise change the renderer's actual camera. */
  constructor(projection: Matrix4) {
    this.projection = houseProjection(projection);
  }

  /** Test every pixel in the projected envelope, including through-window gaps. */
  hides(bounds: Box3) {
    const projected = bounds.clone().applyMatrix4(this.projection);
    return this.grid.hiddenBox(projected.min, projected.max);
  }

  /** Project the original indexed triangles once per pose. Keep their authored winding and ordering. */
  *process(mesh: Mesh, output?: Uint32Array, start = 0) {
    const { geometry } = mesh;
    const position = geometry.getAttribute('position');
    const index = geometry.index!;
    const transform = this.transform.multiplyMatrices(this.projection, mesh.matrixWorld);
    const { a, b, c } = this;
    let offset = start;
    for (let i = 0; i < index.count; i += 3) {
      // Yield within large GLB material batches, even for the 25,000-triangle wood draw.
      if (i && i % (512 * 3) === 0) yield;
      const x = index.getX(i), y = index.getX(i + 1), z = index.getX(i + 2);
      a.fromBufferAttribute(position, x).applyMatrix4(transform);
      b.fromBufferAttribute(position, y).applyMatrix4(transform);
      c.fromBufferAttribute(position, z).applyMatrix4(transform);
      if (!output) {
        this.grid.cover(a, b, c);
      } else if (!this.grid.hidden(a, b, c)) {
        output[offset++] = x;
        output[offset++] = y;
        output[offset++] = z;
      }
    }
    return offset;
  }
}

/** Build two index ranges, sharing the existing positions, normals, texture coordinates and materials. */
export function visibleGeometry(mesh: Mesh, indices: Uint32Array, split: number) {
  const source = mesh.geometry;
  const filtered = new BufferGeometry();
  for (const name of Object.keys(source.attributes)) filtered.setAttribute(name, source.attributes[name]!);
  filtered.boundingSphere = source.boundingSphere;
  filtered.boundingBox = source.boundingBox;
  filtered.setIndex(new BufferAttribute(indices, 1));
  filtered.setDrawRange(0, split);

  /** Three invokes these hooks immediately around the key light pass, before both camera passes. */
  function useShadowRange() { filtered.setDrawRange(split, indices.length - split); }
  /** Restore the same visible range for the glass pass and the final multisampled color pass. */
  function useCameraRange() { filtered.setDrawRange(0, split); }

  return {
    mesh,
    /** Leave the canonical asset intact for picking, clones and the next user gesture. */
    attach() {
      mesh.geometry = filtered;
      mesh.onBeforeShadow = useShadowRange;
      mesh.onAfterShadow = useCameraRange;
      useCameraRange();
    },
    /** Restore the exact mesh before events, navigation or a subsequent render. */
    detach() {
      mesh.geometry = source;
      mesh.onBeforeShadow = Mesh.prototype.onBeforeShadow;
      mesh.onAfterShadow = Mesh.prototype.onAfterShadow;
    },
    /** The only owned GPU data is the new index. Shared GLB attributes belong to the loader. */
    dispose() {
      for (const name of Object.keys(filtered.attributes)) filtered.deleteAttribute(name);
      filtered.dispose();
    },
  };
}
