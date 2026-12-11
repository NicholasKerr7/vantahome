import { BoxGeometry, Mesh, MeshStandardMaterial, TubeGeometry, Vector3, type Group, type Object3D } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createPavilionCableRoutes, roundedPavilionCurve, PAVILION_BUS_POSITION, PAVILION_BUS_SIZE, PAVILION_RACEWAY_RADIUS } from './pavilionCableGeometry';
import { addPavilionEquipment } from './pavilionEquipment';
import { createPavilionGeometryBuilder, type PavilionGeometryBuilder } from './pavilionGeometry';
import type { PavilionPoint } from './pavilionLayout';

/** Build coordinated appliance bays and restrained infrastructure in eleven static material batches. */
export function createPavilionArchitecture(): Group {
  const builder = createPavilionGeometryBuilder();
  const { add, box, cylinder } = builder;
  // Enclosed equipment bay and ventilated generator bay share one thin, dark frame.
  box('stone', [0, -0.30, 0.40], [5.90, 0.20, 4.10], 0.025);
  box('wall', [0, 1.12, -1.55], [5.7, 2.64, 0.16], 0.018);
  box('wall', [-2.84, 1.12, 0], [0.12, 2.64, 3.1], 0.012);
  box('wall', [0.86, 1.12, -0.62], [0.14, 2.64, 1.90], 0.015);
  box('wall', [0, 2.40, 0], [5.7, 0.12, 3.1], 0.012);
  box('frame', [0, 2.49, 0], [5.94, 0.16, 3.35], 0.025);
  for (const x of [-2.82, 0.86, 2.82]) box('frame', [x, 1.10, 1.49], [0.12, 2.62, 0.13], 0.012);
  box('frame', [0, 2.31, 1.50], [5.72, 0.18, 0.14], 0.014);
  box('frame', [-1, 2.17, 1.47], [3.55, 0.12, 0.16], 0.014);
  // Slim sill and tile joints follow the same build grid as the reference.
  box('frame', [0, -0.185, 1.56], [5.68, 0.028, 0.045]);
  for (let x = -2.4; x <= 2.4; x += 1.2) box('grout', [x, -0.197, 0.40], [0.003, 0.002, 4.06]);
  for (const z of [-1.1, 0.1, 1.3]) box('grout', [0, -0.196, z], [5.86, 0.002, 0.003]);
  for (let z = -1.42; z < 1.44; z += 0.15) box('oak', [2.82, 1.10, z], [0.065, 2.55, 0.075], 0.008);
  for (let x = 1.00; x < 2.73; x += 0.15) box('oak', [x, 1.10, -1.40], [0.06, 2.55, 0.055], 0.006);
  // Individual panels retain dark cells, silver edging and narrow bus lines at roof level.
  for (let panel = 0; panel < 5; panel += 1) {
    const x = -2.28 + panel * 1.14;
    box('metal', [x, 2.595, 0], [1.10, 0.035, 2.90], 0.008);
    box('solar', [x, 2.619, 0], [1.06, 0.012, 2.85]);
    for (let i = 1; i < 6; i += 1) box('metal', [x - 0.53 + i * 1.06 / 6, 2.627, 0], [0.002, 0.002, 2.82]);
    for (let i = 1; i < 12; i += 1) box('metal', [x, 2.628, -1.425 + i * 2.85 / 12], [1.06, 0.002, 0.003]);
  }
  // The neutral electrical infrastructure remains part of the layout even without telemetry access.
  box('graphite', PAVILION_BUS_POSITION, PAVILION_BUS_SIZE, 0.035);
  box('glass', [-0.80, 1.91, -1.064], [1.38, 0.12, 0.012], 0.022);
  for (const route of createPavilionCableRoutes()) add('frame', new TubeGeometry(roundedPavilionCurve(route.points), 64, PAVILION_RACEWAY_RADIUS, 6, false), [0, 0, 0]);
  addPavilionMountings(builder);
  addPavilionEquipment(builder);
  for (const x of [-1.9, 0.2, 1.9]) cylinder('frame', [x, 2.327, 0.35], 0.065, 0.025);
  return builder.finish();
}

/** Attach conduits to the wall, and inset the outgoing paths into deliberate narrow floor channels. */
function addPavilionMountings({ add, box, cylinder }: PavilionGeometryBuilder): void {
  // Warm panel reveals and a quiet service spine establish distinct, aligned equipment zones.
  box('rubber', [-1.80, 1.04, -1.463], [1.72, 2.31, 0.014], 0.004);
  box('wall', [-1.80, 1.04, -1.45], [1.69, 2.28, 0.025], 0.008);
  box('graphite', [-0.33, 0.83, -1.438], [0.43, 1.97, 0.045], 0.018);
  box('graphite', [-0.80, 1.91, -1.425], [1.57, 0.26, 0.04], 0.018);
  // A slim return and shadow gap make the canopy feel fabricated rather than a solid slab.
  box('rubber', [0, 2.37, 1.582], [5.45, 0.018, 0.008]);
  box('metal', [0, 2.515, 1.683], [5.77, 0.014, 0.008], 0.002);
  box('rubber', [0.86, 1.10, 1.565], [0.024, 2.39, 0.008]);
  cylinder('metal', [0.786, 2.13, -1.12], 0.045, 0.025, [0, 0, Math.PI / 2]);

  for (const route of createPavilionCableRoutes()) {
    // Place neutral attachment saddles only on substantial straight wall runs, never at bends.
    for (let index = 0; index < route.points.length - 1; index += 1) {
      const a = new Vector3(...route.points[index]);
      const b = new Vector3(...route.points[index + 1]);
      if ((a.y < 0 && b.y < 0) || Math.abs(a.z - b.z) > 0.01 || a.z > -1) continue;
      const length = a.distanceTo(b);
      if (length < 0.38) continue;
      const count = Math.max(1, Math.floor(length / 0.50));
      for (let clamp = 0; clamp < count; clamp += 1) {
        const point = a.clone().lerp(b, (clamp + 0.5) / count);
        if (point.y < 0.12) continue;
        const vertical = Math.abs(b.y - a.y) > Math.abs(b.x - a.x);
        box('metal', [point.x, point.y, point.z - 0.004], vertical ? [0.085, 0.018, 0.063] : [0.018, 0.085, 0.063], 0.004);
      }
    }
    if (!['ground', 'upper', 'services'].includes(route.id)) continue;
    const floor = route.points.filter((point) => point[1] < 0).map(([x, , z]): PavilionPoint => [x, 0, z]);
    // Flattened geometry suggests recessed metal channels without floating cables or costly boolean meshes.
    const channel = new TubeGeometry(roundedPavilionCurve(floor, 0.12), 48, 0.052, 8, false);
    channel.scale(1, 0.12, 1).translate(0, -0.192, 0);
    add('rubber', channel, [0, 0, 0]);
    for (const point of [route.points[0], route.points.at(-1)!]) {
      const floorPort = point[1] < 0;
      cylinder('metal', point, 0.039, 0.035, floorPort ? [Math.PI / 2, 0, 0] : [0, 0, 0]);
    }
  }
}

/** Release the owned procedural assembly without touching any shared property asset. */
export function disposePavilionArchitecture(root: Object3D): void {
  root.traverse((node) => { if (node instanceof Mesh) { node.geometry.dispose(); for (const material of Array.isArray(node.material) ? node.material : [node.material]) material.dispose(); } });
}

/** Batch the roller shutter and its fine horizontal ribs into one draw call. */
export function createPavilionShutter(): Mesh {
  const parts = [new BoxGeometry(3.55, 2.30, 0.045)];
  for (let index = 0; index < 28; index += 1) {
    parts.push(new BoxGeometry(3.53, 0.009, 0.012).translate(0, -1.10 + index * 0.081, 0.027));
  }
  const geometry = mergeGeometries(parts);
  parts.forEach((part) => part.dispose());
  if (!geometry) throw new Error('Unable to combine pavilion shutter.');
  const mesh = new Mesh(geometry, new MeshStandardMaterial({ color: '#454248', metalness: 0.62, roughness: 0.4 }));
  mesh.name = 'pavilion-shutter-surface'; mesh.castShadow = true; mesh.receiveShadow = true;
  return mesh;
}
