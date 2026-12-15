import { BoxGeometry, Mesh, MeshStandardMaterial, type Group } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createPavilionGeometryBuilder, pavilionBlock, type PavilionGeometryBuilder } from './pavilionGeometry';
import { pavilionPlanPoint } from './pavilionLayout';

/** Pair a narrow satin inlay and recessed shoe with the flush graphite frame. */
export function addEntrancePost(builder: PavilionGeometryBuilder, x: number): void {
  const block = pavilionBlock(builder);
  block('frame', x - 60, 895, 0, x + 60, 1025, 2540, 6);
  block('rubber', x - 53, 883, 20, x + 53, 899, 2518);
  block('bronze', x + 26, 877, 64, x + 36, 884, 2470);
  block('frame', x - 62, 878, 0, x + 62, 1028, 111);
}

/** Remove the timber leaves and intermediate shutter jamb together to expose the service wall. */
export function createPavilionDoors(): Group {
  const builder = createPavilionGeometryBuilder();
  const block = pavilionBlock(builder);
  addEntrancePost(builder, 2790);
  for (const [left, right, handle] of [[2850, 3750, 2965], [3870, 4790, 4675], [4790, 5710, 4905]]) {
    block('frame', left + 4, 919, 5, right - 4, 991, 2200, 5);
    block('bronze', left + 24, 912, 27, right - 24, 922, 2172);
    block('rubber', left + 29, 905, 33, right - 29, 916, 2166);
    for (let slat = 0; slat < 21; slat += 1) {
      const x = left + 46 + slat * (right - left - 91) / 21;
      block('oak', x, 879, 48, x + 25, 916, 2158);
    }
    block('frame', handle - 27, 873, 750, handle + 27, 905, 1550);
    for (const height of [848, 1452]) {
      builder.cylinder('frame', pavilionPlanPoint(handle, 860, height), 0.021, 0.1, [Math.PI / 2, 0, 0]);
    }
    builder.cylinder('bronze', pavilionPlanPoint(handle, 809, 1150), 0.018, 0.68);
  }
  block('rubber', 3015, 835, 1326, 3130, 896, 1510, 10);
  block('bronze', 3032, 832, 1481, 3113, 835, 1489);
  return builder.finish('pavilion-service-doors');
}

/** Keep the motorised shutter centred on its own pivot so raising it reveals the dry bay only. */
export function createPavilionShutter(): Mesh {
  const parts = [new BoxGeometry(2.54, 2.30, 0.045)];
  for (let index = 0; index < 40; index += 1) {
    parts.push(new BoxGeometry(2.518, 0.0545, 0.035).translate(0, -1.11675 + index * 0.05725, 0.04));
  }
  const geometry = mergeGeometries(parts);
  parts.forEach((part) => part.dispose());
  if (!geometry) throw new Error('Unable to combine pavilion shutter.');
  const material = new MeshStandardMaterial({ color: '#3e4552', metalness: 0.50, roughness: 0.43 });
  const mesh = new Mesh(geometry, material);
  mesh.name = 'pavilion-shutter-surface';
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}
