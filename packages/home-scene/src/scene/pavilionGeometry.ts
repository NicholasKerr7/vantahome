import { BoxGeometry, CylinderGeometry, Euler, Group, Matrix4, Mesh, MeshStandardMaterial, Quaternion, Vector3, type BufferGeometry } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { pavilionPlanPoint, type PavilionPoint } from './pavilionLayout';
import { roundedSolid } from './roundedSolid';
import { createPavilionCells } from './pavilionSolar';

export type PavilionFinish = 'frame' | 'wall' | 'stone' | 'grout' | 'oak' | 'cabinet' | 'graphite' | 'rubber' | 'metal' | 'solar' | 'glass' | 'bronze' | 'teal';
const FINISHES: Record<PavilionFinish, { color: string; roughness: number; metalness: number }> = {
  frame: { color: '#384152', roughness: 0.32, metalness: 0.60 },
  wall: { color: '#454b58', roughness: 0.82, metalness: 0 },
  stone: { color: '#928c88', roughness: 0.61, metalness: 0.02 },
  grout: { color: '#655f5e', roughness: 0.95, metalness: 0 },
  oak: { color: '#884a2e', roughness: 0.48, metalness: 0 },
  cabinet: { color: '#e2ddd5', roughness: 0.28, metalness: 0.25 },
  graphite: { color: '#44444d', roughness: 0.30, metalness: 0.48 },
  rubber: { color: '#16171d', roughness: 0.82, metalness: 0 },
  metal: { color: '#96938d', roughness: 0.27, metalness: 0.83 },
  solar: { color: '#ffffff', roughness: 0.20, metalness: 0.42 },
  bronze: { color: '#bf895a', roughness: 0.34, metalness: 0.52 },
  teal: { color: '#247175', roughness: 0.40, metalness: 0.25 },
  glass: { color: '#171322', roughness: 0.17, metalness: 0.4 },
};

export interface PavilionGeometryBuilder {
  add: (finish: PavilionFinish, geometry: BufferGeometry, position: PavilionPoint, rotation?: PavilionPoint) => void;
  box: (finish: PavilionFinish, position: PavilionPoint, size: PavilionPoint, radius?: number, rotation?: PavilionPoint) => void;
  cylinder: (finish: PavilionFinish, position: PavilionPoint, radius: number, height: number, rotation?: PavilionPoint) => void;
  finish: (groupName?: string) => Group;
}

/** Build the static pavilion once, sharing one draw call per finish across all its appliances. */
export function createPavilionGeometryBuilder(): PavilionGeometryBuilder {
  const parts = new Map<PavilionFinish, BufferGeometry[]>();
  /** Transform owned primitives before merging; cached property assets are never mutated. */
  function add(finish: PavilionFinish, geometry: BufferGeometry, position: PavilionPoint, rotation: PavilionPoint = [0, 0, 0]): void {
    const quaternion = new Quaternion().setFromEuler(new Euler(...rotation));
    geometry.applyMatrix4(new Matrix4().compose(new Vector3(...position), quaternion, new Vector3(1, 1, 1)));
    // Only PV cells sample a texture. Keep other material batches compact and consistently indexed.
    if (finish !== 'solar') geometry.deleteAttribute('uv');
    if (!geometry.index) geometry.setIndex(Array.from({ length: geometry.getAttribute('position').count }, (_, i) => i));
    const batch = parts.get(finish);
    if (batch) batch.push(geometry);
    else parts.set(finish, [geometry]);
  }
  /** Use bevels on prominent silhouettes while keeping thin repeated trim inexpensive. */
  function box(finish: PavilionFinish, position: PavilionPoint, size: PavilionPoint, radius = 0, rotation: PavilionPoint = [0, 0, 0]): void {
    if (!radius) return add(finish, new BoxGeometry(...size), position, rotation);
    const segments = radius >= 0.03 ? 2 : 1;
    const corner = Math.min(radius, ...size.map(n => n / 3));
    const shape = finish === 'solar' ? new RoundedBoxGeometry(...size, segments, corner) : roundedSolid(size, segments, corner);
    add(finish, shape, position, rotation);
  }
  /** Smooth tanks, glands and fittings remain bounded at 24 radial segments. */
  function cylinder(finish: PavilionFinish, position: PavilionPoint, radius: number, height: number, rotation: PavilionPoint = [0, 0, 0]): void {
    add(finish, new CylinderGeometry(radius, radius, height, 24), position, rotation);
  }
  /** Merge and release construction primitives, leaving an independently disposable assembly. */
  function finish(groupName = 'reference-energy-pavilion'): Group {
    const root = new Group();
    root.name = groupName;
    for (const [name, geometries] of parts) {
      const geometry = mergeGeometries(geometries);
      geometries.forEach((part) => part.dispose());
      if (!geometry) throw new Error('Unable to combine pavilion surfaces.');
      const material = new MeshStandardMaterial({ ...FINISHES[name], envMapIntensity: 0.8 });
      if (name === 'solar') material.map = createPavilionCells();
      material.name = `Pavilion ${name}`;
      const mesh = new Mesh(geometry, material);
      mesh.name = `pavilion-${name}`;
      mesh.castShadow = true;
      mesh.receiveShadow = true;
      root.add(mesh);
    }
    parts.clear();
    return root;
  }
  return { add, box, cylinder, finish };
}

/** Build trim from the same opposing plan corners as the app's authored equipment, in mm. */
export function pavilionBlock({ box }: PavilionGeometryBuilder) {
  return (finish: PavilionFinish, xMin: number, yMin: number, bottom: number,
    xMax: number, yMax: number, top: number, bevel = 0): void => {
    const centre = pavilionPlanPoint((xMin + xMax) / 2, (yMin + yMax) / 2, (bottom + top) / 2);
    box(finish, centre, [(xMax - xMin) / 1000, (top - bottom) / 1000, (yMax - yMin) / 1000], bevel / 1000);
  };
}
