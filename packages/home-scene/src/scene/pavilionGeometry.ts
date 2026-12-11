import { BoxGeometry, CylinderGeometry, Euler, Group, Matrix4, Mesh, MeshStandardMaterial, Quaternion, Vector3, type BufferGeometry } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import type { PavilionPoint } from './pavilionLayout';

export type PavilionFinish = 'frame' | 'wall' | 'stone' | 'grout' | 'oak' | 'cabinet' | 'graphite' | 'rubber' | 'metal' | 'solar' | 'glass';
const FINISHES: Record<PavilionFinish, { color: string; roughness: number; metalness: number }> = {
  frame: { color: '#36343a', roughness: 0.32, metalness: 0.60 },
  wall: { color: '#bbb1a4', roughness: 0.82, metalness: 0 },
  stone: { color: '#aca397', roughness: 0.61, metalness: 0.02 },
  grout: { color: '#81796e', roughness: 0.95, metalness: 0 },
  oak: { color: '#76563e', roughness: 0.48, metalness: 0 },
  cabinet: { color: '#e2ddd5', roughness: 0.28, metalness: 0.25 },
  graphite: { color: '#44444d', roughness: 0.30, metalness: 0.48 },
  rubber: { color: '#16171d', roughness: 0.82, metalness: 0 },
  metal: { color: '#96938d', roughness: 0.27, metalness: 0.83 },
  solar: { color: '#182a41', roughness: 0.24, metalness: 0.5 },
  glass: { color: '#171322', roughness: 0.17, metalness: 0.4 },
};

export interface PavilionGeometryBuilder {
  add: (finish: PavilionFinish, geometry: BufferGeometry, position: PavilionPoint, rotation?: PavilionPoint) => void;
  box: (finish: PavilionFinish, position: PavilionPoint, size: PavilionPoint, radius?: number, rotation?: PavilionPoint) => void;
  cylinder: (finish: PavilionFinish, position: PavilionPoint, radius: number, height: number, rotation?: PavilionPoint) => void;
  finish: () => Group;
}

/** Build the static pavilion once, sharing one draw call per finish across all its appliances. */
export function createPavilionGeometryBuilder(): PavilionGeometryBuilder {
  const parts = new Map<PavilionFinish, BufferGeometry[]>();
  /** Transform owned primitives before merging; cached property assets are never mutated. */
  function add(finish: PavilionFinish, geometry: BufferGeometry, position: PavilionPoint, rotation: PavilionPoint = [0, 0, 0]): void {
    const quaternion = new Quaternion().setFromEuler(new Euler(...rotation));
    geometry.applyMatrix4(new Matrix4().compose(new Vector3(...position), quaternion, new Vector3(1, 1, 1)));
    const batch = parts.get(finish);
    if (batch) batch.push(geometry);
    else parts.set(finish, [geometry]);
  }
  /** Use bevels on prominent silhouettes while keeping thin repeated trim inexpensive. */
  function box(finish: PavilionFinish, position: PavilionPoint, size: PavilionPoint, radius = 0, rotation: PavilionPoint = [0, 0, 0]): void {
    add(finish, radius ? new RoundedBoxGeometry(...size, radius >= 0.03 ? 2 : 1, Math.min(radius, ...size.map((n) => n / 3))) : new BoxGeometry(...size), position, rotation);
  }
  /** Smooth tanks, glands and fittings remain bounded at 24 radial segments. */
  function cylinder(finish: PavilionFinish, position: PavilionPoint, radius: number, height: number, rotation: PavilionPoint = [0, 0, 0]): void {
    add(finish, new CylinderGeometry(radius, radius, height, 24), position, rotation);
  }
  /** Merge and release construction primitives, leaving an independently disposable assembly. */
  function finish(): Group {
    const root = new Group();
    root.name = 'reference-energy-pavilion';
    for (const [name, geometries] of parts) {
      const normalized = geometries.map((part) => part.index ? part.toNonIndexed() : part);
      const geometry = mergeGeometries(normalized);
      normalized.forEach((part, index) => { if (part !== geometries[index]) part.dispose(); });
      geometries.forEach((part) => part.dispose());
      if (!geometry) throw new Error('Unable to combine pavilion surfaces.');
      const material = new MeshStandardMaterial({ ...FINISHES[name], envMapIntensity: 0.8 });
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
