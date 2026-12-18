import {
  AdditiveBlending, BufferGeometry, Color, DoubleSide, Float32BufferAttribute, Mesh, MeshBasicMaterial,
} from 'three';
import { getDevice } from '../data';
import { readLightAppearance } from '../lightAppearance';
import type { DeviceStates } from '../simulationTypes';
import type { InteriorBuilder } from './interiorBuilder';

// Each top reveal sits just in front of its wall finish, above the art and the working doors.
const coves = [
  { room: 'lower-lounge', x: 2.774, z: -4.885, width: 2.744 },
  { room: 'lower-bedroom', x: 1.355, z: -0.157, width: 1.39 },
  { room: 'lower-guest', x: 3.385, z: -9.796, width: 1.04 },
  { room: 'lower-kitchen', x: 0.11, z: -12.353, width: 3.302, side: true },
  { room: 'lower-ensuite', x: 4.121, z: -1.595, width: 1.691, side: true },
  { room: 'lower-bath', x: 1.946, z: -14.975, width: 1.691, side: true },
];

// The bright lip decays into a much softer wash. No bloom, render target or extra light required.
const profile = [[0, 1], [0.017, 1], [0.023, 0.36], [0.064, 0.184], [0.17, 0.069], [0.48, 0]];

/** Batch the recessed light strips into a single mesh that follows each room's own light. */
export function gardenCoves(builder: InteriorBuilder, assignedRoom: string) {
  const visible = coves.filter(cove => !assignedRoom || cove.room === assignedRoom);
  const positions: number[] = [];
  const indices: number[] = [];
  for (const { x, z, width, side } of visible) {
    builder.box('metal', '#977952', [x, 2.657, z], side ? [0.054, 0.084, width] : [width, 0.084, 0.054]);
    for (const [index, [drop]] of profile.entries()) {
      const v = positions.length / 3;
      for (const offset of [-width / 2, width / 2]) {
        positions.push(side ? x : x + offset, 2.614 - drop, side ? z + offset : z);
      }
      if (index > 0) indices.push(v - 2, v - 1, v, v, v - 1, v + 1);
    }
  }
  const geometry = new BufferGeometry();
  const colors = new Float32BufferAttribute(new Float32Array(positions.length), 3);
  geometry.setAttribute('position', new Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', colors);
  geometry.setIndex(indices);
  const mesh = new Mesh(geometry, new MeshBasicMaterial({
    side: DoubleSide, vertexColors: true, blending: AdditiveBlending, depthWrite: false,
    transparent: true, forceSinglePass: true, toneMapped: false,
  }));
  mesh.name = 'garden-cove-lighting';
  mesh.visible = false;
  const color = new Color();

  /** Recolor only on state changes. Missing readings and unpowered circuits remain dark. */
  function illuminate(states: DeviceStates) {
    let cursor = 0;
    mesh.visible = false;
    for (const { room } of visible) {
      const id = room + '-light';
      const light = readLightAppearance(getDevice(id)!, states[id] ?? { on: false, level: 0 });
      const intensity = light.on ? light.brightness / 100 : 0;
      if (intensity > 0) mesh.visible = true;
      color.set(light.colorHex).multiplyScalar(intensity);
      for (const [, weight] of profile) {
        const gain = weight * weight;
        for (let edge = 0; edge < 2; edge++) {
          colors.setXYZ(cursor++, color.r * gain, color.g * gain, color.b * gain);
        }
      }
    }
    colors.needsUpdate = true;
  }
  return { mesh, illuminate };
}
