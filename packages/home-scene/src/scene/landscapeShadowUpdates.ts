import {
  Box3, InstancedMesh, Matrix4, Mesh, Vector4,
  type DirectionalLight, type Material, type Object3D, type Scene, type WebGLRenderTarget,
} from 'three';

/** Interleaved attributes share their parent buffer's upload version. */
function positionVersion(mesh: Mesh) {
  const position = mesh.geometry.getAttribute('position');
  return 'data' in position ? position.data.version : position.version;
}

/** Keep the original mesh and a reusable envelope in the key light's texture space. */
function observe(mesh: Mesh, material: Material) {
  const { geometry } = mesh;
  return {
    mesh, geometry, material, depth: mesh.customDepthMaterial, pose: new Matrix4(),
    bounds: new Box3(), weights: mesh.morphTargetInfluences?.slice(),
    position: geometry.getAttribute('position'), version: positionVersion(mesh),
    index: geometry.index, indexVersion: geometry.index?.version,
    start: geometry.drawRange.start, count: geometry.drawRange.count,
    side: material.side, shadowSide: material.shadowSide, visible: material.visible,
    // Double-sided glass can increment material.version on every color pass.
    layers: mesh.layers.mask,
    instanceVersion: -1, instances: -1,
  };
}

type Caster = ReturnType<typeof observe>;

/** Changed topology or shadow material needs a fresh full map and new bounds. */
function replaced(entry: Caster, mesh: Mesh, material: Material) {
  const { geometry } = mesh;
  return entry.mesh !== mesh || entry.geometry !== geometry || entry.material !== material
    || entry.position !== geometry.getAttribute('position') || entry.version !== positionVersion(mesh)
    || entry.index !== geometry.index || entry.indexVersion !== geometry.index?.version
    || entry.start !== geometry.drawRange.start || entry.count !== geometry.drawRange.count
    || entry.depth !== mesh.customDepthMaterial
    || entry.visible !== material.visible || entry.side !== material.side || entry.shadowSide !== material.shadowSide
    || entry.layers !== mesh.layers.mask || entry.weights?.length !== mesh.morphTargetInfluences?.length;
}

/** Track ordinary poses, uploaded instance transforms, and individual morph weights. */
function moved(entry: Caster) {
  const { mesh, weights } = entry;
  let changed = !entry.pose.equals(mesh.matrixWorld);
  if (mesh instanceof InstancedMesh) {
    changed ||= entry.instanceVersion !== mesh.instanceMatrix.version || entry.instances !== mesh.count;
  }
  if (weights) {
    for (let i = 0; i < weights.length; i++) {
      const weight = mesh.morphTargetInfluences![i]!;
      changed ||= weights[i] !== weight;
      weights[i] = weight;
    }
  }
  return changed;
}

/** Reuse Three's original PCF map. Call with updated world matrices, before attaching filtered indices. */
export function createLandscapeShadowUpdates() {
  const casters: Caster[] = [];
  const projection = new Matrix4();
  const transform = new Matrix4();
  const dirty = new Box3();
  const scissor = new Vector4();
  let map: WebGLRenderTarget | null = null;
  let key: DirectionalLight | undefined;
  let count = 0;
  let full = true;
  let untracked = false;
  let previousWind = false;
  let movingPlants = false;
  let clipped = false;
  let paused = false;

  /** Union the old and new silhouettes, including the frame where wind stops. */
  function inspect(object: Object3D) {
    if (!object.castShadow || object === key) return;
    if (!(object instanceof Mesh) || 'isSkinnedMesh' in object || 'isBatchedMesh' in object
      || !object.geometry.getAttribute('position') || Array.isArray(object.material)
      || object.material.displacementMap || object.material.alphaTest || object.material.clipShadows
      || object.material.wireframe || object.onBeforeShadow !== Mesh.prototype.onBeforeShadow
      || (object.customDepthMaterial && !object.customDepthMaterial.customProgramCacheKey().startsWith('vantahome-rooted-vegetation-wind-'))) {
      untracked = true;
      return;
    }
    const mesh = object;
    let entry = casters[count];
    if (!entry || replaced(entry, mesh, object.material)) {
      full = true;
      entry = casters[count] = observe(mesh, object.material);
    }
    count++;
    const fresh = entry.bounds.isEmpty();
    if (!fresh && !moved(entry)) {
      if (movingPlants && mesh.customDepthMaterial) dirty.union(entry.bounds);
      return;
    }
    const { bounds } = entry;
    dirty.union(bounds);
    entry.pose.copy(mesh.matrixWorld);
    const shape = mesh instanceof InstancedMesh ? mesh : mesh.geometry;
    if (shape instanceof InstancedMesh) {
      entry.instanceVersion = shape.instanceMatrix.version;
      entry.instances = shape.count;
      shape.computeBoundingBox();
    } else if (!shape.boundingBox || fresh && entry.version > 0) shape.computeBoundingBox();
    if (!shape.boundingBox || shape.boundingBox.isEmpty()) {
      untracked = true;
      bounds.makeEmpty();
      return;
    }
    bounds.copy(shape.boundingBox);
    // vegetationWind caps local tip motion below 15 cm, in any compass direction.
    if (mesh.customDepthMaterial) bounds.expandByScalar(0.15);
    bounds.applyMatrix4(transform.multiplyMatrices(projection, mesh.matrixWorld));
    dirty.union(bounds);
  }

  /** Three clears and draws within the target's scissor. Preserve its full viewport and texel grid. */
  function prepare(scene: Scene, light: DirectionalLight, wind: boolean) {
    const shadow = light.shadow;
    const target = shadow.map;
    if (!target || !shadow.autoUpdate || target.scissorTest || !light.visible || !light.castShadow) {
      map = null;
      return;
    }
    full = key !== light || map !== target || shadow.needsUpdate || !projection.equals(shadow.matrix);
    if (full) casters.length = 0;
    // Repaint once more when an unknown caster disappears, to erase its previous silhouette.
    full ||= untracked;
    untracked = false;
    key = light;
    map = target;
    projection.copy(shadow.matrix);
    movingPlants = wind || previousWind;
    previousWind = wind;
    dirty.makeEmpty();
    count = 0;
    scene.traverseVisible(inspect);
    if (count !== casters.length) {
      full = true;
      casters.length = count;
    }
    if (full || untracked) return;
    if (dirty.isEmpty()) {
      shadow.autoUpdate = false;
      paused = true;
      return;
    }
    const { width, height } = target;
    const x = Math.max(0, Math.floor(dirty.min.x * width) - 2);
    const y = Math.max(0, Math.floor(dirty.min.y * height) - 2);
    const right = Math.min(width, Math.ceil(dirty.max.x * width) + 2);
    const top = Math.min(height, Math.ceil(dirty.max.y * height) + 2);
    if (!(right > x && top > y)) return;
    scissor.copy(target.scissor);
    target.scissor.set(x, y, right - x, top - y);
    target.scissorTest = true;
    clipped = true;
    // Other casters overlapping the dirty region must still compete in the original depth order.
    for (let i = 0; i < count; i++) {
      const { mesh, bounds } = casters[i]!;
      if (bounds.max.x * width < x || bounds.min.x * width > right
        || bounds.max.y * height < y || bounds.min.y * height > top) mesh.castShadow = false;
    }
  }

  /** Call in finally so the next view always inherits Three's normal rendering behaviour. */
  function finish() {
    if (paused && key) key.shadow.autoUpdate = true;
    if (clipped && map) {
      map.scissor.copy(scissor);
      map.scissorTest = false;
      for (let i = 0; i < count; i++) casters[i]!.mesh.castShadow = true;
    }
    clipped = paused = false;
  }
  return { prepare, finish };
}
