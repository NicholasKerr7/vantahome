import { Box3, InstancedMesh, Mesh, Vector3, type Object3D, type Scene } from 'three';
import type { LandscapeProjection } from './landscapeGeometry';

/** Bound the complete horizontal sweep, including the blade tips between sampled poses. */
export function fanSweep(rotor: Object3D): Box3 | null {
  if (!rotor.parent || !rotor.children.length) return null;
  const box = new Box3();
  let radius = 0;
  let low = Infinity, high = -Infinity;
  for (const blade of rotor.children) {
    if (!(blade instanceof Mesh) || blade.children.length) return null;
    if (!blade.geometry.boundingBox) blade.geometry.computeBoundingBox();
    box.copy(blade.geometry.boundingBox!).applyMatrix4(blade.matrix);
    const { min, max } = box;
    radius = Math.max(radius, Math.hypot(Math.max(-min.x, max.x), Math.max(-min.z, max.z)));
    low = Math.min(low, min.y);
    high = Math.max(high, max.y);
  }
  return new Box3(new Vector3(-radius, low, -radius), new Vector3(radius, high, radius))
    .translate(rotor.position).applyMatrix4(rotor.parent.matrixWorld);
}

/** Only retire a device draw when both the viewer and the directional light are blocked. */
export function coveredFixtures(scene: Scene, camera: LandscapeProjection, light: LandscapeProjection) {
  const ids = new Set<string>();
  const hidden: { object: Object3D; pose: Object3D; matrix: Object3D['matrixWorld'] }[] = [];
  const box = new Box3();
  /** Ignore user movement unless the fixture stays at the exact place that was checked. */
  function record(object: Object3D, pose = object) {
    hidden.push({ object, pose, matrix: pose.matrixWorld.clone() });
  }
  /** A rotor is one moving unit. Other movable fixtures opt back in on the first changed matrix. */
  function inspect(object: Object3D) {
    if (!object.visible) return;
    if (object.name.startsWith('fan-rotor:')) {
      const sweep = fanSweep(object);
      if (sweep && camera.hides(sweep) && light.hides(sweep)) {
        ids.add(object.name.slice('fan-rotor:'.length));
        record(object, object.parent!);
      }
      return;
    }
    if (object instanceof Mesh && !object.children.length && !(object instanceof InstancedMesh)
      && !object.morphTargetInfluences && !object.customDepthMaterial && !Array.isArray(object.material)
      && object.material.depthTest) {
      if (!object.geometry.boundingBox) object.geometry.computeBoundingBox();
      box.copy(object.geometry.boundingBox!).applyMatrix4(object.matrixWorld);
      if (camera.hides(box) && (!object.castShadow || light.hides(box))) record(object);
    }
    for (const child of object.children) inspect(child);
  }
  scene.traverseVisible(object => { if (object.name === 'scene-fixture') inspect(object); });
  const masked: Object3D[] = [];
  return {
    ids,
    /** Apply for one draw only, preserving controls, hotspot projection, and the source scene. */
    hide() {
      for (const { object, pose, matrix } of hidden) {
        if (!object.visible || !matrix.equals(pose.matrixWorld)) continue;
        object.visible = false;
        masked.push(object);
      }
    },
    /** Always release temporary masking before a pick or a user gesture. */
    restore() {
      for (const object of masked) object.visible = true;
      masked.length = 0;
    },
  };
}
