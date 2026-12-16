import {
  AdditiveBlending, BoxGeometry, Color, DoubleSide, Float32BufferAttribute, Group, InstancedMesh,
  Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, Vector3, type BufferGeometry, type Object3D,
} from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

import type { LightAppearance } from '../lightAppearance';

type Centre = [number, number, number];
/** Original drawing faces in local metres (−X, +X, −Z, +Z). Only the building turns on the parcel. */
export type Face = 'west' | 'east' | 'road' | 'rear';
type Finish = 'stone' | 'wood' | 'metal' | 'lamp';
interface Block { centre: Centre; dimensions: Centre; tint: string; yaw: number; roll: number }

const finishes = {
  stone: { name: 'House limestone', roughness: 0.74, metalness: 0 },
  wood: { name: 'House cedar', roughness: 0.52, metalness: 0 },
  metal: { name: 'House metal', roughness: 0.36, metalness: 0.5 },
  lamp: { name: 'House diffuser', roughness: 0.36, metalness: 0.18 },
};

export const GRAPHITE = '#34333a';
export const BRASS = '#b08960';
export const LIMESTONE = '#c8bca9';
export const SHADOW = '#211f21';

/** Map a facade's horizontal axis to world X or Z, with positive depth always outdoors. */
export function wallAxes(face: Face) {
  return { alongZ: face === 'west' || face === 'east', sign: face === 'road' || face === 'west' ? -1 : 1 };
}

/** Collect cladding in metres. Every repeated course, fin and light shares its finish's draw call. */
export function createHouseTrim() {
  const parts: Record<Finish, Block[]> = { stone: [], wood: [], metal: [], lamp: [] };
  const washes: BufferGeometry[] = [];
  const shade: BufferGeometry[] = [];

  /** Rotate in local metres before placement so an angled boundary can share the same batches. */
  function block(finish: Finish, tint: string, centre: Centre, dimensions: Centre, yaw = 0, roll = 0) {
    parts[finish].push({ centre, dimensions, tint, yaw, roll });
  }

  /** The plane is the masonry face, with optional stand-off for mouldings over cladding. */
  function panel(face: Face, plane: number, from: number, to: number, bottom: number, top: number,
    depth: number, finish: Finish, tint: string, offset = 0) {
    const { alongZ, sign } = wallAxes(face);
    const axis = plane + sign * (offset + depth / 2);
    const middle = (from + to) / 2;
    const height = top - bottom;
    const y = bottom + height / 2;
    block(finish, tint, alongZ ? [axis, y, middle] : [middle, y, axis],
      alongZ ? [depth, height, to - from] : [to - from, height, depth]);
  }

  /** Bake soft wall washes and contact shadows into a single lightweight surface per blend mode. */
  function gradient(face: Face | 'floor', centre: Centre, width: number, height: number,
    kind: 'wash' | 'pool' | 'shade' | 'contact', gain: number, upward = false, yaw = 0) {
    const light = kind === 'pool' || kind === 'wash';
    const radial = light || kind === 'contact';
    const geometry = new PlaneGeometry(width, height, radial ? 10 : 1, radial ? 10 : 4);
    const uv = geometry.getAttribute('uv');
    const colors: number[] = [];
    for (let i = 0; i < uv.count; i++) {
      const x = uv.getX(i) * 2 - 1, y = upward ? uv.getY(i) : 1 - uv.getY(i);
      const strength = kind === 'pool' || kind === 'contact' ? Math.max(0, 1 - x * x - (2 * y - 1) ** 2) ** 2
        : kind === 'wash' ? Math.exp(-5 * (x / (0.22 + y)) ** 2) * (1 - y) ** 1.65
        : (1 - y) ** 3;
      colors.push(1, 1, 1, gain * strength);
    }
    geometry.setAttribute('color', new Float32BufferAttribute(colors, 4));
    if (face === 'floor') geometry.rotateX(-Math.PI / 2);
    else geometry.rotateY({ west: -Math.PI / 2, east: Math.PI / 2, rear: 0, road: Math.PI }[face]);
    if (yaw) geometry.rotateY(yaw);
    geometry.translate(...centre);
    (light ? washes : shade).push(geometry);
  }

  /** Merge the precomputed falloff surfaces. None of these planes occludes a through-view. */
  function addGradients(group: Group, geometries: BufferGeometry[], lights: boolean) {
    if (!geometries.length) return;
    const geometry = mergeGeometries(geometries);
    for (const part of geometries) part.dispose();
    if (!geometry) throw new Error('Could not merge facade shading');
    const material = new MeshBasicMaterial({ color: lights ? '#ffda9d' : '#231c16', transparent: true,
      vertexColors: true, depthWrite: false, side: DoubleSide, toneMapped: false });
    material.forceSinglePass = true;
    if (lights) material.blending = AdditiveBlending;
    const surface = new Mesh(geometry, material);
    surface.name = lights ? 'house-arrival-wash' : 'house-ambient-shade';
    surface.visible = !lights;
    surface.renderOrder = lights ? 3 : 1;
    group.add(surface);
  }

  /** Allocate only the finishes in use, so a moving door never carries the entire facade. */
  function build(group: Group) {
    const matrix = new Matrix4();
    const tint = new Color();
    const rotation = new Matrix4();
    const scale = new Vector3();
    for (const finish of Object.keys(parts) as Finish[]) {
      const items = parts[finish];
      if (!items.length) continue;
      const material = new MeshStandardMaterial(finishes[finish]);
      const mesh = new InstancedMesh(new BoxGeometry(), material, items.length);
      mesh.name = 'house-trim-' + finish;
      for (const [index, item] of items.entries()) {
        matrix.makeRotationY(item.yaw);
        if (item.roll) matrix.multiply(rotation.makeRotationZ(item.roll));
        matrix.scale(scale.set(...item.dimensions)).setPosition(...item.centre);
        mesh.setMatrixAt(index, matrix);
        mesh.setColorAt(index, tint.set(item.tint));
      }
      mesh.castShadow = finish !== 'lamp';
      mesh.receiveShadow = true;
      mesh.computeBoundingSphere();
      group.add(mesh);
    }
    addGradients(group, shade, false);
    addGradients(group, washes, true);
  }
  return { block, panel, gradient, build };
}

export type HouseTrim = ReturnType<typeof createHouseTrim>;

/** The gate, grounds and house share the same authorized, dimmable arrival circuit. */
export function illuminateTrim(detail: Object3D, arrival?: LightAppearance) {
  const level = arrival?.on ? arrival.brightness / 100 : 0;
  const tint = arrival?.colorHex ?? '#ffffff';
  const lamps = detail.getObjectByName('house-trim-lamp');
  const wash = detail.getObjectByName('house-arrival-wash');
  if (lamps instanceof Mesh && lamps.material instanceof MeshStandardMaterial) {
    lamps.material.emissive.set(tint);
    lamps.material.emissiveIntensity = level * 4.5;
  }
  if (wash instanceof Mesh && wash.material instanceof MeshBasicMaterial) {
    wash.visible = level > 0;
    wash.material.color.set(tint);
    wash.material.opacity = level;
  }
}
