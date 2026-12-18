import {
  BoxGeometry, Color, CylinderGeometry, Euler, Float32BufferAttribute, Group, InstancedMesh,
  Matrix4, MeshBasicMaterial, MeshStandardMaterial, Vector3, type BufferGeometry,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { getDevice, type DeviceDefinition } from '../data';
import { ESTATE_CAMERA_IDS } from '../estateCameras';
import { canViewSceneDevice, type SceneAccess } from '../sceneAccess';
import type { DeviceState } from './types';

/** The wall plate stays flush. Pan around world Y first, then tilt the lens down about its local X. */
export function cameraMount(device: DeviceDefinition) {
  const wall = new Vector3(...device.position);
  const pivot = new Vector3(...device.hotspot);
  const arm = pivot.clone().sub(wall);
  const mount = new Matrix4().makeRotationY(Math.atan2(arm.x, arm.z)).setPosition(wall);
  const head = new Matrix4().makeRotationFromEuler(new Euler(...device.rotation, 'YXZ')).setPosition(pivot);
  return { mount, head };
}

/** Combine the small machined parts once so adding cameras costs no extra draw calls. */
function finish(parts: [BufferGeometry, string][]) {
  const shapes = parts.map(([part, tint]) => {
    const shape = part.index ? part.toNonIndexed() : part;
    if (shape !== part) part.dispose();
    const color = new Color(tint);
    const paint = new Float32BufferAttribute(new Float32Array(shape.getAttribute('position').count * 3), 3);
    for (let i = 0; i < paint.count; i++) paint.setXYZ(i, color.r, color.g, color.b);
    shape.setAttribute('color', paint);
    return shape;
  });
  const geometry = mergeGeometries(shapes);
  shapes.forEach(shape => shape.dispose());
  if (!geometry) throw new Error('Camera assembly could not be combined.');
  return geometry;
}

/** Turn a lens ring or a bracket into the positive local Z axis. */
function barrel(radius: number, depth: number, z: number) {
  return new CylinderGeometry(radius, radius, depth, 20).rotateX(Math.PI / 2).translate(0, 0, z);
}

/** Build just three batches for the authorized wall arms, optics and independently armed status lights. */
export function createEstateCameras(access: SceneAccess) {
  const ids = ESTATE_CAMERA_IDS.filter(id => canViewSceneDevice(access, id));
  if (!ids.length) return null;
  const assembly = new Group();
  assembly.name = 'estate-camera-array';
  const finishMaterial = new MeshStandardMaterial({ vertexColors: true, roughness: 0.35, metalness: 0.32 });
  const mounts = new InstancedMesh(finish([
    [new RoundedBoxGeometry(0.094, 0.12, 0.026, 1, 0.008).translate(0, 0, 0.012), '#34333a'],
    [barrel(0.027, 0.126, 0.082), '#68635d'],
  ]), finishMaterial, ids.length);
  const heads = new InstancedMesh(finish([
    [new RoundedBoxGeometry(0.14, 0.11, 0.16, 2, 0.026), '#e6e0d5'],
    [new RoundedBoxGeometry(0.135, 0.105, 0.024, 2, 0.011).translate(0, 0, 0.076), '#24242b'],
    [barrel(0.043, 0.009, 0.089), '#ae875a'],
    [barrel(0.038, 0.011, 0.096), '#11151c'],
    [barrel(0.026, 0.006, 0.103), '#253d53'],
  ]), finishMaterial.clone(), ids.length);
  const lamps = new InstancedMesh(new BoxGeometry(0.011, 0.006, 0.005).translate(0.049, -0.03, 0.089),
    new MeshBasicMaterial({ toneMapped: false }), ids.length);
  ids.forEach((id, index) => {
    const { mount, head } = cameraMount(getDevice(id)!);
    mounts.setMatrixAt(index, mount);
    heads.setMatrixAt(index, head);
    lamps.setMatrixAt(index, head);
  });
  assembly.add(mounts, heads, lamps);
  return { assembly, ids, lamps };
}

const armed = new Color('#80dace');
const disarmed = new Color('#30323c');

/** Change only the tiny status lights, even when another part of the home updates. */
export function updateCameraLamps(cameras: NonNullable<ReturnType<typeof createEstateCameras>>, states: Record<string, DeviceState>) {
  const { ids, lamps } = cameras;
  ids.forEach((id, index) => lamps.setColorAt(index, states[id]?.on ? armed : disarmed));
  if (lamps.instanceColor) lamps.instanceColor.needsUpdate = true;
}
