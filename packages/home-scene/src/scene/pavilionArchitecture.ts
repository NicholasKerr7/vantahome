import { BoxGeometry, CapsuleGeometry, CylinderGeometry, Euler, Group, Matrix4, Mesh, MeshStandardMaterial, Quaternion, TubeGeometry, Vector3, type Object3D, type BufferGeometry } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createPavilionCableRoutes, roundedPavilionCurve, PAVILION_BUS_POSITION } from './pavilionCableGeometry';
import { PAVILION_EQUIPMENT, type PavilionPoint } from './pavilionLayout';

type Finish = 'frame' | 'wall' | 'stone' | 'grout' | 'oak' | 'cabinet' | 'graphite' | 'rubber' | 'metal' | 'solar' | 'glass';
const FINISHES: Record<Finish, { color: string; roughness: number; metalness: number }> = {
  frame: { color: '#28272b', roughness: 0.32, metalness: 0.65 },
  wall: { color: '#beb1a0', roughness: 0.82, metalness: 0 },
  stone: { color: '#a89d8d', roughness: 0.61, metalness: 0.02 },
  grout: { color: '#625b52', roughness: 0.95, metalness: 0 },
  oak: { color: '#806044', roughness: 0.48, metalness: 0 },
  cabinet: { color: '#ded8cf', roughness: 0.35, metalness: 0.2 },
  graphite: { color: '#303137', roughness: 0.36, metalness: 0.5 },
  rubber: { color: '#101218', roughness: 0.81, metalness: 0 },
  metal: { color: '#7c7d7a', roughness: 0.27, metalness: 0.83 },
  solar: { color: '#182a41', roughness: 0.24, metalness: 0.5 },
  glass: { color: '#171322', roughness: 0.17, metalness: 0.4 },
};

/** Build the approved reference as a small number of material batches, with real bevels and attachment detail. */
export function createPavilionArchitecture(): Group {
  const parts = new Map<Finish, BufferGeometry[]>();
  /** Transform a primitive once during construction and place it into its shared material batch. */
  function add(finish: Finish, geometry: BufferGeometry, position: PavilionPoint, rotation: PavilionPoint = [0, 0, 0]): void {
    const quaternion = new Quaternion().setFromEuler(new Euler(...rotation));
    geometry.applyMatrix4(new Matrix4().compose(new Vector3(...position), quaternion, new Vector3(1, 1, 1)));
    const batch = parts.get(finish);
    if (batch) batch.push(geometry);
    else parts.set(finish, [geometry]);
  }
  /** Reserve bevel geometry for visible silhouettes; repeated trim stays inexpensive. */
  function box(finish: Finish, position: PavilionPoint, size: PavilionPoint, radius = 0, rotation: PavilionPoint = [0, 0, 0]): void {
    add(finish, radius ? new RoundedBoxGeometry(...size, radius >= 0.03 ? 2 : 1, Math.min(radius, ...size.map((n) => n / 3))) : new BoxGeometry(...size), position, rotation);
  }
  /** Cylindrical tanks and pipe sections use enough radial segments for a smooth close view. */
  function cylinder(finish: Finish, position: PavilionPoint, radius: number, height: number, rotation: PavilionPoint = [0, 0, 0]): void {
    add(finish, new CylinderGeometry(radius, radius, height, 24), position, rotation);
  }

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
  for (let x = -2.4; x <= 2.4; x += 0.6) box('grout', [x, -0.197, 0.40], [0.006, 0.004, 4.06]);
  for (const z of [-1.1, -0.5, 0.1, 0.7, 1.3, 1.9]) box('grout', [0, -0.196, z], [5.86, 0.004, 0.006]);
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
  box('graphite', PAVILION_BUS_POSITION, [1.34, 0.19, 0.13], 0.035);
  box('glass', [-0.65, 1.91, -1.069], [1.25, 0.12, 0.012], 0.022);
  for (const route of createPavilionCableRoutes()) add('frame', new TubeGeometry(roundedPavilionCurve(route.points), 64, 0.035, 6, false), [0, 0, 0]);
  // Three separate battery cabinets read clearly instead of becoming one tall block.
  const battery = PAVILION_EQUIPMENT['utility-battery'].position;
  for (const offset of [-0.69, 0, 0.69]) {
    const y = battery[1] + offset;
    box('rubber', [battery[0], y, -1.43], [0.65, 0.52, 0.06], 0.02);
    box('cabinet', [battery[0], y, battery[2]], [0.86, 0.62, 0.29], 0.065);
    box('glass', [battery[0] + 0.13, y + 0.17, -1.097], [0.25, 0.013, 0.008], 0.003);
    for (const side of [-1, 1]) box('frame', [battery[0] + side * 0.455, y, -1.35], [0.05, 0.12, 0.06], 0.006);
  }
  const inverter = PAVILION_EQUIPMENT['utility-energy'].position;
  box('rubber', [-0.78, 1.04, -1.43], [0.76, 1.00, 0.05], 0.025);
  box('graphite', inverter, [0.84, 1.02, 0.32], 0.055);
  box('graphite', [-0.78, 1.08, -1.058], [0.76, 0.84, 0.035], 0.033);
  box('glass', [-0.70, 0.69, -1.034], [0.30, 0.015, 0.008], 0.003);
  for (let i = 0; i < 16; i += 1) box('rubber', [-1.09 + i * 0.042, 0.57, -1.064], [0.018, 0.035, 0.013], 0.003);
  for (const x of [-0.96, -0.85]) cylinder('rubber', [x, 0.25, -1.27], 0.018, 0.55);
  // The pressure tank, pump, filters and pipework occupy one compact service station.
  box('rubber', [0.24, -0.15, -1.10], [0.70, 0.10, 0.56], 0.018);
  add('cabinet', new CapsuleGeometry(0.20, 0.18, 4, 24), [0.24, 0.12, -1.10]);
  cylinder('graphite', [0.24, 0.53, -1.10], 0.10, 0.27, [0, 0, Math.PI / 2]);
  box('graphite', [0.24, 0.42, -1.10], [0.39, 0.07, 0.23], 0.012);
  cylinder('metal', [0.48, 0.85, -1.26], 0.021, 0.78);
  cylinder('metal', [0.24, 1.24, -1.26], 0.021, 0.48, [0, 0, Math.PI / 2]);
  for (const x of [0.02, 0.24]) {
    cylinder('cabinet', [x, 1.02, -1.21], 0.064, 0.31);
    cylinder('graphite', [x, 1.19, -1.21], 0.077, 0.045);
  }
  // Preserve the water heater as a side-mounted appliance rather than crowding the inverter wall.
  box('cabinet', [-2.61, 1.13, 0.35], [0.29, 0.95, 0.56], 0.055);
  box('glass', [-2.455, 1.16, 0.35], [0.008, 0.11, 0.13], 0.003);
  for (const z of [0.22, 0.48]) cylinder('metal', [-2.64, 0.35, z], 0.016, 0.64);
  // A realistic generator has a heavy plinth, feet, rounded cover and deep cooling slots.
  box('stone', [1.85, -0.11, 0.10], [1.86, 0.18, 1.24], 0.025);
  for (const x of [1.22, 2.48]) for (const z of [-0.23, 0.43]) box('rubber', [x, 0.02, z], [0.14, 0.09, 0.17], 0.015);
  box('graphite', [1.85, 0.55, 0.10], [1.55, 1.00, 0.96], 0.07);
  box('graphite', [1.85, 1.045, 0.10], [1.57, 0.065, 0.98], 0.03);
  box('rubber', [2.18, 0.56, 0.589], [0.68, 0.73, 0.018], 0.03);
  for (let i = 0; i < 10; i += 1) box('graphite', [2.18, 0.25 + i * 0.068, 0.607], [0.63, 0.023, 0.024], 0.006);
  box('graphite', [1.41, 0.55, 0.591], [0.55, 0.82, 0.018], 0.02);
  box('glass', [1.43, 0.82, 0.606], [0.25, 0.105, 0.008], 0.008);
  box('metal', [1.67, 0.54, 0.617], [0.018, 0.14, 0.025], 0.005);
  for (const y of [0.17, 0.93]) for (const x of [1.18, 2.53]) cylinder('metal', [x, y, 0.603], 0.009, 0.006, [Math.PI / 2, 0, 0]);
  for (const x of [-1.9, 0.2, 1.9]) cylinder('frame', [x, 2.327, 0.35], 0.065, 0.025);

  const root = new Group(); root.name = 'reference-energy-pavilion';
  for (const [finish, geometries] of parts) {
    const normalized = geometries.map((part) => part.index ? part.toNonIndexed() : part);
    const geometry = mergeGeometries(normalized);
    normalized.forEach((part, index) => { if (part !== geometries[index]) part.dispose(); });
    geometries.forEach((part) => part.dispose());
    if (!geometry) throw new Error('Unable to combine pavilion surfaces.');
    const material = new MeshStandardMaterial({ ...FINISHES[finish], envMapIntensity: 0.8 });
    material.name = `Pavilion ${finish}`;
    const mesh = new Mesh(geometry, material); mesh.name = `pavilion-${finish}`; mesh.castShadow = true; mesh.receiveShadow = true; root.add(mesh);
  }
  return root;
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
