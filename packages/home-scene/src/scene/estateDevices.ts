import { Box3, Matrix3, Matrix4, Mesh, Sphere, Vector3, type BufferGeometry, type Object3D } from 'three';
import { getDevice } from '../data';
import { deviceFrame } from './devicePose';

/** Use the exact fixture transform for the baked shell, including the camera lens and its mount. */
function shellTransform(id: string) {
  const device = getDevice(id)!;
  const frame = deviceFrame(device);
  const matrix = new Matrix4().makeRotationY(frame.rotation[1]).setPosition(...frame.position);
  const anchor = new Vector3(...device.position);
  if (device.model !== 'bollard') return { bounds: new Sphere(anchor, 0.25), matrix };
  // The lantern and cap sit well above the base. Capture the whole narrow post, allowing for GLB rounding.
  anchor.y += device.dimensions[1] / 2;
  const bounds = new Box3().setFromCenterAndSize(anchor, new Vector3(...device.dimensions)).expandByScalar(0.001);
  return { bounds, matrix };
}

const shells = ['drive-camera', 'terrace-camera', 'grounds-sprinkler', 'grounds-light'].map(shellTransform);

/** Move only the isolated fixture islands inside the export's shared batches. Never edit a cached GLB. */
export function fitEstateDevices(landscape: Object3D) {
  // The meter is a separate node. Other outdoor hardware shares meshes with stationary lights.
  const meter = landscape.getObjectByName('gas-fixture-utility-gas-meter');
  if (meter) meter.applyMatrix4(shellTransform('utility-gas-meter').matrix);
  landscape.updateMatrixWorld(true);
  const point = new Vector3();
  const normal = new Vector3();
  landscape.traverse(node => {
    if (!(node instanceof Mesh) || !node.name.startsWith('landscape-Luxury_device_')) return;
    const source: BufferGeometry = node.geometry;
    const positions = source.getAttribute('position');
    const inverse = node.matrixWorld.clone().invert();
    const transforms = shells.map(({ bounds, matrix }) => {
      const local = inverse.clone().multiply(matrix).multiply(node.matrixWorld);
      return { bounds, local, normalMatrix: new Matrix3().getNormalMatrix(local) };
    });
    let owned: BufferGeometry | undefined;
    // Visit each vertex once, even when the pavilion pass already gave us a private buffer.
    for (let index = 0; index < positions.count; index++) {
      point.fromBufferAttribute(positions, index).applyMatrix4(node.matrixWorld);
      const transform = transforms.find(shell => shell.bounds.containsPoint(point));
      if (!transform) continue;
      owned ??= node.userData.pavilionReplacementGeometry ? source : source.clone();
      point.fromBufferAttribute(positions, index).applyMatrix4(transform.local);
      owned.getAttribute('position').setXYZ(index, point.x, point.y, point.z);
      normal.fromBufferAttribute(source.getAttribute('normal'), index).applyNormalMatrix(transform.normalMatrix);
      owned.getAttribute('normal').setXYZ(index, normal.x, normal.y, normal.z);
    }
    if (!owned) return;
    owned.computeBoundingBox();
    owned.computeBoundingSphere();
    node.geometry = owned;
    node.userData.estateDeviceGeometry = true;
  });
}
